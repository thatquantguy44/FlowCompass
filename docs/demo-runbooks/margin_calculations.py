"""G04 independent closed-form/Decimal and UTC deadline reconstruction.

Imports no production model, checker or timing helper. Valid only for this
pinned two-source, two-hard-use, same-entity, zero-haircut book.
"""
import argparse
from collections import defaultdict
from datetime import datetime, timedelta
from decimal import Decimal
import json
from pathlib import Path
HERE = Path(__file__).resolve().parent
D = lambda x: Decimal(str(x))
if not __debug__: raise RuntimeError('Run without -O; assertions are validation gates.')

def close(a,b):
    a,b=D(a),D(b)
    assert a.is_finite() and b.is_finite()
    assert abs(a-b) <= max(D('1e-10'),D('1e-9')*max(abs(a),abs(b))), (a,b)

def dt(s): return datetime.fromisoformat(s.replace('Z','+00:00'))

def reconcile(inp,out):
    req,r=inp['solve_request'],out['solve']; c=req['configuration']
    assert req['currency']=='USD' and req['configuration_hash']==r['configuration_hash']
    assert inp['unit']['amount']=='USD millions'
    sources={s['id']:s for s in c['sources']}; uses={u['id']:u for u in c['uses']}
    assert set(sources)=={'CASH','FACILITY'} and set(uses)=={'MARGIN','SETTLEMENT'}
    assert all(s['currency']=='USD' and s['haircut_pct']==0 for s in sources.values())
    assert all(u['policy']=='hard' and u['currency']=='USD' for u in uses.values())
    assert len({s['legal_entity'] for s in sources.values()}|{u['legal_entity'] for u in uses.values()})==1
    caps={k:D(v['amount']) for k,v in sources.items()}; rates={k:D(v['cost_bps']) for k,v in sources.items()}
    assert caps=={'CASH':D(80),'FACILITY':D(60)} and rates=={'CASH':D(15),'FACILITY':D(100)}
    lanes={('CASH','MARGIN'),('CASH','SETTLEMENT'),('FACILITY','MARGIN')}
    assert len(c['compatibility'])==3 and {(x['source_id'],x['use_id']) for x in c['compatibility'] if x['status']=='allowed'}==lanes
    margin=D(uses['MARGIN']['amount']); settlement=D(uses['SETTLEMENT']['amount']); assert settlement==40
    assert margin=={'base':70,'stress':100,'failure':160}[inp['variant']]
    demand=margin+settlement; gap=max(D(0),demand-sum(caps.values()))
    result={'demand':float(demand),'minimum_hard_gap':float(gap),'timing':{}}
    if gap:
        assert r['status']=='infeasible' and r['verified'] is False
        assert r['flows']==[] and r['sources']==[] and r['uses']==[] and r['totals'] is None
        close(r['diagnostic']['minimum_hard_gap'],gap)
        assert inp['timings']=={} and out['timing']=={}
        return {**result,'coverage':None,'annual_cost':None,'draw':None}
    assert r['status']=='optimal' and r['verified'] is True and all(r['verification'].values())
    # Settlement consumes 40 cash; all cheap cash is then exhausted before facility.
    expected={('CASH','SETTLEMENT'):settlement,('CASH','MARGIN'):caps['CASH']-settlement,('FACILITY','MARGIN'):margin-(caps['CASH']-settlement)}
    drawn=defaultdict(Decimal); covered=defaultdict(Decimal); cost=D(0); seen=set()
    for f in r['flows']:
        key=f['source_id'],f['use_id']; assert key in lanes and key not in seen;seen.add(key)
        n=D(f['nominal']); assert n>=0; close(n,expected[key]);close(f['coverage'],n)
        drawn[key[0]]+=n;covered[key[1]]+=n;cost+=n*rates[key[0]]/10000
    assert seen==lanes
    for s in sources:
        assert drawn[s]<=caps[s]+D('1e-9')*caps[s]
        row=next(x for x in r['sources'] if x['source_id']==s)
        for key,val in {'capacity':caps[s],'used':drawn[s],'idle':caps[s]-drawn[s]}.items():close(row[key],val)
    for u in uses:
        close(covered[u],uses[u]['amount']);row=next(x for x in r['uses'] if x['use_id']==u)
        for key,val in {'coverage':covered[u],'demand':D(uses[u]['amount']),'shortfall':0}.items():close(row[key],val)
    close(cost,(caps['CASH']*15+(demand-caps['CASH'])*100)/10000)
    close(r['totals']['coverage'],demand);close(r['totals']['funding_cost_annual'],cost)
    for kind,t in inp['timings'].items():
        a=out['timing'][kind]
        assert t['configuration_hash']==req['configuration_hash']
        if kind=='mismatched':
            assert t['request_hash']=='0'*64 and a=={'status':'rejected','message':'Timing snapshot does not match this solve.','result':None}
            result['timing'][kind]={'status':'rejected','maximum_deficit':None};continue
        assert t['request_hash']==r['request_hash'] and a['origin_authenticated'] is False and a['contains_sim'] is True
        assert t['as_of']=='2026-11-27T09:00:00.000Z'
        ts={x['source_id']:x for x in t['sources']};tu={x['use_id']:x for x in t['uses']}
        assert set(ts)==set(sources) and set(tu)==set(uses)
        for s,v in ts.items():
            assert v['calendar']=='OPEN' and dt(v['instruction_at'])<=dt(v['cutoff_at'])
            assert dt(v['available_at'])>=dt(v['instruction_at'])+timedelta(minutes=v['time_to_cash_minutes'])
            assert v['time_to_cash_minutes']==(30 if s=='CASH' else 120)
            assert dt(v['available_at'])==dt('2026-11-27T09:30:00Z' if s=='CASH' else '2026-11-27T11:00:00Z')
        for v in [*ts.values(),*tu.values()]:
            assert v['evidence']['provenance']=='sim' and v['evidence']['reconciliation']=='RECONCILED'
            assert dt(v['evidence']['captured_at'])<=dt(t['as_of'])<dt(v['evidence']['expires_at'])
        if kind=='missing':
            assert tu['MARGIN']['deadline_at'] is None
            assert a['status']=='INCOMPLETE' and a['timely_coverage'] is None and a['groups']==[] and a['deadlines']==[]
            assert 'Use MARGIN: deadline missing' in a['issues']
            result['timing'][kind]={'status':'INCOMPLETE','maximum_deficit':None};continue
        assert tu['MARGIN']['deadline_at']=='2026-11-27T10:30:00.000Z' and tu['SETTLEMENT']['deadline_at']=='2026-11-27T10:00:00.000Z'
        assert a['status']=='COMPLETE' and a['timely_coverage'] is False and a['issues']==[] and a['blocked_sources']==[]
        deadlines={};events=defaultdict(lambda:defaultdict(lambda:{'incoming':D(0),'demand':D(0)}))
        for u,v in tu.items():
            deadline=dt(v['deadline_at']);timely=late=D(0)
            events[deadline][u]['demand']+=D(uses[u]['amount'])
            for (s,uid),n in expected.items():
                if uid!=u:continue
                arrival=max(dt(ts[s]['available_at']),dt(t['as_of']))
                events[arrival][u]['incoming']+=n
                if arrival<=deadline:timely+=n
                else:late+=n
            deadlines[u]={'demand':float(covered[u]),'timely':float(timely),'late':float(late),'blocked':0,'unallocated':0,'deadline_gap':float(covered[u]-timely)}
            reported=next(x for x in a['deadlines'] if x['use_id']==u)
            for key,val in deadlines[u].items():close(reported[key],val)
        balances=defaultdict(Decimal); maximum=D(0);balance=D(0);rows=[]
        for at,byuse in sorted(events.items()):
            incoming=sum(x['incoming'] for x in byuse.values());due=sum(x['demand'] for x in byuse.values())
            for u,x in byuse.items():balances[u]+=x['incoming']-x['demand']
            balance+=incoming-due; uncovered=sum(max(D(0),-x) for x in balances.values());maximum=max(maximum,uncovered)
            rows.append({'at':at.isoformat(),'incoming':float(incoming),'demand':float(due),'balance':float(balance),'uncovered':float(uncovered)})
        assert len(a['groups'])==1 and len(a['groups'][0]['events'])==len(rows)
        for expected_row,actual in zip(rows,a['groups'][0]['events']):
            assert dt(expected_row['at'])==dt(actual['at'])
            for key in ['incoming','demand','balance','uncovered']:close(actual[key],expected_row[key])
        close(a['groups'][0]['maximum_deficit'],maximum);close(maximum,drawn['FACILITY'])
        result['timing'][kind]={'status':'COMPLETE','maximum_deficit':float(maximum),'deadlines':deadlines,'events':rows}
    assert set(result['timing'])=={'complete','missing','mismatched'}
    return {**result,'coverage':float(demand),'annual_cost':float(cost),'draw':{k:float(v) for k,v in drawn.items()},'idle':{k:float(caps[k]-drawn[k]) for k in caps}}

def calculate(base=None):
    base=Path(base or HERE/'margin-call'); output={}
    for v in ['base','stress','failure']:
        output[v]=reconcile(json.loads((base/f'inputs/{v}.json').read_text()),json.loads((base/f'evidence/results/{v}.json').read_text()))
    return output
if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('--write',action='store_true');p.add_argument('--directory',type=Path);args=p.parse_args()
    data=calculate(args.directory)
    if args.write:
        target=(args.directory or HERE/'margin-call')/'evidence/results/calculations.json';target.write_text(json.dumps(data,indent=2)+'\n')
    print(json.dumps(data,indent=2))
