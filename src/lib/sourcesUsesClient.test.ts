import { afterEach, describe, expect, it, vi } from "vitest";
import { createEmptyConfiguration, createSource, createUse } from "@/data/sourcesUses";
import { solveWorkspace } from "./sourcesUsesClient";
function book() {return {...createEmptyConfiguration(),sources:[{...createSource(),id:"S1",label:"Fictional source",category:"Cash",amount:100}],uses:[{...createUse(),id:"U1",label:"Fictional use",category:"Margin",amount:90}]};}
afterEach(()=>vi.unstubAllGlobals());
describe("SXU solve preflight",()=>{
  it("rejects mixed currency without issuing a request",async()=>{const config=book();config.uses[0].currency="EUR";const fetch=vi.fn();vi.stubGlobal("fetch",fetch);await expect(solveWorkspace(config,new AbortController().signal,false)).rejects.toThrow(/one currency/);expect(fetch).not.toHaveBeenCalled();});
  it("does not solve SIM records with module SIM off",async()=>{const config=book();config.sources[0].provenance="sim";const fetch=vi.fn();vi.stubGlobal("fetch",fetch);await expect(solveWorkspace(config,new AbortController().signal,false)).rejects.toThrow(/SIM/);expect(fetch).not.toHaveBeenCalled();});
  it("makes a numerical-range rejection actionable",async()=>{vi.stubGlobal("fetch",vi.fn().mockResolvedValue(new Response(JSON.stringify({code:"NUMERICAL_RANGE_UNSUPPORTED"}),{status:422})));await expect(solveWorkspace(book(),new AbortController().signal,false)).rejects.toThrow(/numerical limits/);});
});
