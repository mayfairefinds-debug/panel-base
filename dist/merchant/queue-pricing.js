import {money} from './legacy/domain.mjs';
/** Gross gain over the known purchase cost, before fees. Zero cost has no finite ratio. */
export function queueGain(price,cost){
 if(!Number.isSafeInteger(cost)||cost<=0||typeof price!=='string'||!price.trim())return null;
 try{const minor=money(price,'Selling price');return (minor-cost)/cost*100;}catch{return null;}
}
