import type {Size} from './photoOperations';
export const OBJECT_MAX_SIDE=1024;
export const OBJECT_MIN_SIDE=64;
export const GRID_SIDE=96;
export type Point={x:number;y:number};
export type ObjectRemovalOperation={type:'aiObjectRemoval'; width:number;height:number; cols:number;rows:number; mask:string};
export function supportsObjectRemoval(s:Size):boolean {
  return [s.width,s.height].every(n=>Number.isSafeInteger(n)&&n>=OBJECT_MIN_SIDE&&n<=OBJECT_MAX_SIDE);
}
export function maskGrid(s:Size):Size {
  const scale=GRID_SIDE/Math.max(s.width,s.height);
  return {width:Math.max(1,Math.round(s.width*scale)),height:Math.max(1,Math.round(s.height*scale))};
}
export function blankMask(s:Size):Uint8Array {const g=maskGrid(s);return new Uint8Array(g.width*g.height);}
// Points use grid coordinates. A continuous capsule between touch samples prevents gaps.
export function paintSegment(mask:Uint8Array,g:Size,a:Point,b:Point,radius:number,erase:boolean):Uint8Array {
  if (![a.x,a.y,b.x,b.y,radius].every(Number.isFinite)||radius<=0) return mask;
  const next=mask.slice();const dx=b.x-a.x,dy=b.y-a.y;const denom=dx*dx+dy*dy;
  const minX=Math.max(0,Math.floor(Math.min(a.x,b.x)-radius)),maxX=Math.min(g.width-1,Math.ceil(Math.max(a.x,b.x)+radius));
  const minY=Math.max(0,Math.floor(Math.min(a.y,b.y)-radius)),maxY=Math.min(g.height-1,Math.ceil(Math.max(a.y,b.y)+radius));
  for(let y=minY;y<=maxY;y++) for(let x=minX;x<=maxX;x++) {
    const t=denom?Math.max(0,Math.min(1,((x+.5-a.x)*dx+(y+.5-a.y)*dy)/denom)):0;
    if((x+.5-a.x-t*dx)**2+(y+.5-a.y-t*dy)**2<=radius**2)next[y*g.width+x]=erase?0:1;
  }
  return next;
}
export function maskRuns(mask:Uint8Array,g:Size):{x:number;y:number;length:number}[] {
  const runs=[];for(let y=0;y<g.height;y++){let x=0;while(x<g.width){if(!mask[y*g.width+x]){x++;continue;}const start=x;while(x<g.width&&mask[y*g.width+x])x++;runs.push({x:start,y,length:x-start});}}return runs;
}
export function validateObjectRemoval(op:ObjectRemovalOperation,s:Size):void {
  if(!supportsObjectRemoval(s)||op.width!==s.width||op.height!==s.height)throw new Error('AI object removal requires the current image to be 64–1024 pixels per side.');
  const g=maskGrid(s);
  if(op.cols!==g.width||op.rows!==g.height||typeof op.mask!=='string'||op.mask.length!==g.width*g.height||!/^[01]+$/.test(op.mask))throw new Error('Invalid object selection.');
  const selected=op.mask.split('1').length-1;
  if(selected===0||selected>op.mask.length*.85)throw new Error('Select an object, leaving at least 15% of the image as context.');
}
export function objectRemovalOperation(s:Size,mask:Uint8Array):ObjectRemovalOperation {
  const g=maskGrid(s);const op:ObjectRemovalOperation={type:'aiObjectRemoval',width:s.width,height:s.height,cols:g.width,rows:g.height,mask:Array.from(mask).join('')};validateObjectRemoval(op,s);return op;
}
