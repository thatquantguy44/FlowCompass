import example from "../../contracts/funding_adapter/fixtures/funding-ledger-valid.json";
import type { FundingLedgerPacket } from "./sourcesUsesFundingAdapter";

export const FUNDING_EXAMPLES = [
  {id:"valid",title:"Complete fictional export"},
  {id:"units",title:"Reject ambiguous amount units"},
  {id:"expired",title:"Reject expired evidence"},
  {id:"eligibility",title:"Reject missing eligibility"},
  {id:"reconciliation",title:"Reject reconciliation mismatch"},
  {id:"tamper",title:"Reject changed population digest"},
] as const;
export type FundingExampleId = typeof FUNDING_EXAMPLES[number]["id"];
/** All examples remain fictional. Negative cases never repair their control claims. */
export function fundingExample(id:FundingExampleId): FundingLedgerPacket {
  const packet=structuredClone(example) as FundingLedgerPacket;
  if(id==="units")packet.amount_unit="USD_mm";
  if(id==="expired")packet.expires_at=packet.as_of;
  if(id==="eligibility")packet.eligibility.pop();
  if(id==="reconciliation")packet.reconciliation.total_capacity_native+=1;
  if(id==="tamper")packet.sources[0].cost_bps+=1;
  return packet;
}
