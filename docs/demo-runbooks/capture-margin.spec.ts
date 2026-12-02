/** G04: shipped fictional inputs, real service, browser verification; no mocks. */
import { test, expect, type Locator } from '@playwright/test';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import baseline from './margin-baseline.json' with { type: 'json' };
import pins from '../../src/lib/sourcesUsesDemoEvidenceExpectations.json' with { type: 'json' };
const root = path.resolve(import.meta.dirname, '../..');
const destination = path.resolve(root, process.env.RUNBOOK_CAPTURE_OUTPUT || 'docs/demo-runbooks', 'margin-call');
const sha = (b: Buffer) => createHash('sha256').update(b).digest('hex');
test('collect margin books, timing companions and withheld paths', async ({page, browser}) => {
  expect(execFileSync('git', ['diff', baseline.application_revision, '--', 'src','services','contracts','package.json','package-lock.json'], {cwd:root,encoding:'utf8'})).toBe('');
  for(const s of baseline.source_files) expect(sha(await readFile(path.join(root,s.path)))).toBe(s.sha256);
  async function save(file:string, value:unknown) { const p=path.join(destination,file); await mkdir(path.dirname(p),{recursive:true}); await writeFile(p,JSON.stringify(value,null,2)+'\n'); }
  const started = new Date().toISOString(), errors:string[]=[], warnings:string[]=[];
  page.on('pageerror', e=>errors.push(e.message));
  page.on('console', e=>{if(e.type()==='error') errors.push(e.text()); if(e.type()==='warning') warnings.push(e.text());});
  await expect.poll(async()=>{try{const r=await page.request.get(`http://127.0.0.1:${process.env.SXU_E2E_SERVICE_PORT}/health`); return r.ok()&&(await r.json()).ready;}catch{return false;}},{timeout:60000}).toBe(true);
  await page.goto('/sources-uses#workspace');
  const cases:string[]=[];
  for(const variant of ['base','stress','failure'] as const) {
    const input=await page.evaluate(async({variant,asOf})=>{
      const packs=await import('/src/lib/sourcesUsesDemoPacks.ts');
      const client=await import('/src/lib/sourcesUsesClient.ts');
      const evidence=await import('/src/lib/sourcesUsesDemoEvidence.ts');
      const configuration=packs.createDemoConfiguration('margin-call',variant,`runbook-margin-call-${variant}`);
      configuration.updatedAt=asOf;
      const solve_request=await client.workspaceRequest(configuration,true);
      const timings:Record<string,any>={};
      if(variant!=='failure') for(const kind of ['complete','missing','stale'] as const) timings[kind==='stale'?'mismatched':kind]=await evidence.createMarginDemoTiming(configuration,kind);
      return {variant,configuration,solve_request,timings};
    },{variant,asOf:baseline.decision_as_of});
    const response=await page.request.post('/api/sources-uses/solve',{data:input.solve_request}); expect(response.ok()).toBe(true);
    const solve=await response.json();
    await page.evaluate(async({request,solve})=>(await import('/src/lib/sourcesUsesSolver.ts')).verifySolveResponse(request,solve),{request:input.solve_request,solve});
    const pin=baseline.cases.find(x=>x.variant_id===variant)!;
    for(const key of ['status','verified','configuration_hash','request_hash'] as const) expect(solve[key]).toBe(pin[key]);
    if(pin.coverage!==null){expect(solve.totals.coverage).toBeCloseTo(pin.coverage,8);expect(solve.totals.funding_cost_annual).toBeCloseTo(pin.funding_cost_annual!,8);}else expect(solve.totals).toBeNull();
    const timing:Record<string,any>={}; cases.push(variant);
    for(const [kind,value] of Object.entries(input.timings)) {
      cases.push(`${variant}:${kind}`);
      timing[kind]=await page.evaluate(async({request,solve,value})=>{try{return await(await import('/src/lib/sourcesUsesIntraday.ts')).evaluateIntraday(request,solve,value);}catch(e){return{status:'rejected',message:(e as Error).message,result:null};}},{request:input.solve_request,solve,value});
      if(kind==='mismatched'){expect(timing[kind].status).toBe('rejected');expect(timing[kind].message).toBe('Timing snapshot does not match this solve.');}
      else {const p=pins.margin.find(x=>x.variant_id===variant&&x.kind===kind)!;expect(timing[kind].timing_hash).toBe(p.timing_hash);expect(timing[kind].status).toBe(p.status);}
    }
    await save(`inputs/${variant}.json`,{...input,unit:baseline.unit});
    await save(`evidence/results/${variant}.json`,{variant,solve,browser_verifier:'pass',timing});
  }
  const screenshots:object[]=[];
  async function capture(id:string, locator:Locator, state:string, cases:string[]){
    const file=`assets/${id}.png`; await mkdir(path.join(destination,'assets'),{recursive:true});
    await locator.screenshot({path:path.join(destination,file),animations:'disabled'});
    screenshots.push({id,path:file,state,cases,captured_at:new Date().toISOString(),route:'/sources-uses#workspace',viewport:page.viewportSize(),locator:locator.toString(),sha256:sha(await readFile(path.join(destination,file)))});
  }
  await page.getByRole('button',{name:'Explore fictional demos'}).first().click();
  const gallery=page.getByRole('dialog',{name:'Fictional demo gallery'});
  await gallery.getByRole('combobox',{name:'Demo pack'}).selectOption('margin-call');
  await gallery.getByRole('radio',{name:/Stress scenario/}).check();
  await capture('01-inputs',gallery.getByRole('region',{name:'Actual demo input changes'}),'Margin grows 70 to 100; capacity unchanged',['base','stress']);
  await gallery.getByRole('button',{name:'Run guided comparison'}).click();
  await expect(gallery.getByTestId('demo-variant-result')).toContainText('Verified LP allocation');
  await capture('02-comparison',gallery.getByTestId('demo-comparison'),'Fresh verified amount comparison',['base','stress']);
  await gallery.getByRole('radio',{name:/Failure scenario/}).check(); await expect(gallery.getByTestId('demo-comparison')).toHaveCount(0);
  await gallery.getByRole('button',{name:'Run guided comparison'}).click();
  await expect(gallery.getByTestId('demo-variant-result')).toContainText('No allocation · infeasible');
  await capture('03-failure',gallery.getByTestId('demo-variant-result'),'Hard gap 60; no allocation',['failure']);
  for(const variant of ['base','stress'] as const){
    if(variant==='stress'){await page.getByRole('button',{name:'Explore fictional demos'}).first().click();await gallery.getByRole('combobox',{name:'Demo pack'}).selectOption('margin-call');await gallery.getByRole('radio',{name:/Stress scenario/}).check();}
    await gallery.getByRole('button',{name:variant==='base'?'Load base into workspace':'Load selected scenario into workspace'}).click(); await expect(gallery).toHaveCount(0);
    const panel=page.getByRole('region',{name:'Intraday funding timeline'}), report=panel.getByTestId('sxu-intraday-report');
    for(const kind of ['complete','missing','mismatched'] as const){
      await panel.getByRole('button',{name:kind==='complete'?'Load fictional margin timing':kind==='missing'?'Load incomplete fictional margin timing':'Load mismatched fictional margin timing',exact:true}).click();
      await expect(report).toHaveCount(0); await panel.getByRole('button',{name:'Analyze intraday timing',exact:true}).click();
      if(kind==='mismatched'){await expect(panel.getByRole('alert')).toContainText('does not match this solve');await expect(report).toHaveCount(0);await capture(`${variant}-${kind}`,panel.getByRole('alert'),'Mismatched identity rejected; prior report cleared',[`${variant}:${kind}`]);}
      else{await expect(report).toContainText(kind==='complete'?'Timing shortfall in supplied allocation':'Timing evidence incomplete; coverage unavailable');const pin=pins.margin.find(x=>x.variant_id===variant&&x.kind===kind)!;await expect(report).toContainText(pin.timing_hash);await capture(`${variant}-${kind}`,report,kind==='complete'?'Amount-feasible plan has late facility funding':'Missing margin deadline; timing withheld',[`${variant}:${kind}`]);}
    }
  }
  expect(errors).toEqual([]);
  const versions=JSON.parse(execFileSync(path.join(root,'.data/venv/bin/python'),['-c',"import json,sys,numpy,scipy,importlib.metadata as m; print(json.dumps(dict(python=sys.version.split()[0],numpy=numpy.__version__,scipy=scipy.__version__,packages=sorted([dict(name=d.metadata['Name'],version=d.version) for d in m.distributions()],key=lambda d:d['name'].lower()))))"],{encoding:'utf8'}));
  await save('evidence/capture.json',{schema_version:'sxu-runbook-capture/1',started_at:started,finished_at:new Date().toISOString(),source_revision:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),application_revision:baseline.application_revision,dirty_tree:execFileSync('git',['status','--porcelain'],{encoding:'utf8'}).trim().length>0,environment:{...versions,node:process.version,browser:browser.version(),playwright:'1.56.1'},command:'npx playwright test --config docs/demo-runbooks/playwright.margin.config.ts',decision_as_of:baseline.decision_as_of,model_version:'sxu-continuous-lp/1',cases,screenshots,console_errors:errors,console_warnings:[...new Set(warnings)],checks:{source_scope:'pass',pinned_books:'pass',browser_verifier:'pass',timing_pins:'pass',report_clearing:'pass'},limitations:['Fictional SIM and origin unverified.','Static assessment of a verified amount allocation, no timing reoptimization.','Domain/second-reader/human timing review pending.']});
});
