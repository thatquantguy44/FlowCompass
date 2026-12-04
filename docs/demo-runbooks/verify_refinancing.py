"""Verify only the G02/G03 evidence bundles; --refresh resets visual review."""
import argparse
from datetime import datetime, timezone
import hashlib
import json
import os
from pathlib import Path
import re
from refinancing_calculations import calculate, HERE, PACKS
from verify_pilot import validate_files

ROOT = HERE.parents[1]
sha = lambda p: hashlib.sha256(p.read_bytes()).hexdigest()
COMPANIONS = ['complete','missing','mismatched','retention-50','retention-100','horizon-7','horizon-30']


def expected_cases(pack):
    extra = ['facility-day-1','facility-day-7'] if pack == PACKS[1] else []
    return {'base','stress','failure',*[f'{v}:{k}' for v in ['base','stress'] for k in COMPANIONS+extra]}


def verify_capture(pack, capture):
    assert set(capture['cases']) == expected_cases(pack) and len(capture['cases']) == len(expected_cases(pack))
    assert capture['console_errors'] == [] and all(v == 'pass' for v in capture['checks'].values())
    ids = {'01-inputs','02-comparison','03-failure',*[f'{v}-{k}' for v in ['base','stress'] for k in ['complete','missing','mismatched']]}
    assert len(capture['screenshots']) == 9 and {s['id'] for s in capture['screenshots']} == ids
    for s in capture['screenshots']:
        assert s['viewport'] == {'width':1440,'height':900}
        assert sha(HERE/pack/s['path']) == s['sha256']
        assert set(s['cases']) <= expected_cases(pack)


def refresh(pack, capture, baseline):
    chapter = HERE/pack; text=(chapter/'README.md').read_text()
    main=text.split('<!-- walkthrough:start -->')[1].split('<!-- walkthrough:end -->')[0]
    words=len(re.findall(r'\b[\w’−]+\b',re.sub(r'\]\([^)]*\)',']',main)))
    timing=round(words/130+2,2); assert 5<=timing<=10,(pack,words,timing)
    shared=[HERE/n for n in ['refinancing-baseline.json','capture-refinancing.spec.ts','playwright.refinancing.config.ts','refinancing_calculations.py','test_refinancing.py','plot_refinancing.py','verify_refinancing.py','verify_pilot.py']]
    files=[p for p in chapter.rglob('*') if p.is_file() and p.name!='manifest.json']+shared+[ROOT/r['path'] for r in baseline['source_files']]
    figures=json.loads((chapter/'evidence/figures.json').read_text())
    manifest={'schema_version':'sxu-runbook-manifest/1','chapter':pack,'generated_at':datetime.now(timezone.utc).isoformat(),'application_revision':baseline['application_revision'],'capture_revision':capture['source_revision'],'capture_dirty_tree':capture['dirty_tree'],'model_version':capture['model_version'],'contracts':['1.0.0','sxu-context/1','sxu-analysis/1','sxu-resilience/1'],'fixture_versions':['sxu-demo-packs/1','sxu-demo-evidence/1'],'unit':baseline['unit'],'decision_as_of':baseline['decision_as_of'],'evidence_clocks':{'effective_at':'2026-11-27T09:00:00.000Z','captured_at':'2026-11-27T09:00:00.000Z','expires_at':'2026-12-28T09:00:00.000Z'},'capture_started_at':capture['started_at'],'capture_finished_at':capture['finished_at'],'environment':capture['environment'],'plot_environment':figures['environment'],'cases':capture['cases'],'screenshots':capture['screenshots'],'input_result_map':{v:{'input':f'inputs/{v}.json','result':f'evidence/results/{v}.json','companion_requests':'resilience_requests','companion_results':'resilience'} for v in ['base','stress','failure']},'timing':{'main_path_words':words,'assumed_words_per_minute':130,'figure_navigation_minutes':2,'estimated_minutes':timing,'human_rehearsal_measured':False},'review':{'numerical':'pass: independent Decimal arithmetic and mutation regressions','visual':'pending: open every image after regeneration','domain_reviewer':None,'second_reader':None,'human_signoff':'pending'},'commands':[capture['command'],'python3 docs/demo-runbooks/refinancing_calculations.py --write','python3 -m unittest discover -s docs/demo-runbooks -p test_refinancing.py','python3 docs/demo-runbooks/plot_refinancing.py','python3 docs/demo-runbooks/verify_refinancing.py','npm run docs:check'],'limitations':[*capture['limitations'],'Timing is a reading/navigation estimate, not a measured rehearsal.','Generic workspace USD labels inherit the declared gallery USD-million scale.','Two existing React Router warnings remain in each receipt.','Python has no lockfile; actual installed package versions are recorded.','Checksums establish artifact identity, not origin authentication; manifest excludes its own bytes.'],'files':[{'path':os.path.relpath(p,chapter),'sha256':sha(p)} for p in sorted(set(files))]}
    (chapter/'evidence/manifest.json').write_text(json.dumps(manifest,indent=2)+'\n')


def verify(refresh_files=False):
    checked=calculate(); baseline=json.loads((HERE/'refinancing-baseline.json').read_text())
    validate_files(ROOT,baseline['source_files'])
    for pack in PACKS:
        chapter=HERE/pack; capture=json.loads((chapter/'evidence/capture.json').read_text());verify_capture(pack,capture)
        assert checked[pack] == json.loads((chapter/'evidence/results/calculations.json').read_text())
        if refresh_files: refresh(pack,capture,baseline)
        manifest=json.loads((chapter/'evidence/manifest.json').read_text());validate_files(chapter,manifest['files'])
        required={p.resolve() for p in chapter.rglob('*') if p.is_file() and p.name!='manifest.json'}
        assert required <= {(chapter/r['path']).resolve() for r in manifest['files']}
        assert set(manifest['cases']) == expected_cases(pack)
        assert manifest['screenshots'] == capture['screenshots']
        assert 5<=manifest['timing']['estimated_minutes']<=10 and manifest['timing']['human_rehearsal_measured'] is False
        for target in re.findall(r'!\[[^\]]*\]\(([^)]+)\)',(chapter/'README.md').read_text()):
            assert not Path(target).is_absolute() and (chapter/target).is_file()
        print(f"{pack}: {len(manifest['files'])} checksums, {len(manifest['cases'])} cases; walkthrough estimate {manifest['timing']['estimated_minutes']} minutes. Human review pending.")


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--refresh',action='store_true');verify(parser.parse_args().refresh)
