import { assertSolveRequestShape, canonicalHash, configurationHash, type SolveRequest } from "./sourcesUsesContract";
import { timestampMicros } from "./sourcesUsesDates";
import { verifySolveResponse, type SolveResponse } from "./sourcesUsesSolver";
import { laneConfigurationHash, verifyLaneSolveResponse, type LaneSolveRequest, type LaneSolveResponse } from "./sourcesUsesLaneCost";
import { verifiedPlanHash } from "./sourcesUsesPlanHash";
import { evaluateIntraday, type IntradayInput } from "./sourcesUsesIntraday";
import { assessCollateral, type CollateralEvidence, type CollateralInput } from "./sourcesUsesCollateral";
import {addDecimal,compareDecimal,decimal,decimalNumber,decimalString,multiplyDecimal,subtractDecimal,type Decimal} from "./sourcesUsesDecimal";

interface SourceShock {source_id:string;capacity_loss_pct:number;haircut_add_pct:number}
interface UseShock {use_id:string;demand_increase_pct:number}
interface Recovery {source_id:string;amount:number;max_amount:number;permitted:boolean;collateral_required:boolean;evidence:CollateralEvidence}
export interface ReverseStressInput {schema_version:"sxu-reverse-stress/1"|"sxu-reverse-stress/2";configuration_hash:string;request_hash:string;as_of:string;levels:number[];source_shocks:SourceShock[];use_shocks:UseShock[];timing:IntradayInput|null;recovery:Recovery|null;collateral:CollateralInput|null}
type FundingRequest=SolveRequest|LaneSolveRequest;
type FundingResult=SolveResponse|LaneSolveResponse;
type Timing=Awaited<ReturnType<typeof evaluateIntraday>>;
type Collateral=Awaited<ReturnType<typeof assessCollateral>>;
interface Scenario {severity:number;request_hash:string;plan_hash:string|null;status:string;timing:Timing|null;result:FundingResult}
interface Failure {severity:number;kind:"STATIC_INFEASIBLE"|"TIMING_SHORTFALL";request_hash:string}
interface RecoveryReport {status:"NOT_PERMITTED"|"AUTHORITY_INCOMPLETE"|"SOLVE_UNAVAILABLE"|"STATIC_INFEASIBLE"|"STATIC_ONLY"|"NOT_TIMELY"|"COLLATERAL_UNASSESSED"|"TIMELY_RESTORED";source_id:string;amount:number;plan_hash:string|null;funding_cost_change_from_base_annual:number|null;funding_cost_change_from_base_annual_exact:string|null;result:FundingResult|null;timing:Timing|null;collateral:Collateral|null;lane_economics?:{lane_cost_change_annual:number;lane_cost_change_annual_exact:string;total_funding_cost_change_annual:number;total_funding_cost_change_annual_exact:string}}
const verifyFundingSolve=(request:FundingRequest,result:unknown)=>request.api_schema_version==="2.0.0"?verifyLaneSolveResponse(request,result):verifySolveResponse(request,result);
const hashConfiguration=(request:FundingRequest)=>request.api_schema_version==="2.0.0"?laneConfigurationHash(request.configuration,request.lane_costs):configurationHash(request.configuration);
function shape(value:unknown,keys:readonly string[]){if(!value||typeof value!=="object"||Array.isArray(value)||Object.keys(value).length!==keys.length||keys.some(k=>!Object.hasOwn(value,k)))throw new Error("Unexpected or missing stress field.");}
function bounded(value:unknown,min:number,max:number){if(typeof value!=="number"||!Number.isFinite(value)||value<min||value>max)throw new Error("Invalid stress bound.");}
function exact(value:Decimal):number {const number=decimalNumber(value);if(!Number.isFinite(number)||compareDecimal(decimal(number),value)!==0)throw new Error("Scenario numerical precision is unsupported; no values were rounded.");return number;}
function ratio(value:Decimal):Decimal{return {...value,exponent:value.exponent-2};}
function addPercent(base:number,percent:number,severity:number):number{return exact(addDecimal(decimal(base),ratio(multiplyDecimal(multiplyDecimal(decimal(base),decimal(percent)),decimal(severity)))));}
function subtractPercent(base:number,percent:number,severity:number):number{return exact(subtractDecimal(decimal(base),ratio(multiplyDecimal(multiplyDecimal(decimal(base),decimal(percent)),decimal(severity)))));}
function validate(request:FundingRequest,input:ReverseStressInput){
  if(request.api_schema_version!=="1.0.0"&&request.api_schema_version!=="2.0.0"||request.api_schema_version==="1.0.0"&&Object.hasOwn(request,"lane_costs"))throw new Error("Unsupported or mismatched stress request version.");
  if(request.api_schema_version==="1.0.0")assertSolveRequestShape(request);
  shape(input,["schema_version","configuration_hash","request_hash","as_of","levels","source_shocks","use_shocks","timing","recovery","collateral"]);
  if(input.schema_version!==(request.api_schema_version==="2.0.0"?"sxu-reverse-stress/2":"sxu-reverse-stress/1")||input.configuration_hash!==request.configuration_hash||typeof input.request_hash!=="string"||typeof input.as_of!=="string")throw new Error("Stress snapshot does not match this book.");
  const asOf=timestampMicros(input.as_of);
  if(!Array.isArray(input.levels)||input.levels.length<2||input.levels.length>7||input.levels[0]!==0||input.levels.some((n,i)=>typeof n!=="number"||!Number.isFinite(n)||n<0||n>1||(i>0&&n<=input.levels[i-1])))throw new Error("Severity levels must be strictly increasing from zero, with at most seven points.");
  if(!Array.isArray(input.source_shocks)||input.source_shocks.length>50||!Array.isArray(input.use_shocks)||input.use_shocks.length>50)throw new Error("Invalid stress scope.");
  const sources=new Set(request.configuration.sources.map(s=>s.id)),uses=new Set(request.configuration.uses.map(u=>u.id));
  if(new Set(input.source_shocks.map(s=>s.source_id)).size!==input.source_shocks.length||new Set(input.use_shocks.map(u=>u.use_id)).size!==input.use_shocks.length)throw new Error("Duplicate stress record.");
  for(const source of input.source_shocks){shape(source,["source_id","capacity_loss_pct","haircut_add_pct"]);if(!sources.has(source.source_id))throw new Error("Unknown stress source.");bounded(source.capacity_loss_pct,0,100);bounded(source.haircut_add_pct,0,100);const base=request.configuration.sources.find(s=>s.id===source.source_id)!;if(addDecimal(decimal(base.haircut_pct),multiplyDecimal(decimal(source.haircut_add_pct),decimal(input.levels.at(-1)!))).coefficient<0n||compareDecimal(addDecimal(decimal(base.haircut_pct),multiplyDecimal(decimal(source.haircut_add_pct),decimal(input.levels.at(-1)!))),decimal(100))>0)throw new Error("Scenario haircut exceeds 100 percent.");}
  for(const use of input.use_shocks){shape(use,["use_id","demand_increase_pct"]);if(!uses.has(use.use_id))throw new Error("Unknown stress use.");bounded(use.demand_increase_pct,0,1000);}
  if(!input.source_shocks.some(s=>s.capacity_loss_pct>0||s.haircut_add_pct>0)&&!input.use_shocks.some(u=>u.demand_increase_pct>0))throw new Error("At least one nonzero shock is required.");
  if(!input.source_shocks.some(shock=>request.configuration.sources.find(source=>source.id===shock.source_id)!.amount>0&&(shock.capacity_loss_pct>0||shock.haircut_add_pct>0))&&!input.use_shocks.some(shock=>request.configuration.uses.find(use=>use.id===shock.use_id)!.amount>0&&shock.demand_increase_pct>0))throw new Error("The declared shocks have no effect on the book.");
  if(input.timing!==null&&(input.timing.schema_version!==(request.api_schema_version==="2.0.0"?"sxu-intraday/2":"sxu-intraday/1")||input.timing.configuration_hash!==input.configuration_hash||input.timing.request_hash!==input.request_hash||timestampMicros(input.timing.as_of)!==asOf))throw new Error("Timing snapshot does not match the base stress book and as-of.");
  if(input.collateral!==null&&(input.collateral.schema_version!==(request.api_schema_version==="2.0.0"?"sxu-collateral/2":"sxu-collateral/1")||input.collateral.configuration_hash!==input.configuration_hash||input.collateral.request_hash!==input.request_hash||timestampMicros(input.collateral.as_of)!==asOf))throw new Error("Collateral snapshot does not match the base stress book and as-of.");
  if(input.recovery!==null){const a=input.recovery;shape(a,["source_id","amount","max_amount","permitted","collateral_required","evidence"]);if(!sources.has(a.source_id)||typeof a.permitted!=="boolean"||typeof a.collateral_required!=="boolean")throw new Error("Invalid recovery authority.");bounded(a.amount,0,1e12);bounded(a.max_amount,0,1e12);if(a.amount>a.max_amount)throw new Error("Recovery exceeds its declared maximum.");}
  return asOf;
}
export function assertReverseStressInput(request:FundingRequest,input:ReverseStressInput):void { validate(request,input); }
function evidenceComplete(e:CollateralEvidence,asOf:bigint):boolean {
  shape(e,["origin","effective_at","captured_at","expires_at","provenance","reconciliation"]);
  if(e.origin!==null&&(typeof e.origin!=="string"||e.origin.length>256))throw new Error("Invalid recovery origin.");
  if(!["user_input","warehouse","provider","sim"].includes(e.provenance)||!["RECONCILED","UNRECONCILED","CONFLICT","MISSING"].includes(e.reconciliation))throw new Error("Invalid recovery evidence.");
  const parse=(v:string|null)=>v===null?null:timestampMicros(v),effective=parse(e.effective_at),captured=parse(e.captured_at),expires=parse(e.expires_at);
  return !!e.origin?.trim()&&effective!==null&&captured!==null&&expires!==null&&effective<=asOf&&captured<=asOf&&expires>asOf&&expires>=effective&&e.reconciliation==="RECONCILED";
}
export async function buildStressedRequest<R extends FundingRequest>(request:R,input:ReverseStressInput,severity:number):Promise<R> {
  validate(request,input);bounded(severity,0,1);
  const configuration=structuredClone(request.configuration);
  for(const shock of input.source_shocks){const source=configuration.sources.find(s=>s.id===shock.source_id)!;source.amount=subtractPercent(source.amount,shock.capacity_loss_pct,severity);source.haircut_pct=exact(addDecimal(decimal(source.haircut_pct),multiplyDecimal(decimal(shock.haircut_add_pct),decimal(severity))));if(source.haircut_pct>100)throw new Error("Scenario haircut exceeds 100 percent.");}
  for(const shock of input.use_shocks){const use=configuration.uses.find(u=>u.id===shock.use_id)!;use.amount=addPercent(use.amount,shock.demand_increase_pct,severity);}
  return {...request,configuration,configuration_hash:await hashConfiguration({...request,configuration})};
}
async function timingFor(request:FundingRequest,result:FundingResult,input:ReverseStressInput):Promise<Timing|null> {
  if(!input.timing)return null;
  return evaluateIntraday(request,result,{...input.timing,configuration_hash:request.configuration_hash,request_hash:result.request_hash});
}
export async function runReverseStress<R extends FundingRequest>(request:R,inputResult:unknown,input:ReverseStressInput,solve:(request:R)=>Promise<unknown>,signal?:AbortSignal) {
  const asOf=validate(request,input),base=await verifyFundingSolve(request,inputResult);
  if(!base.verified||base.status!=="optimal"||input.request_hash!==base.request_hash||await hashConfiguration(request)!==request.configuration_hash)throw new Error("A matching verified base allocation is required.");
  if(input.recovery)evidenceComplete(input.recovery.evidence,asOf);
  const basePlan=await verifiedPlanHash(base),stressHash=await canonicalHash({base_plan_hash:basePlan,input});
  const containsSim=base.source_mode!=="USER_INPUT"||input.recovery?.evidence.provenance==="sim"||!!input.timing&&[...input.timing.sources,...input.timing.uses].some(r=>r.evidence.provenance==="sim")||!!input.collateral&&[input.collateral.inventory_evidence,input.collateral.commitments_evidence,...input.collateral.lots.map(l=>l.evidence),...input.collateral.commitments.map(c=>c.evidence),...input.collateral.assignments.map(a=>a.evidence)].some(e=>e.provenance==="sim");
  const assumptions=["USER_DECLARED_SHOCKS_NOT_OBSERVATIONS","GRID_NOT_GLOBAL_MINIMUM","NO_EXECUTION_OR_RESERVATION","ORIGIN_NOT_AUTHENTICATED"];
  if(request.api_schema_version==="2.0.0")assumptions.push("LANE_COSTS_HELD_CONSTANT","UNREPORTED_LANE_COSTS_MODELED_ZERO");
  const scenarios:Scenario[]=[],baseResult={stress_hash:stressHash,base_plan_hash:basePlan,as_of:input.as_of,contains_sim:containsSim,origin_authenticated:false,assumptions};
  let firstFailure:Failure|null=null,failedRequest:R|null=null,timingUnknown=false;
  for(const severity of input.levels){
    signal?.throwIfAborted();
    const scenario=await buildStressedRequest(request,input,severity);
    let result:FundingResult;
    try{result=severity===0?base:await verifyFundingSolve(scenario,await solve(scenario));}catch{if(signal?.aborted)throw new DOMException("Aborted","AbortError");return {...baseResult,status:"INDETERMINATE" as const,scenarios,first_failure:null,recovery:null,issue:"SCENARIO_SOLVE_UNAVAILABLE_OR_UNVERIFIED"};}
    signal?.throwIfAborted();
    if(result.status==="infeasible") {scenarios.push({severity,request_hash:result.request_hash,plan_hash:null,status:"STATIC_INFEASIBLE",timing:null,result});firstFailure={severity,kind:"STATIC_INFEASIBLE",request_hash:result.request_hash};failedRequest=scenario;break;}
    if(!result.verified||result.status!=="optimal")return {...baseResult,status:"INDETERMINATE" as const,scenarios,first_failure:null,recovery:null,issue:"SCENARIO_NOT_VERIFIED"};
    let timing:Timing|null=null;
    try{timing=await timingFor(scenario,result,input);}catch{timingUnknown=true;}
    if(!timing||timing.status!=="COMPLETE")timingUnknown=true;
    const timelyFailure=timing?.status==="COMPLETE"&&timing.timely_coverage===false;
    scenarios.push({severity,request_hash:result.request_hash,plan_hash:await verifiedPlanHash(result),status:timelyFailure?"TIMING_SHORTFALL":timing?.status==="COMPLETE"?"STATIC_AND_TIMING_CHECKED":"STATIC_ONLY",timing,result});
    if(timelyFailure){firstFailure={severity,kind:"TIMING_SHORTFALL",request_hash:result.request_hash};failedRequest=scenario;break;}
  }
  let recovery:RecoveryReport|null=null;
  if(firstFailure&&failedRequest&&input.recovery){
    const action=input.recovery;recovery={status:"NOT_PERMITTED",source_id:action.source_id,amount:action.amount,plan_hash:null,funding_cost_change_from_base_annual:null,funding_cost_change_from_base_annual_exact:null,result:null,timing:null,collateral:null};
    if(action.permitted){
      if(!evidenceComplete(action.evidence,asOf))recovery.status="AUTHORITY_INCOMPLETE";
      else {
        const c=structuredClone(failedRequest.configuration),source=c.sources.find(s=>s.id===action.source_id)!;
        source.amount=exact(addDecimal(decimal(source.amount),decimal(action.amount)));
        const candidate={...failedRequest,configuration:c,configuration_hash:await hashConfiguration({...failedRequest,configuration:c})};
        signal?.throwIfAborted();
        try{recovery.result=await verifyFundingSolve(candidate,await solve(candidate));}
        catch{if(signal?.aborted)throw new DOMException("Aborted","AbortError");recovery.status="SOLVE_UNAVAILABLE";}
        signal?.throwIfAborted();
        if(recovery.result){
          if(recovery.result.status==="infeasible")recovery.status="STATIC_INFEASIBLE";
          else if(!recovery.result.verified||recovery.result.status!=="optimal")recovery.status="SOLVE_UNAVAILABLE";
          else {
            recovery.plan_hash=await verifiedPlanHash(recovery.result);
            const difference=subtractDecimal(decimal(recovery.result.totals!.funding_cost_annual),decimal(base.totals!.funding_cost_annual));
            recovery.funding_cost_change_from_base_annual=decimalNumber(difference);recovery.funding_cost_change_from_base_annual_exact=decimalString(difference);
            if(base.api_schema_version==="2.0.0"&&recovery.result.api_schema_version==="2.0.0"){
              const lane=subtractDecimal(decimal(recovery.result.totals!.lane_cost_annual),decimal(base.totals!.lane_cost_annual)),total=addDecimal(difference,lane);
              recovery.lane_economics={lane_cost_change_annual:decimalNumber(lane),lane_cost_change_annual_exact:decimalString(lane),total_funding_cost_change_annual:decimalNumber(total),total_funding_cost_change_annual_exact:decimalString(total)};
            }
            try{recovery.timing=await timingFor(candidate,recovery.result,input);}catch{recovery.timing=null;}
            if(!recovery.timing||recovery.timing.status!=="COMPLETE")recovery.status="STATIC_ONLY";
            else if(!recovery.timing.timely_coverage)recovery.status="NOT_TIMELY";
            else if(action.collateral_required||input.collateral?.backed_sources.includes(action.source_id)){
              if(input.collateral?.backed_sources.includes(action.source_id))try{recovery.collateral=await assessCollateral(candidate,recovery.result,{...input.collateral,configuration_hash:candidate.configuration_hash,request_hash:recovery.result.request_hash});}catch{recovery.collateral=null;}
              recovery.status=recovery.collateral?.status==="SUPPORTED"?"TIMELY_RESTORED":"COLLATERAL_UNASSESSED";
            }else recovery.status="TIMELY_RESTORED";
          }
        }
      }
    }
  }
  signal?.throwIfAborted();
  return {...baseResult,status:firstFailure?timingUnknown?"TESTED_FAILURE_WITH_TIMING_UNKNOWN" as const:"TESTED_FAILURE" as const:timingUnknown?"NO_STATIC_FAILURE_TIMING_UNKNOWN" as const:"NO_FAILURE_IN_TESTED_GRID" as const,scenarios,first_failure:firstFailure,recovery,issue:null};
}
