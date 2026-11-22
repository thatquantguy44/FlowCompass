import type { SourcesUsesConfiguration } from "@/data/sourcesUses";
import { addDecimal, compareDecimal, decimal, decimalNumber, multiplyDecimal, type Decimal } from "./sourcesUsesDecimal";

export interface WorkspaceStress {sourceId:string;capacityPercent:number;haircutShift:number;costShiftBps:number;demandPercent:number}
function exact(value:Decimal,max:number):number {
  const result=decimalNumber(value);
  if(!Number.isFinite(result)||result<0||result>max||compareDecimal(decimal(result),value)!==0)throw new Error("Scenario inputs exceed supported exact numeric bounds.");
  return result;
}
function scale(value:number,percent:number) {const product=multiplyDecimal(decimal(value),decimal(percent));return exact({...product,exponent:product.exponent-2},1e12);}
function sum(value:number,shift:number,max:number) {return exact(addDecimal(decimal(value),decimal(shift)),max);}
/** Construct a separate what-if; never mutate or save the selected book. */
export function applyWorkspaceStress(configuration:SourcesUsesConfiguration,stress:WorkspaceStress):SourcesUsesConfiguration {
  if(!configuration.sources.some(row=>row.id===stress.sourceId))throw new Error("Select an existing funding source.");
  if(![stress.capacityPercent,stress.haircutShift,stress.costShiftBps,stress.demandPercent].every(value=>Number.isFinite(value)))throw new Error("Enter finite scenario values.");
  if(stress.capacityPercent<0||stress.capacityPercent>200||stress.demandPercent<0||stress.demandPercent>200)throw new Error("Capacity and demand percentages must be between 0 and 200.");
  return {...configuration,
    sources:configuration.sources.map(row=>row.id===stress.sourceId?{...row,amount:scale(row.amount,stress.capacityPercent),haircutPct:sum(row.haircutPct,stress.haircutShift,100),costBps:sum(row.costBps,stress.costShiftBps,1e7)}:row),
    uses:configuration.uses.map(row=>({...row,amount:scale(row.amount,stress.demandPercent)})),
  };
}
