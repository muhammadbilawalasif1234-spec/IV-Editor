import type {ModelId} from '../../core/ai/modelPreparation';
export type PhotoAiTool = 'enhance' | 'background' | 'replace' | 'eraser';
export type VideoAiTool = 'ai' | 'face' | 'object';
export type StudioGlyphName = 'home'|'photo'|'video'|'camera'|'sparkles'|'settings'|'enhance'|'background'|'replace'|'eraser'|'face'|'object'|'arrow'|'guide'|'chevron';
type Base = {id:string; title:string; detail:string; icon:StudioGlyphName; model:ModelId};
export type AiShortcut = Base & ({kind:'photo';tool:PhotoAiTool}|{kind:'video';tool:VideoAiTool});
export const AI_SHORTCUTS: readonly AiShortcut[] = [
  {id:'photo-enhance',title:'AI enhance',detail:'Upscale a photo 3×',icon:'enhance',kind:'photo',tool:'enhance',model:'super-resolution'},
  {id:'remove-background',title:'Remove background',detail:'Create a transparent cutout',icon:'background',kind:'photo',tool:'background',model:'background-removal'},
  {id:'replace-background',title:'Replace background',detail:'Choose a color or another photo',icon:'replace',kind:'photo',tool:'replace',model:'background-removal'},
  {id:'magic-eraser',title:'Magic Eraser',detail:'Brush away unwanted objects',icon:'eraser',kind:'photo',tool:'eraser',model:'object-removal'},
  {id:'video-enhance',title:'AI video enhance',detail:'Upscale a selected video range',icon:'enhance',kind:'video',tool:'ai',model:'super-resolution'},
  {id:'face-blur',title:'AI face blur',detail:'Automatically blur detected faces',icon:'face',kind:'video',tool:'face',model:'face'},
  {id:'object-blur',title:'AI object blur',detail:'Blur detected objects in a clip',icon:'object',kind:'video',tool:'object',model:'object'},
];
export const QUICK_IDS = ['photo-enhance','remove-background','magic-eraser','face-blur','object-blur'] as const;
export function photoShortcut(tool:PhotoAiTool|undefined) {
  return AI_SHORTCUTS.find(item=>item.kind==='photo'&&item.tool===tool);
}
export function videoShortcut(tool:VideoAiTool|undefined) {
  return AI_SHORTCUTS.find(item=>item.kind==='video'&&item.tool===tool);
}
export function photoAiSection(tool:PhotoAiTool|undefined):'enhance'|'background'|'eraser' {
  return tool==='eraser'?'eraser':tool==='background'||tool==='replace'?'background':'enhance';
}
/** A single external activity at a time; release in finally even on cancellation. */
export function createLaunchGate() {
  let active=false;
  return {enter(){if(active)return false;active=true;return true;},leave(){active=false;}};
}
