import {describe,expect,it} from "vitest";
import {createWorkspaceExample} from "./sourcesUsesWorkspaceExample";
import {applyWorkspaceStress} from "./sourcesUsesStress";

describe("workspace stress inputs",()=>{
  it("applies an explicit multi-factor scenario without changing the original book",()=>{
    const base=createWorkspaceExample();
    expect(applyWorkspaceStress(base,{sourceId:"S1",capacityPercent:100,haircutShift:0,costShiftBps:0,demandPercent:100})).toEqual(base);
    const scenario=applyWorkspaceStress(base,{sourceId:"S1",capacityPercent:50,haircutShift:5,costShiftBps:25,demandPercent:120});
    expect(scenario.sources[0]).toMatchObject({amount:50,haircutPct:5,costBps:125});
    expect(scenario.sources[1]).toEqual(base.sources[1]);expect(scenario.uses[0].amount).toBe(108);
    expect(base.sources[0]).toMatchObject({amount:100,haircutPct:0,costBps:100});expect(base.uses[0].amount).toBe(90);
    expect(scenario.compatibility).toEqual(base.compatibility);
  });
  it("rejects invalid, out of range, missing and precision-losing inputs",()=>{
    const base=createWorkspaceExample(),valid={sourceId:"S1",capacityPercent:100,haircutShift:0,costShiftBps:0,demandPercent:100};
    for(const patch of [{sourceId:"missing"},{capacityPercent:-1},{capacityPercent:201},{demandPercent:201},{haircutShift:-1},{haircutShift:101},{costShiftBps:-101},{costShiftBps:Infinity}])expect(()=>applyWorkspaceStress(base,{...valid,...patch})).toThrow();
    base.sources[0].amount=0.11;
    expect(()=>applyWorkspaceStress(base,{...valid,capacityPercent:33.33333333333333})).toThrow();
  });
});
