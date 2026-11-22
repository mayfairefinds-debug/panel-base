import { readSalesPlan } from './sales_plan.mjs';
export function auctionChannels(item) {
  const channels = readSalesPlan(item).destinations.includes('whatnot') ? ['whatnot'] : [];
  if (Array.isArray(item.inspection_results?.auction_channels) && item.inspection_results.auction_channels.includes('ebay')) channels.push('ebay');
  return channels;
}
// Planning estimates in USD minor units; shipping/tax processing and overhead are allowances.
export function auctionRules(raw = {}) {
  raw = raw && typeof raw === 'object' ? raw : {};
  const number=(key,fallback,min,max)=>Number.isFinite(Number(raw[key]))?Math.max(min,Math.min(max,Number(raw[key]))):fallback;
  const tiers = [...new Set((Array.isArray(raw.tiers) ? raw.tiers : [500,1000,1500,2000,2500,3500,5000,7500,10000,15000,20000,30000,50000]).filter(n=>Number.isSafeInteger(n)&&n>0&&n<=100000000))].sort((a,b)=>a-b).slice(0,40);
  const ranges = (Array.isArray(raw.ranges) ? raw.ranges : [{maxPriceMinor:2500,startMinor:500},{maxPriceMinor:5000,startMinor:1500},{maxPriceMinor:10000,startMinor:2500}]).filter(r=>r&&Number.isSafeInteger(r.maxPriceMinor)&&r.maxPriceMinor>0&&r.maxPriceMinor<=100000000&&Number.isSafeInteger(r.startMinor)&&r.startMinor>0&&r.startMinor<=r.maxPriceMinor).sort((a,b)=>a.maxPriceMinor-b.maxPriceMinor).filter((r,i,all)=>!i||r.maxPriceMinor!==all[i-1].maxPriceMinor).slice(0,20).map(r=>({maxPriceMinor:r.maxPriceMinor,startMinor:r.startMinor}));
  return { mode:raw.mode==='ranges'?'ranges':'percentage', tiers, ranges, startPercent:number('startPercent',30,5,100), commissionPercent:number('commissionPercent',8,0,30), processingPercent:number('processingPercent',2.9,0,10), fixedFeeMinor:Math.round(number('fixedFeeMinor',30,0,1000)), buyerExtrasMinor:Math.round(number('buyerExtrasMinor',700,0,100000)), packingMinor:Math.round(number('packingMinor',50,0,100000)), minimumProfitMinor:Math.round(number('minimumProfitMinor',200,1,1000000)), marginPercent:number('marginPercent',20,0,50) };
}
export function auctionEstimate(price, cost, raw) {
  const rules=auctionRules(raw);
  if(!Number.isSafeInteger(price)||price<=0||!Number.isSafeInteger(cost)||cost<0) return {start:null,reason:'Add an approved Buy It Now price and purchase cost.'};
  const rate=(rules.commissionPercent+rules.processingPercent)/100;
  const expenses=cost+rules.packingMinor+rules.fixedFeeMinor+rules.buyerExtrasMinor*rules.processingPercent/100;
  const floor=Math.max((expenses+rules.minimumProfitMinor)/(1-rate),expenses/(1-rate-rules.marginPercent/100));
  const band=rules.mode==='ranges'?rules.ranges.find(r=>price<=r.maxPriceMinor):null;
  const desired=Math.max(band?.startMinor ?? price*rules.startPercent/100,floor);
  const start=rules.tiers.find(n=>n>=desired);
  if(!start)return {start:null,floor:Math.ceil(floor),reason:'Add a higher auction tier to cover this item’s price and earnings targets.'};
  const profit=Math.floor(start*(1-rate)-expenses);
  if(start>price)return {start:null,floor:Math.ceil(floor),reason:'Buy It Now price is too low for the selected fee and earnings targets.'};
  return {start,profit,margin:profit/start*100,floor:Math.ceil(floor),rules};
}
export function estimatedProfit(start,cost,raw) {
  if(!Number.isSafeInteger(start)||!Number.isSafeInteger(cost))return null;
  const r=auctionRules(raw);
  return Math.floor(start*(1-(r.commissionPercent+r.processingPercent)/100)-cost-r.packingMinor-r.fixedFeeMinor-r.buyerExtrasMinor*r.processingPercent/100);
}
