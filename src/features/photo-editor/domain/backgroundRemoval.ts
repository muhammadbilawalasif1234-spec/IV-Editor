export type BackgroundOperation =
  | {type:'aiBackground'; mode:'transparent'}
  | {type:'aiBackground'; mode:'color'; color:string}
  | {type:'aiBackground'; mode:'image'; backgroundId:string};
export const BACKGROUND_COLORS = ['#FFFFFF','#000000','#E5E7EB','#2563EB','#16A34A','#F59E0B','#F9A8D4'] as const;
export function validateBackground(op: BackgroundOperation): void {
  switch (op.mode) {
    case 'transparent': return;
    case 'color': if (!/^#[0-9a-f]{6}$/i.test(op.color)) throw new Error('Invalid background color.'); return;
    case 'image': if (!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(op.backgroundId)) throw new Error('Invalid background image ID.'); return;
    default: throw new Error('Invalid background mode.');
  }
}
