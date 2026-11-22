import {describe,expect,it} from "vitest";
import {withoutComposeSecrets,withoutReviewEnvironment} from "../../../scripts/sxu-review/env-isolation.mjs";
describe("SXU process environment separation",()=>{
 const input={SXU_REVIEW_ADMIN_PASSWORD:"fixture-admin",SXU_REVIEW_BOOTSTRAP_REVIEWER_PASSWORD:"fixture-reviewer",SXU_REVIEW_WRITER_PASSWORD:"fixture-writer",SXU_LOCAL_REVIEW_ENABLED:"true",SXU_REVIEW_DB_NAME:"review",SXU_MODEL_BINDING:"local",OTHER:"keep"};
 it("excludes bootstrap credentials from the terminal server but preserves the writer credential",()=>{
  const actual=withoutComposeSecrets(input);expect(actual.SXU_REVIEW_ADMIN_PASSWORD).toBeUndefined();expect(actual.SXU_REVIEW_BOOTSTRAP_REVIEWER_PASSWORD).toBeUndefined();expect(actual.SXU_REVIEW_WRITER_PASSWORD).toBe("fixture-writer");expect(input.SXU_REVIEW_ADMIN_PASSWORD).toBe("fixture-admin");
 });
 it("excludes every review setting from the solver process",()=>{
  const actual=withoutReviewEnvironment(input);expect(Object.keys(actual).some(key=>key.startsWith("SXU_REVIEW_")||key.startsWith("SXU_LOCAL_REVIEW_"))).toBe(false);expect(actual.SXU_MODEL_BINDING).toBe("local");expect(actual.OTHER).toBe("keep");
 });
});
