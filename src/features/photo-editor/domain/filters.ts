/** Preset identifiers are part of the serialized native editing contract. */
export const FILTERS = [
  {id:'original', label:'Original'}, {id:'grayscale', label:'Grayscale'},
  {id:'sepia', label:'Sepia'}, {id:'vintage', label:'Vintage'},
  {id:'cinematic', label:'Cinematic'}, {id:'vivid', label:'Vivid'},
  {id:'warm', label:'Warm'}, {id:'cool', label:'Cool'},
  {id:'fade', label:'Fade'}, {id:'retro', label:'Retro'},
  {id:'noir', label:'Noir'}, {id:'matte', label:'Matte'},
  {id:'rose', label:'Rose'}, {id:'golden', label:'Golden'},
] as const;
export type FilterId = typeof FILTERS[number]['id'];
export type FilterOperation = {type:'filter'; preset:FilterId; intensity:number};
export function validateFilter(op: FilterOperation): void {
  if (!op || op.type !== 'filter' || !FILTERS.some(p=>p.id===op.preset)) throw new Error('Unsupported photo filter.');
  if (!Number.isSafeInteger(op.intensity) || op.intensity<0 || op.intensity>100) throw new Error('Filter intensity must be 0–100.');
}
export function isIdentityFilter(op: FilterOperation): boolean {
  validateFilter(op);
  return op.preset==='original'||op.intensity===0;
}
