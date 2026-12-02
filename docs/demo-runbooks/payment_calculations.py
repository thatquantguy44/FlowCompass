"""G06 independent analytical allocation and UTC event reconstruction.

Only the pinned two-source/five-use book is supported. No production solver,
LP builder, compatibility checker or timing helper is imported.
"""
import argparse
from collections import defaultdict
from datetime import datetime, timedelta
from decimal import Decimal
import json
from pathlib import Path

HERE = Path(__file__).resolve().parent
D = lambda x: Decimal(str(x))
VARIANTS = ['base', 'stress', 'failure']
KINDS = {'complete', 'missing', 'mismatched'}
DEADLINES = {'PAYROLL': '10:00', 'TAX': '10:30', 'MARGIN': '10:45',
             'SETTLEMENT': '12:00', 'SUPPLIER': '13:00'}
if not __debug__:
    raise RuntimeError('Run without -O; assertions enforce the validation gates.')


def close(actual, expected):
    a, b = D(actual), D(expected)
    assert a.is_finite() and b.is_finite()
    assert abs(a-b) <= max(D('1e-10'), D('1e-9')*max(abs(a), abs(b))), (a, b)


def dt(value):
    return datetime.fromisoformat(value.replace('Z', '+00:00'))


def check_timing(request, solve, timing, actual, covered):
    """Reconstruct from the recorded flows, not from the production timing output."""
    assert timing['configuration_hash'] == request['configuration_hash']
    assert timing['request_hash'] == solve['request_hash']
    assert timing['as_of'] == '2026-11-27T09:00:00.000Z'
    sources = {s['source_id']: s for s in timing['sources']}
    uses = {u['use_id']: u for u in timing['uses']}
    assert set(sources) == {'CASH', 'FACILITY'} and set(uses) == set(DEADLINES)
    assert len(timing['sources']) == 2 and len(timing['uses']) == 5
    for sid, row in sources.items():
        assert row['calendar'] == 'OPEN'
        assert dt(row['instruction_at']) == dt(timing['as_of'])
        assert dt(row['cutoff_at']) == dt('2026-11-27T10:00:00Z')
        assert row['time_to_cash_minutes'] == (10 if sid == 'CASH' else 135)
        expected_arrival = dt('2026-11-27T09:10:00Z' if sid == 'CASH' else '2026-11-27T11:15:00Z')
        assert dt(row['available_at']) == expected_arrival
        assert dt(row['instruction_at']) <= dt(row['cutoff_at'])
        assert expected_arrival >= dt(row['instruction_at']) + timedelta(minutes=row['time_to_cash_minutes'])
    for row in [*sources.values(), *uses.values()]:
        e = row['evidence']
        assert e['provenance'] == 'sim' and e['reconciliation'] == 'RECONCILED'
        assert dt(e['captured_at']) <= dt(timing['as_of']) < dt(e['expires_at'])
    assert actual['contains_sim'] is True and actual['origin_authenticated'] is False
    assert actual['status'] == 'COMPLETE' and actual['timely_coverage'] is False
    assert actual['blocked_sources'] == [] and actual['issues'] == []
    assert len(actual['deadlines']) == 5
    demand = {u['id']: D(u['amount']) for u in request['configuration']['uses']}
    events = defaultdict(lambda: defaultdict(lambda: {'incoming': D(0), 'demand': D(0)}))
    deadline_rows = {}
    for uid, row in uses.items():
        deadline = dt('2026-11-27T' + DEADLINES[uid] + ':00Z')
        assert dt(row['deadline_at']) == deadline
        events[deadline][uid]['demand'] += demand[uid]
        timely, late = D(0), D(0)
        for flow in solve['flows']:
            if flow['use_id'] != uid:
                continue
            arrival = max(dt(sources[flow['source_id']]['available_at']), dt(timing['as_of']))
            amount = D(flow['coverage'])
            events[arrival][uid]['incoming'] += amount
            if arrival <= deadline:
                timely += amount
            else:
                late += amount
        expected = {'demand': demand[uid], 'timely': timely, 'late': late,
                    'blocked': 0, 'unallocated': demand[uid]-covered[uid],
                    'deadline_gap': demand[uid]-timely}
        reported = next(d for d in actual['deadlines'] if d['use_id'] == uid)
        for key, value in expected.items():
            close(reported[key], value)
        assert reported['missed'] == (expected['deadline_gap'] > D('1e-9')*max(demand[uid], D('1e-9')))
        close(expected['deadline_gap'], late + D(expected['unallocated']))
        deadline_rows[uid] = {key: float(value) for key, value in expected.items()}
    balances, balance, maximum = defaultdict(Decimal), D(0), D(0)
    event_rows = []
    for at, by_use in sorted(events.items()):
        incoming = sum(x['incoming'] for x in by_use.values())
        due = sum(x['demand'] for x in by_use.values())
        for uid, row in by_use.items():
            balances[uid] += row['incoming'] - row['demand']
        balance += incoming-due
        uncovered = sum(max(D(0), -b) for b in balances.values())
        maximum = max(maximum, uncovered)
        event_rows.append({'at': at.isoformat(), 'incoming': float(incoming), 'demand': float(due),
                           'balance': float(balance), 'uncovered': float(uncovered)})
    assert len(actual['groups']) == 1
    group = actual['groups'][0]
    assert group['currency'] == 'USD' and group['legal_entity'] == 'Fictional Demo Co'
    assert group['timely_coverage'] is False and len(group['events']) == len(event_rows)
    close(group['maximum_deficit'], maximum)
    for expected, row in zip(event_rows, group['events']):
        assert dt(expected['at']) == dt(row['at'])
        for key in ['incoming', 'demand', 'balance', 'uncovered']:
            close(row[key], expected[key])
    return {'status': 'COMPLETE', 'maximum_deficit': float(maximum),
            'sum_deadline_gaps': sum(r['deadline_gap'] for r in deadline_rows.values()),
            'deadlines': deadline_rows, 'events': event_rows}


def reconcile(inp, out):
    request, solve = inp['solve_request'], out['solve']
    c, variant = request['configuration'], inp['variant']
    assert variant in VARIANTS and out['variant'] == variant
    assert request['api_schema_version'] == '1.0.0' and request['currency'] == 'USD'
    assert inp['unit']['amount'] == 'USD millions'
    assert request['configuration_hash'] == solve['configuration_hash']
    assert solve['source_mode'] == 'SIM'
    sources, uses = {s['id']: s for s in c['sources']}, {u['id']: u for u in c['uses']}
    assert set(sources) == {'CASH', 'FACILITY'} and set(uses) == set(DEADLINES)
    assert all(x['currency'] == 'USD' and x['legal_entity'] == 'Fictional Demo Co' for x in [*sources.values(), *uses.values()])
    assert all(s['haircut_pct'] == 0 and s['minimum'] is None and s['maximum'] is None and s['lot_size'] is None for s in sources.values())
    caps = {sid: D(row['amount']) for sid, row in sources.items()}
    cash, facility = {'base': (95,100), 'stress': (95,35), 'failure': (70,30)}[variant]
    assert caps == {'CASH': D(cash), 'FACILITY': D(facility)}
    assert {k: s['cost_bps'] for k,s in sources.items()} == {'CASH':10, 'FACILITY':90}
    demands = {'PAYROLL':60, 'TAX':35, 'MARGIN':25, 'SETTLEMENT':25, 'SUPPLIER':30}
    assert {k:u['amount'] for k,u in uses.items()} == demands
    assert {k:(u['policy'], u['priority_tier'], u['shortfall_penalty_bps']) for k,u in uses.items()} == {
        'PAYROLL':('hard',1,0), 'TAX':('hard',1,0), 'MARGIN':('hard',1,0),
        'SETTLEMENT':('soft',2,700), 'SUPPLIER':('soft',3,400)}
    lanes = {('CASH',u) for u in uses} | {('FACILITY',u) for u in ['MARGIN','SETTLEMENT','SUPPLIER']}
    assert len(c['compatibility']) == 8
    assert {(x['source_id'],x['use_id']) for x in c['compatibility'] if x['status']=='allowed'} == lanes
    # Payroll/tax require 95 cash. Facility cannot repair that cash-only cut.
    gap = max(D(0),D(95)-caps['CASH'], D(120)-sum(caps.values()))
    summary = {'demand':175, 'hard_demand':120, 'capacity':{k:float(v) for k,v in caps.items()},
               'minimum_hard_gap':float(gap), 'timing':{}}
    if gap:
        assert solve['status'] == 'infeasible' and solve['verified'] is False
        assert solve['flows'] == [] and solve['sources'] == [] and solve['uses'] == [] and solve['totals'] is None
        close(solve['diagnostic']['minimum_hard_gap'], gap)
        close(sum(D(r['gap']) for r in solve['diagnostic']['uses']), gap)
        assert all(r['use_id'] in ['PAYROLL','TAX','MARGIN'] for r in solve['diagnostic']['uses'])
        assert inp['timings'] == {} and out['timing'] == {}
        return {**summary,'coverage':None,'annual_cost':None,'draw':None,'covered':None,'soft_shortfall':None}
    assert solve['status'] == 'optimal' and solve['verified'] is True and all(solve['verification'].values())
    # Hard margin first; tier-2 settlement consumes the next units before tier-3 supplier.
    settlement = min(D(25), caps['FACILITY']-25)
    supplier = min(D(30), caps['FACILITY']-25-settlement)
    expected = {('CASH','PAYROLL'):D(60), ('CASH','TAX'):D(35), ('FACILITY','MARGIN'):D(25),
                ('FACILITY','SETTLEMENT'):settlement, ('FACILITY','SUPPLIER'):supplier}
    drawn, covered, seen = defaultdict(Decimal), defaultdict(Decimal), set()
    cost = D(0)
    for f in solve['flows']:
        key = f['source_id'], f['use_id']
        assert key in lanes and key not in seen
        seen.add(key)
        n = D(f['nominal']); assert n >= 0
        close(n,expected.get(key,D(0))); close(f['coverage'],n)
        drawn[key[0]] += n; covered[key[1]] += n
        cost += n*D(sources[key[0]]['cost_bps'])/10000
    for key, amount in expected.items():
        if amount>0: assert key in seen
    for sid in sources:
        assert drawn[sid] <= caps[sid]+D('1e-9')*caps[sid]
        row = next(r for r in solve['sources'] if r['source_id']==sid)
        for key,value in {'capacity':caps[sid],'used':drawn[sid],'idle':caps[sid]-drawn[sid]}.items(): close(row[key],value)
    gaps = {}
    for uid in uses:
        expected_coverage = sum(n for (s,u),n in expected.items() if u==uid)
        close(covered[uid],expected_coverage)
        gaps[uid] = D(demands[uid])-covered[uid]
        row = next(r for r in solve['uses'] if r['use_id']==uid)
        for key,value in {'demand':demands[uid],'coverage':covered[uid],'shortfall':gaps[uid]}.items(): close(row[key],value)
    assert len(solve['stages'])==2
    for row,tier,uid in zip(solve['stages'],[2,3],['SETTLEMENT','SUPPLIER']):
        assert row['tier']==tier
        close(row['weighted_shortfall'],gaps[uid]*uses[uid]['shortfall_penalty_bps'])
    penalty = gaps['SETTLEMENT']*700/10000+gaps['SUPPLIER']*400/10000
    for key,value in {'coverage':sum(covered.values()),'demand':175,'shortfall':sum(gaps.values()),
                      'funding_cost_annual':cost,'shortfall_penalty_annual':penalty,'objective_annual':cost+penalty}.items():
        close(solve['totals'][key],value)
    assert set(inp['timings']) == set(out['timing']) == KINDS
    for kind,t in inp['timings'].items():
        actual = out['timing'][kind]
        if kind == 'mismatched':
            assert t['request_hash']=='0'*64
            assert actual == {'status':'rejected','message':'Timing snapshot does not match this solve.','result':None}
            summary['timing'][kind]={'status':'rejected','maximum_deficit':None}
        elif kind == 'missing':
            assert t['configuration_hash']==request['configuration_hash'] and t['request_hash']==solve['request_hash']
            assert next(r for r in t['uses'] if r['use_id']=='MARGIN')['deadline_at'] is None
            assert actual['status']=='INCOMPLETE' and actual['timely_coverage'] is None
            assert actual['deadlines']==[] and actual['groups']==[] and 'Use MARGIN: deadline missing' in actual['issues']
            summary['timing'][kind]={'status':'INCOMPLETE','maximum_deficit':None}
        else:
            summary['timing'][kind]=check_timing(request,solve,t,actual,covered)
    return {**summary,'coverage':float(sum(covered.values())),'annual_cost':float(cost),
            'draw':{k:float(v) for k,v in drawn.items()}, 'idle':{k:float(caps[k]-drawn[k]) for k in caps},
            'covered':{k:float(v) for k,v in covered.items()}, 'soft_shortfall':{k:float(gaps[k]) for k in ['SETTLEMENT','SUPPLIER']},
            'shortfall_penalty_annual':float(penalty),'objective_annual':float(cost+penalty)}


def calculate(base=None):
    base=Path(base or HERE/'payment-day-triage')
    return {v:reconcile(json.loads((base/f'inputs/{v}.json').read_text()),
                        json.loads((base/f'evidence/results/{v}.json').read_text())) for v in VARIANTS}

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--write',action='store_true'); p.add_argument('--directory',type=Path); args=p.parse_args()
    data=calculate(args.directory)
    if args.write:
        ((args.directory or HERE/'payment-day-triage')/'evidence/results/calculations.json').write_text(json.dumps(data,indent=2)+'\n')
    print(json.dumps(data,indent=2))
