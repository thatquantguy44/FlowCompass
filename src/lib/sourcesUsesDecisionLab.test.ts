import { describe, expect, it } from "vitest";
import vectors from "../../contracts/decision_lab/vectors.json";
import { DECISION_EXAMPLES, decisionExample } from "./sourcesUsesDecisionExamples";
import { assertDecisionRequest, verifyDecisionResponse, type DecisionResult } from "./sourcesUsesDecisionLab";

describe("AC-API independent decision contracts",()=>{
  it.each(DECISION_EXAMPLES)("reproduces and independently checks $id",async({id})=>{
    const vector=vectors.find(v=>v.id===id)!;
    const request=await decisionExample(id);
    expect(request).toEqual(vector.request);
    const checked=await verifyDecisionResponse(request,vector.result);
    expect(checked.origin_authenticated).toBe(false);
  });
  it.each(["reservation","recourse","cost","priority","entity","timed-lane","permission","hash","verified-flag"])("rejects tampered %s",async change=>{
    const id=change==="timed-lane"?"timing":change==="entity"||change==="permission"?"entities":"frontier";
    const request=await decisionExample(id),result=structuredClone(vectors.find(v=>v.id===id)!.result) as unknown as DecisionResult;
    if(change==="reservation")result.frontier!.points[1].reservations[0].nominal=0;
    if(change==="recourse")result.frontier!.points[1].scenarios[1].flows[0].nominal+=1;
    if(change==="cost")result.frontier!.points[1].total_cost_annual!+=1;
    if(change==="priority")result.frontier!.points[0].scenarios[0].flows=[];
    if(change==="entity")result.base.entities.rows[0].idle_nominal!+=1;
    if(change==="timed-lane")result.timed!.excluded_lanes=[];
    if(change==="permission")result.permission!.permission_authenticated=true as false;
    if(change==="hash")result.request_hash="0".repeat(64);
    if(change==="verified-flag")result.frontier!.points[0].verification.business=false;
    await expect(verifyDecisionResponse(request,result)).rejects.toThrow();
  });
  it("rejects versions, missing/unknown IDs and stale permissions",async()=>{
    const request=await decisionExample("entities");
    await expect(assertDecisionRequest({...request,schema_version:"unknown"})).rejects.toThrow();
    request.permission_changes[0].expires_at=request.as_of;
    await expect(assertDecisionRequest(request)).rejects.toThrow();
    const timed=await decisionExample("timing");timed.timing!.sources[0].source_id="MISSING";
    await expect(assertDecisionRequest(timed)).rejects.toThrow();
  });
  it("requires exact scenario populations and an all-retained base",async()=>{
    const request=await decisionExample("frontier");
    delete request.frontier!.scenarios[1].retained.BACKUP;
    await expect(assertDecisionRequest(request)).rejects.toThrow();
  });
});
