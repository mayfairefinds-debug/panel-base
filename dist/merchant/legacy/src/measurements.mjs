export const WEIGHT_UNITS={g:{label:'Grams (g)',factor:1},kg:{label:'Kilograms (kg)',factor:1000},oz:{label:'Ounces (oz)',factor:28.349523125},lb:{label:'Pounds (lb)',factor:453.59237},ct:{label:'Carats (ct)',factor:0.2},ozt:{label:'Troy ounces (ozt)',factor:31.1034768}};
export function weightToGrams(value,unit='g',{allowZero=false}={}){
 const text=String(value??'').trim();if(!text)return '';
 if(!Object.hasOwn(WEIGHT_UNITS,unit)||! /^(?:\d+(?:\.\d*)?|\.\d+)$/.test(text))throw Error('Enter a positive weight as a number.');
 const grams=Number(text)*WEIGHT_UNITS[unit].factor;
 if(allowZero&&grams===0)return '0';
 if(!Number.isFinite(grams)||grams<0.001||grams>1000000)throw Error('Weight must be between 0.001 and 1,000,000 grams after conversion.');
 return String(Math.round((grams+Number.EPSILON)*1000)/1000);
}
export function gramsToWeight(value,unit='g'){
 if(value===''||value==null)return '';
 if(!Object.hasOwn(WEIGHT_UNITS,unit)||!Number.isFinite(Number(value)))return String(value);
 return String(Number((Number(value)/WEIGHT_UNITS[unit].factor).toFixed(6)));
}
