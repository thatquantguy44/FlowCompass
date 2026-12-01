import { expect, test, type Page } from "@playwright/test";

async function openShowcase(page:Page) {
  await page.goto("/sources-uses#workspace");
  await page.getByRole("button",{name:"Platform showcase",exact:true}).click();
  return page.getByRole("dialog",{name:"Funding platform showcase"});
}

test("AC-SC-002 runs the complete native-packet-to-replay funding story through the real service",async({page})=>{
  const dialog=await openShowcase(page);
  await dialog.getByRole("combobox",{name:"Funding packet example"}).selectOption("valid");
  await dialog.getByRole("button",{name:"Check funding packet"}).click();
  await expect(dialog.getByTestId("funding-adapter-result")).toContainText("Adapter ready");
  await dialog.getByRole("button",{name:"Run funding showcase"}).click();
  await expect(dialog.getByTestId("funding-showcase-complete")).toBeVisible({timeout:60000});
  await expect(dialog.getByTestId("showcase-adapter")).toContainText("140,000 / 140,000 individual USD");
  await expect(dialog.getByTestId("showcase-adapter")).toContainText("780.00 USD");
  for(const id of ["payments","outage","resilience","intraday","explanation","replay"])await expect(dialog.getByTestId(`showcase-${id}`)).toBeVisible();
  await expect(dialog.getByTestId("showcase-intraday")).toContainText("80 USD-million settlement deadline gap");
  await expect(dialog.getByTestId("showcase-explanation")).toContainText("70 → 0");
  const recommendation=dialog.getByRole("table",{name:"Verified adapter funding recommendation"});
  await expect(recommendation).toContainText("60,000");
  await expect(recommendation).toContainText("80,000");
  const evidenceDownload=page.waitForEvent("download");
  await dialog.getByRole("button",{name:"Export showcase evidence"}).click();
  const evidence=await evidenceDownload;
  const evidenceFile=await evidence.path();
  const fs=await import("node:fs/promises");
  const exported=JSON.parse(await fs.readFile(evidenceFile!,"utf8"));
  expect(exported.source_packet.schema_version).toBe("sxu-funding-ledger/1");
  expect(exported.adapter.receipt.origin_authenticated).toBe(false);
  expect(exported.steps).toHaveLength(7);
  await dialog.getByTestId("funding-showcase-complete").screenshot({path:".data/showcase-complete.png"});
  const downloadPromise=page.waitForEvent("download");
  await dialog.getByRole("button",{name:"Export replay bundle"}).click();
  const download=await downloadPromise;
  expect(download.suggestedFilename()).toBe("SXU_showcase_case_bundle.json");
  const file=await download.path();
  expect(file).toBeTruthy();
  const {readFile}=await import("node:fs/promises");
  const bundle=JSON.parse(await readFile(file!,"utf8"));
  expect(bundle.units).toMatchObject({amount_unit:"USD",basis:"native_currency",conversion_applied:false});
  expect(bundle.origin_authenticated).toBe(false);
  expect(bundle.artifact.result.solve.verified).toBe(true);
  await dialog.getByRole("button",{name:"Load replay inputs into workspace"}).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByRole("combobox",{name:"Choose configuration"})).toContainText("Funding adapter example");
  await expect(page.getByTestId("sxu-workspace-result")).toHaveCount(0);
  await expect(page.getByText(/Run a fresh solve or analysis before treating any result as current/)).toBeVisible();
  const solver=page.getByRole("region",{name:"Workspace funding solver"});
  await solver.getByRole("button",{name:"Solve funding book",exact:true}).click();
  await expect(solver.getByTestId("sxu-workspace-result")).toContainText("Verified LP allocation");

});

test("AC-FD-003 rejection examples never call the solver and clear previous readiness",async({page})=>{
  let calls=0;page.on("request",request=>{if(request.url().includes("/api/sources-uses/solve"))calls++;});
  const dialog=await openShowcase(page);
  for(const [id,code] of [["units","UNIT"],["expired","CLOCK"],["eligibility","ELIGIBILITY"],["reconciliation","RECONCILIATION"],["tamper","RECONCILIATION"]]) {
    await dialog.getByRole("combobox",{name:"Funding packet example"}).selectOption(id);
    await dialog.getByRole("button",{name:"Check funding packet"}).click();
    await expect(dialog.getByTestId("funding-adapter-result")).toContainText("Adapter rejected");
    await expect(dialog.getByTestId("funding-adapter-result")).toContainText(code);
    await expect(dialog.getByRole("button",{name:"Run funding showcase"})).toBeDisabled();
  }
  expect(calls).toBe(0);
  await dialog.getByRole("combobox",{name:"Funding packet example"}).selectOption("valid");
  await dialog.getByRole("button",{name:"Check funding packet"}).click();
  await expect(dialog.getByRole("button",{name:"Run funding showcase"})).toBeEnabled();
  await dialog.getByRole("textbox",{name:"Funding ledger JSON"}).fill("{}");
  await expect(dialog.getByTestId("funding-adapter-result")).toHaveCount(0);
  await expect(dialog.getByRole("button",{name:"Run funding showcase"})).toBeDisabled();
});

test("AC-SC-003 a failed rerun clears complete results and export controls",async({page})=>{
  const dialog=await openShowcase(page);
  await dialog.getByRole("combobox",{name:"Funding packet example"}).selectOption("valid");
  await dialog.getByRole("button",{name:"Check funding packet"}).click();
  await dialog.getByRole("button",{name:"Run funding showcase"}).click();
  await expect(dialog.getByTestId("funding-showcase-complete")).toBeVisible({timeout:60000});
  await page.route("**/api/sources-uses/solve",route=>route.fulfill({status:503,contentType:"application/json",body:'{"code":"UNAVAILABLE"}'}));
  await dialog.getByRole("button",{name:"Run funding showcase"}).click();
  await expect(dialog.getByRole("alert")).toContainText("service is unavailable");
  await expect(dialog.getByTestId("funding-showcase-complete")).toHaveCount(0);
  await expect(dialog.getByRole("button",{name:"Export replay bundle"})).toHaveCount(0);
  await expect(dialog.getByTestId("showcase-adapter")).toHaveCount(0);
});

test("AC-SC-004 mobile showcase is keyboard reachable and SIM-off blocks entry",async({page})=>{
  await page.setViewportSize({width:390,height:844});
  const dialog=await openShowcase(page);
  await dialog.getByRole("combobox",{name:"Funding packet example"}).selectOption("units");
  await dialog.getByRole("button",{name:"Check funding packet"}).click();
  await expect(dialog.getByTestId("funding-adapter-result")).toContainText("UNIT");
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1)).toBe(true);
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(page.getByRole("button",{name:"Platform showcase",exact:true})).toBeFocused();
  await page.getByRole("switch",{name:/SIM ON/}).click();
  await expect(page.getByRole("button",{name:"Platform showcase",exact:true})).toBeDisabled();
});
