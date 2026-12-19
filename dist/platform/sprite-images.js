import {rgbaPNG} from './export.js';
import {newSprite,validateSprite} from '../core/sprites.js';

export async function inspectRasterBlob(blob){
 if(!(blob instanceof Blob)||blob.size<1||blob.size>16*1024*1024)throw Error('Choose a raster image no larger than 16 MiB');
 const bytes=new Uint8Array(await blob.slice(0,32).arrayBuffer());
 const png=bytes[0]===137&&bytes[1]===80&&bytes[2]===78&&bytes[3]===71;
 const jpeg=bytes[0]===255&&bytes[1]===216&&bytes[2]===255;
 const webp=String.fromCharCode(...bytes.slice(0,4))==='RIFF'&&String.fromCharCode(...bytes.slice(8,12))==='WEBP';
 if(!png&&!jpeg&&!webp)throw Error('Supported originals are PNG, JPEG and WebP');
 const mime=png?'image/png':jpeg?'image/jpeg':'image/webp';
 if(png&&bytes.length>=24){const view=new DataView(bytes.buffer);if(view.getUint32(16)>4096||view.getUint32(20)>4096)throw Error('Original image exceeds 4096 pixels per side');}
 const bitmap=await createImageBitmap(blob);
 if(bitmap.width>4096||bitmap.height>4096||bitmap.width*bitmap.height>16777216){bitmap.close();throw Error('Original image exceeds 4096 pixels per side');}
 try{
  const width=bitmap.width,height=bitmap.height;
  if(width>256||height>256)return {width,height,mime,document:null};
  const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;const ctx=canvas.getContext('2d',{willReadFrequently:true});ctx.drawImage(bitmap,0,0);
  const rgba=ctx.getImageData(0,0,width,height).data,pixels=[];
  for(let i=0;i<rgba.length;i+=4)pixels.push(((rgba[i]<<24)|(rgba[i+1]<<16)|(rgba[i+2]<<8)|rgba[i+3])>>>0);
  const d=newSprite('Imported artwork',width,height);d.frames[0].pixels=pixels;return {width,height,mime,document:validateSprite(d)};
 }finally{bitmap.close();}
}
export function rasterCanvas({width,height,pixels}){
 if(!Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1||width*height>524288||!Array.isArray(pixels)||pixels.length!==width*height)throw Error('Invalid raster export');
 const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;const ctx=canvas.getContext('2d'),data=ctx.createImageData(width,height);
 for(let i=0;i<pixels.length;i++){const v=pixels[i];data.data[i*4]=(v>>>24)&255;data.data[i*4+1]=(v>>>16)&255;data.data[i*4+2]=(v>>>8)&255;data.data[i*4+3]=v&255;}
 ctx.putImageData(data,0,0);return canvas;
}
export const rasterPNG=rgbaPNG;
