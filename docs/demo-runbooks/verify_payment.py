"""G06 coverage, numerical reconstruction and tamper-evident artifact index."""
import argparse,hashlib,json,os,re
from datetime import datetime,timezone
from pathlib import Path
from payment_calculations import HERE,calculate
CHAPTER=HERE/'payment-day-triage';ROOT=HERE.parents[1]
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def verify_coverage(c):
    expected={'base','stress','failure'}|{f'{v}:{k}' for v in ['base','stress'] for k in ['complete','missing','mismatched']}
    assert len(c['cases'])==9 and set(c['cases'])==expected
    expected_images={'01-inputs','02-comparison','03-failure'}|{f'{v}-{k}' for v in ['base','stress'] for k in ['complete','missing','mismatched']}
    assert len(c['screenshots'])==9 and {s['id'] for s in c['screenshots']}==expected_images
    assert all(s['viewport']=={'width':1440,'height':900} for s in c['screenshots'])
    assert c['console_errors']==[] and all(x=='pass' for x in c['checks'].values())
    for s in c['screenshots']:assert sha(CHAPTER/s['path'])==s['sha256']
    assert c['application_revision']==json.loads((HERE/'payment-baseline.json').read_text())['application_revision']

def refresh(capture):
    baseline=json.loads((HERE/'payment-baseline.json').read_text());figures=json.loads((CHAPTER/'evidence/figures.json').read_text())
    assert sha(CHAPTER/figures['figure'])==figures['sha256']
    for s in baseline['source_files']:assert sha(ROOT/s['path'])==s['sha256']
    sources=[ROOT/s['path'] for s in baseline['source_files']]
    shared=[HERE/n for n in ['payment-baseline.json','capture-payment.spec.ts','playwright.payment.config.ts','payment_calculations.py','test_payment.py','plot_payment.py','verify_payment.py']]
    files=[p for p in CHAPTER.rglob('*') if p.is_file() and p.name!='manifest.json']+sources+shared
    words=len(re.findall(r'\b\S+\b',(CHAPTER/'README.md').read_text().split('## Main walkthrough')[1].split('## Supporting theory')[0]))
    assert 5 <= words/130+2 <=10
    manifest={'schema_version':'sxu-runbook-manifest/1','chapter_id':'G06','chapter':'payment-day-triage','generated_at':datetime.now(timezone.utc).isoformat(),'application_revision':baseline['application_revision'],'capture_revision':capture['source_revision'],'capture_dirty_tree':capture['dirty_tree'],'model_version':capture['model_version'],'contracts':['1.0.0','sxu-intraday/1'],'fixture_versions':['sxu-demo-packs/1','sxu-demo-evidence/1'],'unit':baseline['unit'],'decision_as_of':baseline['decision_as_of'],'evidence_clocks':{'captured':'2026-11-27T08:00:00.000Z','expires':'2026-11-28T09:00:00.000Z'},'captured_environment':capture['environment'],'plot_environment':figures['environment'],'cases':capture['cases'],'case_files':{v:{'input':f'inputs/{v}.json','result':f'evidence/results/{v}.json'} for v in ['base','stress','failure']},'screenshots':capture['screenshots'],'timing':{'main_path_words':words,'assumed_words_per_minute':130,'figure_navigation_minutes':2,'estimated_minutes':round(words/130+2,2),'human_rehearsal_measured':False},'review':{'authoring_agent_numerical':'pass: independent Decimal/UTC reconstruction and deliberate-fault tests','authoring_agent_visual':'pass: all nine screenshots and figure opened and inspected 2026-12-02','domain_reviewer':None,'second_reader':None,'human_signoff':'pending'},'commands_receipt':'evidence/verification.json','limitations':[*capture['limitations'],'Manifests exclude their own bytes to avoid circular hashing.','Checksums bind artifacts; they do not authenticate a funding source.','No Python lockfile; exact captured service versions recorded.','Generic timing UI USD labels inherit gallery millions; no conversion.'],'files':[{'path':os.path.relpath(p,CHAPTER),'sha256':sha(p)} for p in sorted(set(files))]}
    (CHAPTER/'evidence/manifest.json').write_text(json.dumps(manifest,indent=2)+'\n')

def verify():
    assert calculate()==json.loads((CHAPTER/'evidence/results/calculations.json').read_text())
    c=json.loads((CHAPTER/'evidence/capture.json').read_text());verify_coverage(c)
    m=json.loads((CHAPTER/'evidence/manifest.json').read_text())
    actual={os.path.relpath(p,CHAPTER) for p in CHAPTER.rglob('*') if p.is_file() and p.name!='manifest.json'}
    indexed={e['path'] for e in m['files']};assert actual<=indexed and len(indexed)==len(m['files'])
    for e in m['files']:assert sha(CHAPTER/e['path'])==e['sha256'],e['path']
    print(f"G06: 9 paths, {len(m['files'])} artifact/source checksums valid; {m['timing']['estimated_minutes']} minute estimate; human review pending.")
if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('--refresh',action='store_true');args=p.parse_args()
    if args.refresh:refresh(json.loads((CHAPTER/'evidence/capture.json').read_text()))
    verify()
