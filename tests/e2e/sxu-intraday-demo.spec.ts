import { expect, test } from "@playwright/test";

for (const variant of ["base", "stress"] as const) {
  test(`AC-002/AC-003 intraday ${variant} shows deadline evidence and withholds stale results`, async ({ page }) => {
    await page.goto("/sources-uses#workspace");
    await page.getByRole("button", { name: "Explore fictional demos" }).first().click();
    const gallery = page.getByRole("dialog", { name: "Fictional demo gallery" });
    await gallery.getByRole("combobox", { name: "Demo pack" }).selectOption({ label: "Intraday settlement timing" });
    if (variant === "stress") await gallery.getByRole("radio", { name: /stress/i }).check();
    await gallery.getByRole("button", { name: variant === "base" ? "Load base into workspace" : "Load selected scenario into workspace" }).click();
    const region = page.getByRole("region", { name: "Intraday funding timeline" });
    const report = region.getByTestId("sxu-intraday-report");
    await region.getByRole("button", { name: "Load fictional intraday settlement timing", exact: true }).click();
    await region.getByRole("button", { name: "Analyze intraday timing" }).click();
    await expect(report).toContainText(variant === "base" ? "Supplied allocation covers timed obligations" : "Timing shortfall in supplied allocation");
    await expect(report).toContainText("contains SIM");
    const deadlines = report.getByRole("table", { name: "Coverage by payment deadline" });
    await expect(deadlines).toContainText("PAYROLL");
    const row = deadlines.getByRole("row").filter({ hasText: "SETTLEMENT" });
    await expect(row).toContainText(variant === "base" ? "Covered on time" : "Deadline missed");
    await expect(row.getByRole("cell")).toHaveText(["SETTLEMENT", "2026-11-27T12:00:00.000000Z", "80", variant === "base" ? "80" : "0", variant === "base" ? "0" : "80", "0", "0", variant === "base" ? "0" : "80", variant === "base" ? "Covered on time" : "Deadline missed"]);
    await region.getByRole("button", { name: "Load incomplete fictional intraday settlement timing" }).click();
    await expect(report).toHaveCount(0);
    await region.getByRole("button", { name: "Analyze intraday timing" }).click();
    await expect(report).toContainText("Timing evidence incomplete; coverage unavailable");
    await expect(report.getByRole("table", { name: "Coverage by payment deadline" })).toHaveCount(0);
    await region.getByRole("button", { name: "Load mismatched fictional intraday settlement timing" }).click();
    await region.getByRole("button", { name: "Analyze intraday timing" }).click();
    await expect(region.getByRole("alert")).toContainText("does not match");
    await expect(report).toHaveCount(0);
    await expect(region.getByRole("button", { name: "Export intraday JSON" })).toBeDisabled();
    await page.getByRole("switch", { name: /SIM ON/ }).click();
    await expect(page.getByTestId("sxu-intraday-report")).toHaveCount(0);
  });
}

test("intraday report remains usable at mobile width", async ({ page }) => {
  await page.setViewportSize({width:390,height:844});
  await page.goto("/sources-uses#workspace");
  await page.getByRole("button", {name:"Explore fictional demos"}).first().click();
  const gallery = page.getByRole("dialog",{name:"Fictional demo gallery"});
  await gallery.getByRole("combobox",{name:"Demo pack"}).selectOption({label:"Intraday settlement timing"});
  await gallery.getByRole("button",{name:"Load base into workspace"}).click();
  const region = page.getByRole("region",{name:"Intraday funding timeline"});
  await region.getByRole("button",{name:"Load fictional intraday settlement timing",exact:true}).click();
  await region.getByRole("button",{name:"Analyze intraday timing"}).click();
  await expect(region.getByRole("table",{name:"Coverage by payment deadline"})).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
});
