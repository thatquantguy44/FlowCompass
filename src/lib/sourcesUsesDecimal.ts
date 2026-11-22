/** Exact decimal arithmetic on the JSON numbers actually received by the browser.
 * The input has already been parsed as IEEE-754; this does not recover digits the
 * sender lost before parsing. It prevents additional loss during reconciliation.
 */
export interface Decimal { coefficient: bigint; exponent: number }
function normalize(value: Decimal): Decimal {
  let {coefficient, exponent}=value;
  if (coefficient===0n) return {coefficient:0n,exponent:0};
  while (coefficient%10n===0n) {coefficient/=10n;exponent++;}
  return {coefficient,exponent};
}
export function decimal(value:number):Decimal {
  if(!Number.isFinite(value))throw new Error("Non-finite decimal.");
  const match=/^(-?)(\d+)(?:\.(\d+))?(?:e([+-]?\d+))?$/i.exec(String(value));
  if(!match)throw new Error("Invalid decimal.");
  const [,sign,whole,fraction="",exponent="0"]=match;
  return normalize({coefficient:BigInt(`${sign}${whole}${fraction}`),exponent:Number(exponent)-fraction.length});
}
export function addDecimal(a:Decimal,b:Decimal):Decimal {
  const exponent=Math.min(a.exponent,b.exponent);
  return normalize({coefficient:a.coefficient*10n**BigInt(a.exponent-exponent)+b.coefficient*10n**BigInt(b.exponent-exponent),exponent});
}
export function subtractDecimal(a:Decimal,b:Decimal):Decimal {return addDecimal(a,{...b,coefficient:-b.coefficient});}
export function multiplyDecimal(a:Decimal,b:Decimal):Decimal {return normalize({coefficient:a.coefficient*b.coefficient,exponent:a.exponent+b.exponent});}
export function compareDecimal(a:Decimal,b:Decimal):number {const n=subtractDecimal(a,b).coefficient;return n<0n?-1:n>0n?1:0;}
export function decimalString(value:Decimal):string {
  const negative=value.coefficient<0n, digits=(negative?-value.coefficient:value.coefficient).toString(), point=digits.length+value.exponent;
  const text=point<=0?`0.${"0".repeat(-point)}${digits}`:point>=digits.length?digits+"0".repeat(point-digits.length):`${digits.slice(0,point)}.${digits.slice(point)}`;
  return `${negative?"-":""}${text}`;
}
export function decimalNumber(value:Decimal):number {return Number(`${value.coefficient}e${value.exponent}`);}
