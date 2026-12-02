import { defineConfig } from "@playwright/test";
import original from "../../playwright.config";

export default defineConfig({
  ...original,
  testDir: ".",
  testMatch: "capture-refinancing.spec.ts",
  timeout: 180_000,
  reporter: "list",
  outputDir: "../../.data/demo-runbooks/refinancing-playwright",
});
