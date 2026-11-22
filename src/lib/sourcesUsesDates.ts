/** Offset-aware microsecond comparisons without JavaScript millisecond truncation. */
export function timestampMicros(value:string):bigint {
  const match=/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.(\d{1,6}))?(Z|[+-]\d{2}:\d{2})$/.exec(value);
  if(!match)throw new Error("Invalid offset timestamp.");
  const [,year,month,day,hour,minute,second,fraction="",offset]=match;
  const date=new Date(Date.UTC(2000,Number(month)-1,Number(day),Number(hour),Number(minute),Number(second)));
  date.setUTCFullYear(Number(year));
  if(Number(year)<1 || date.getUTCFullYear()!==Number(year)||date.getUTCMonth()+1!==Number(month)||date.getUTCDate()!==Number(day)||date.getUTCHours()!==Number(hour)||date.getUTCMinutes()!==Number(minute)||date.getUTCSeconds()!==Number(second))throw new Error("Invalid calendar timestamp.");
  const offsetHours=offset==="Z"?0:Number(offset.slice(1,3)),offsetMinutes=offset==="Z"?0:Number(offset.slice(4,6));
  if(offsetHours>23||offsetMinutes>59)throw new Error("Invalid timestamp offset.");
  const sign=offset.startsWith("-")?-1:1;
  return BigInt(date.getTime()-sign*(offsetHours*60+offsetMinutes)*60000)*1000n+BigInt(fraction.padEnd(6,"0")||"0");
}
export function validDay(value:string):boolean {
  if(!/^\d{4}-\d{2}-\d{2}$/.test(value))return false;
  try{timestampMicros(`${value}T00:00:00Z`);return true;}catch{return false;}
}

export function calendarDayNumber(day:string):number {
  if(!validDay(day))throw new Error("Invalid calendar date.");
  return Number(timestampMicros(`${day}T00:00:00Z`)/86400000000n);
}
export function addCalendarDays(day:string,days:number):string {
  const result=new Date((calendarDayNumber(day)+days)*86400000).toISOString().slice(0,10);
  if(!validDay(result))throw new Error("Scenario date is outside the supported range.");
  return result;
}
