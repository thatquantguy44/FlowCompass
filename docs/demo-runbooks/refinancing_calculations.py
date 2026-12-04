"""Decimal reconstruction of the two frozen funding books; no production formulation imports."""
import argparse
from datetime import date, timedelta
from decimal import Decimal as D
import json
from pathlib import Path

HERE = Path(__file__).resolve().parent
PACKS = ('repo-refinancing', 'repo-maturity-cliff')
TOL = D('0.0000001')


def near(actual, expected):
    assert actual is not None and abs(D(str(actual)) - D(str(expected))) <= TOL, (actual, expected)


def reconcile_book(request, result, pack):
    c = request['configuration']; sources = {s['id']: s for s in c['sources']}; uses = {u['id']: u for u in c['uses']}
    caps = {sid: D(str(s['amount'])) for sid, s in sources.items()}
    assert set(caps) == {'CASH', 'REPO', 'FACILITY'}
    assert all(s['haircut_pct'] == 0 and s['currency'] == 'USD' for s in sources.values())
    assert all(u['policy'] == 'hard' and u['currency'] == 'USD' for u in uses.values())
    demand = sum(D(str(u['amount'])) for u in uses.values())
    allowed = {(r['source_id'], r['use_id']) for r in c['compatibility'] if r['status'] == 'allowed'}
    # Every use is hard. G02 repo can reach inventory only; G03 has all six lanes.
    if pack == 'repo-refinancing':
        assert {u: uses[u]['amount'] for u in uses} == {'INVENTORY': 80, 'MARGIN': 30}
        assert allowed == {('CASH','INVENTORY'),('CASH','MARGIN'),('REPO','INVENTORY'),('FACILITY','INVENTORY'),('FACILITY','MARGIN')}
        useful_repo = min(caps['REPO'], D(80))
    else:
        assert {u: uses[u]['amount'] for u in uses} == {'SETTLEMENT': 70, 'PAYROLL': 50}
        assert allowed == {(s, u) for s in sources for u in uses}
        useful_repo = caps['REPO']
    gap = max(D(0), demand - caps['CASH'] - caps['FACILITY'] - useful_repo)
    if gap:
        assert result['status'] == 'infeasible' and result['verified'] is False
        assert result['flows'] == [] and result['sources'] == [] and result['uses'] == [] and result['totals'] is None
        near(result['diagnostic']['minimum_hard_gap'], gap)
        assert set(r['use_id'] for r in result['diagnostic']['uses']) == set(uses)
        assert all(0 <= D(str(r['gap'])) <= D(str(uses[r['use_id']]['amount'])) for r in result['diagnostic']['uses'])
        near(sum(D(str(r['gap'])) for r in result['diagnostic']['uses']), gap)
        return {'status': 'infeasible', 'capacity': caps, 'demand': demand, 'minimum_hard_gap': gap, 'funding_cost_annual': None, 'coverage': None}
    assert result['status'] == 'optimal' and result['verified'] is True and result['diagnostic'] is None
    assert {s: sources[s]['cost_bps'] for s in sources} == ({'CASH':15,'REPO':40,'FACILITY':100} if pack == PACKS[0] else {'CASH':10,'REPO':45,'FACILITY':150})
    # Strictly ordered rates fix source totals, even when individual use/lane flows are nonunique.
    draw = {'CASH': min(caps['CASH'], demand)}
    draw['REPO'] = min(useful_repo, demand - draw['CASH'])
    draw['FACILITY'] = demand - draw['CASH'] - draw['REPO']
    assert draw['FACILITY'] <= caps['FACILITY']
    by_source = {s:D(0) for s in sources}; by_use = {u:D(0) for u in uses}; seen = set()
    for f in result['flows']:
        lane = (f['source_id'], f['use_id']); assert lane in allowed and lane not in seen; seen.add(lane)
        amount = D(str(f['nominal'])); assert amount >= 0; near(f['coverage'], amount)
        by_source[lane[0]] += amount; by_use[lane[1]] += amount
    assert set(r['source_id'] for r in result['sources']) == set(sources)
    assert set(r['use_id'] for r in result['uses']) == set(uses)
    for r in result['sources']:
        sid = r['source_id']; near(by_source[sid], draw[sid]); near(r['used'], draw[sid]); near(r['idle'], caps[sid]-draw[sid]); near(r['capacity'], caps[sid])
    for r in result['uses']:
        uid = r['use_id']; near(by_use[uid], uses[uid]['amount']); near(r['coverage'], by_use[uid]); near(r['shortfall'], 0); near(r['demand'], uses[uid]['amount'])
    cost_parts = {s: draw[s]*D(str(sources[s]['cost_bps']))/10000 for s in sources}
    cost = sum(cost_parts.values()); totals = result['totals']
    for key in ('nominal','coverage','demand'): near(totals[key], demand)
    for key in ('shortfall','shortfall_penalty_annual'): near(totals[key], 0)
    for key in ('funding_cost_annual','objective_annual'): near(totals[key], cost)
    return {'status':'optimal','capacity':caps,'demand':demand,'source_draw':draw,'source_idle':{s:caps[s]-draw[s] for s in sources},'cost_components':cost_parts,'funding_cost_annual':cost,'coverage':demand,'minimum_hard_gap':None}


def reconcile_resilience(request, result, pack):
    a = request['analysis_request']; c = a['solve_request']['configuration']; context = a['context']; report = result['resilience']
    base = reconcile_book(a['solve_request'], result['base']['solve'], pack)
    anchor = date.fromisoformat(context['as_of'][:10]); cutoff = anchor + timedelta(days=request['horizon_days'])
    assert report['as_of'] == context['as_of'] and report['cutoff_date'] == str(cutoff)
    assert report['horizon_days'] == request['horizon_days'] and report['day_basis'] == 'CALENDAR_DATES_IN_ASOF_OFFSET'
    assert report['contains_sim'] is True and report['origin_authenticated'] is False and report['qualification'] == 'INCOMPLETE'
    sources = {s['id']:s for s in c['sources']}; meta = {s['source_id']:s for s in context['sources']}
    rows = {s['source_id']:s for s in report['sources']}; assert set(rows) == set(sources)
    buckets = {k:{'capacity':D(0),'proposed_draw':D(0),'source_count':0} for k in ['PAST_DUE','TODAY','NEXT_DAY','DAYS_2_7','DAYS_8_30','AFTER_30_DAYS','UNKNOWN']}
    caps_after = {}; unknown = D(0)
    for sid, s in sources.items():
        row = rows[sid]; maturity = meta[sid]['maturity_date']; days = (date.fromisoformat(maturity)-anchor).days if maturity else None
        bucket = 'UNKNOWN' if days is None else 'PAST_DUE' if days < 0 else 'TODAY' if days == 0 else 'NEXT_DAY' if days == 1 else 'DAYS_2_7' if days <= 7 else 'DAYS_8_30' if days <= 30 else 'AFTER_30_DAYS'
        selected = sid in request['source_ids']; expires = None if days is None else days <= request['horizon_days']
        cap = D(str(s['amount'])); caps_after[sid] = cap*D(str(request['retained_fraction'])) if selected and expires else cap
        assert row['bucket'] == bucket and row['days_to_maturity'] == days and row['maturity_date'] == maturity
        assert row['selected'] == selected and row['expires_by_cutoff'] == expires and row['counterparty'] == meta[sid]['counterparty']
        near(row['capacity_after_scenario'], caps_after[sid]); near(row['capacity'], cap); near(row['proposed_draw'], base['source_draw'][sid]); assert row['current_draw'] is None
        buckets[bucket]['capacity'] += cap; buckets[bucket]['proposed_draw'] += base['source_draw'][sid]; buckets[bucket]['source_count'] += 1
        if days is None: unknown += cap
    for row in report['ladder']:
        assert row['bucket'] in buckets
        for key, expected in buckets[row['bucket']].items(): near(row[key], expected)
    assert len(report['ladder']) == len(buckets) and len({r['bucket'] for r in report['ladder']}) == len(buckets)
    near(report['totals']['capacity'], sum(D(str(s['amount'])) for s in sources.values()))
    near(report['totals']['proposed_draw'], base['demand']); near(report['totals']['unknown_maturity_capacity'], unknown)
    assert report['totals']['current_draw'] is None
    assert result['base']['analysis']['comparison']['status'] == 'NO_BASELINE'
    if not request['source_ids']:
        assert report['scenario'] is None
        return {'status':'ladder_only','capacity_after':caps_after,'unknown_maturity_capacity':unknown,'ladder':buckets}
    assert all(meta[s]['maturity_date'] is not None for s in request['source_ids'])
    import copy
    scenario = copy.deepcopy(a['solve_request'])
    for s in scenario['configuration']['sources']: s['amount'] = float(caps_after[s['id']])
    checked = reconcile_book(scenario, report['scenario']['result'], pack)
    expected_delta = None if checked['funding_cost_annual'] is None else checked['funding_cost_annual']-base['funding_cost_annual']
    if expected_delta is None: assert report['scenario']['funding_cost_change_annual'] is None
    else: near(report['scenario']['funding_cost_change_annual'], expected_delta)
    return {**checked,'capacity_after':caps_after,'cost_change_annual':expected_delta,'unknown_maturity_capacity':unknown,'ladder':buckets}


def require_cases(inputs, outputs, pack, variant):
    expected = set() if variant == 'failure' else {'complete','missing','mismatched','retention-50','retention-100','horizon-7','horizon-30'} | ({'facility-day-1','facility-day-7'} if pack == PACKS[1] else set())
    assert set(inputs['resilience_requests']) == set(outputs['resilience']) == expected


def calculate(directory=HERE):
    rows = {}
    for pack in PACKS:
        books = {}; companions = {}
        for variant in ('base','stress','failure'):
            p = directory / pack
            i = json.loads((p / f'inputs/{variant}.json').read_text()); r = json.loads((p / f'evidence/results/{variant}.json').read_text())
            require_cases(i, r, pack, variant)
            books[variant] = reconcile_book(i['solve_request'], r['solve'], pack)
            companions[variant] = {}
            for name, request in i['resilience_requests'].items():
                result = r['resilience'][name]
                if name == 'mismatched':
                    assert request['analysis_request']['context']['configuration_hash'] != request['analysis_request']['solve_request']['configuration_hash']
                    assert result == {'status':'rejected_before_request','message':'Evidence belongs to a different configuration.','result':None}
                    companions[variant][name] = result
                else: companions[variant][name] = reconcile_resilience(request, result, pack)
        rows[pack] = {'books':books,'companions':companions,'absolute_tolerance':str(TOL),'relative_tolerance':0,'method':'Independent closed-form source totals, Decimal flow/cost checks and calendar-date ladder; no solver or production calculation imports.'}
    return json.loads(json.dumps(rows, default=lambda x: float(x) if isinstance(x,D) else x))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__); parser.add_argument('--write',action='store_true'); parser.add_argument('--directory',type=Path,default=HERE); args=parser.parse_args()
    rows = calculate(args.directory)
    if args.write:
        for pack, row in rows.items(): (args.directory / pack / 'evidence/results/calculations.json').write_text(json.dumps(row,indent=2)+'\n')
    print('Both chapters: six books and all retention/horizon/evidence companions independently reconciled.')
