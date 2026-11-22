import {describe,it,expect,vi,afterEach} from "vitest";
import vectors from "../../contracts/sources_uses/fixtures/lane-cost-v2-vectors.json";
import { createWorkspaceExample } from "./sourcesUsesWorkspaceExample";
import { laneWorkspaceRequest, solveLaneWorkspace } from "./sourcesUsesLaneClient";
import { laneConfigurationHash } from "./sourcesUsesLaneCost";
afterEach(()=>vi.unstubAllGlobals());
describe("v2 workspace client",()=>{
  it("preserves SIM lane provenance and binds it to the request",async()=>{
    const c=createWorkspaceExample("sample-comparison"),rule=c.compatibility.find(r=>r.status==="allowed")!;
    const book={...c,schemaVersion:2,laneCosts:[{sourceId:rule.sourceId,useId:rule.useId,costBps:0,provenance:"sim" as const}]};
    await expect(laneWorkspaceRequest(book,false)).rejects.toThrow(/SIM/);
    const request=await laneWorkspaceRequest(book,true);
    expect(request.lane_costs[0].provenance).toBe("sim");
    expect(request.configuration_hash).toBe(await laneConfigurationHash(request.configuration,request.lane_costs));
  });
  it("verifies service responses before presenting them",async()=>{
    const c=createWorkspaceExample("sample-comparison");
    const book={...c,schemaVersion:2,laneCosts:[]};
    vi.stubGlobal("fetch",vi.fn().mockResolvedValue(new Response(JSON.stringify(vectors[0].result))));
    await expect(solveLaneWorkspace(book,new AbortController().signal,true)).rejects.toThrow();
  });
});

it("rejects lane costs when a user tries to use v1 solve",async()=>{
  const {workspaceRequest}=await import("./sourcesUsesClient");
  const c=createWorkspaceExample("sample-comparison");
  await expect(workspaceRequest({...c,schemaVersion:2,laneCosts:[]},true)).rejects.toThrow(/version 2/i);
});
