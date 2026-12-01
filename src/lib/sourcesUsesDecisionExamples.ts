import { createDemoConfiguration } from "./sourcesUsesDemoPacks";
import { workspaceRequest } from "./sourcesUsesClient";
import type { DecisionRequest, TimingConstraints } from "./sourcesUsesDecisionLab";
import type { SourceEvidence } from "./sourcesUsesAnalysis";

export const DECISION_EXAMPLES=[{id:"timing",label:"Timely alternative to a cheap late line"},{id:"timing-gap",label:"No funding before the deadline"},{id:"entities",label:"Ring fence and explicit permission scenario"},{id:"hard-ring-gap",label:"Entity hard gap despite aggregate spare capacity"},{id:"frontier",label:"Optimize cost versus source-loss coverage"},{id:"hard-frontier",label:"Hard demand survives every declared loss"}] as const;
export type DecisionExampleId=typeof DECISION_EXAMPLES[number]["id"];
const AS_OF="2026-11-27T09:00:00Z";
const evidence=():SourceEvidence=>({origin:"Fictional decision lab",effective_at:AS_OF,captured_at:AS_OF,expires_at:"2026-11-28T00:00:00Z",provenance:"sim",reconciliation:"RECONCILED"});

export async function decisionExample(id:DecisionExampleId):Promise<DecisionRequest> {
  const book=createDemoConfiguration(id==="entities"||id==="hard-ring-gap"?"entity-ring-fence":"intraday-settlement",id==="hard-ring-gap"?"failure":"base");
  let timing:TimingConstraints|null=null;
  const permission_changes:DecisionRequest["permission_changes"]=[];
  let frontier:DecisionRequest["frontier"]=null;
  if(id==="entities") {
    book.sources.find(s=>s.id==="B_CASH")!.amount=30;book.sources.find(s=>s.id==="B_FACILITY")!.amount=0;
    const use=book.uses.find(u=>u.id==="B_PAYMENT")!;use.policy="soft";use.priorityTier=2;use.shortfallPenaltyBps=400;
    permission_changes.push({source_id:"A_CASH",use_id:"B_PAYMENT",status:"allowed",policy_ref:"fictional-transfer-scenario",effective_at:AS_OF,expires_at:"2026-11-28T00:00:00Z"});
  } else if(id!=="hard-ring-gap") {
    // Reuse explicit SIM record shapes, with new scenario-specific funding inputs.
    book.sources=[{...book.sources[0],id:"CHEAP",label:"Fictional cheap line",amount:100,costBps:10},{...book.sources[1],id:"BACKUP",label:"Fictional timely backup",amount:100,costBps:100}];
    book.uses=[{...book.uses[0],id:"PAYMENT",label:"Fictional payment",amount:100,policy:id==="frontier"?"soft":"hard",shortfallPenaltyBps:1000}];
    book.compatibility=book.sources.map(s=>({sourceId:s.id,useId:"PAYMENT",status:"allowed",note:"Explicit fictional eligibility",provenance:"sim"}));
    if(id==="timing"||id==="timing-gap") timing={schema_version:"sxu-timing-constraints/1",as_of:AS_OF,sources:book.sources.map(s=>({source_id:s.id,instruction_at:AS_OF,available_at:s.id==="CHEAP"||id==="timing-gap"?"2026-11-27T13:00:00Z":"2026-11-27T11:00:00Z",cutoff_at:"2026-11-27T10:00:00Z",time_to_cash_minutes:0,calendar:"OPEN",evidence:evidence()})),uses:[{use_id:"PAYMENT",deadline_at:"2026-11-27T12:00:00Z",evidence:evidence()}]};
    if(id==="frontier"||id==="hard-frontier") frontier={schema_version:"sxu-reserve-frontier/1",targets_pct:[0,25,50,75,100],reservation_cost_bps:{CHEAP:10,BACKUP:100},scenarios:[{id:"base",retained:{CHEAP:1,BACKUP:1}},{id:"cheap-loss",retained:{CHEAP:0,BACKUP:1}}]};
  }
  return {schema_version:"sxu-decision-lab/1",solve_request:await workspaceRequest(book,true),as_of:AS_OF,timing,permission_changes,frontier};
}
