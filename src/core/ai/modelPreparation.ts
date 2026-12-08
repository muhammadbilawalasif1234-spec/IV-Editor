import type {PhotoOperation} from '../../features/photo-editor/domain/photoOperations';

export const MODEL_INFO = {
  'super-resolution': {label: 'AI enhancement', bytes: 240078},
  'background-removal': {label: 'Background removal', bytes: 4574861},
  'object-removal': {label: 'Magic Eraser', bytes: 28079181},
  face: {label: 'Face detection', bytes: 0},
  object: {label: 'Object detection', bytes: 0},
} as const;
export type ModelId = keyof typeof MODEL_INFO;
export type DownloadModelId = Exclude<ModelId, 'face' | 'object'>;
export const isDownloadModel = (id: ModelId): id is DownloadModelId => id !== 'face' && id !== 'object';
export type ModelStatus = {id: string; name: string; sizeBytes: number; downloaded: boolean; downloading: boolean; downloadedBytes?: number; cancelling?: boolean};
export type Preparation = {phase:'preparing'|'ready'|'error'|'cancelled'; bytes:number; cancelling?:boolean; message?:string};

export function modelsForPhoto(operations: readonly PhotoOperation[]): DownloadModelId[] {
  const ids = new Set<DownloadModelId>();
  for (const op of operations) {
    if (op.type === 'aiUpscale') ids.add('super-resolution');
    if (op.type === 'aiBackground') ids.add('background-removal');
    if (op.type === 'aiObjectRemoval') ids.add('object-removal');
  }
  return Array.from(ids);
}
export function modelForVideo(mode: string): ModelId | undefined {
  return mode === 'ai' ? 'super-resolution' : mode === 'face' ? 'face' : mode === 'object' ? 'object' : undefined;
}
/** Join concurrent requests, but never cache a success indefinitely: models may be deleted. */
export function createPreparationCoordinator(start: (id:ModelId)=>Promise<void>) {
  const jobs = new Map<ModelId, Promise<void>>();
  return (id:ModelId):Promise<void> => {
    const current = jobs.get(id);
    if (current) return current;
    const pending = Promise.resolve().then(()=>start(id)).finally(()=>{if(jobs.get(id)===pending)jobs.delete(id);});
    jobs.set(id,pending);
    return pending;
  };
}
export function modelProgress(bytes:number,total:number):number {
  return total>0 && Number.isFinite(bytes) ? Math.max(0,Math.min(100,Math.floor(bytes/total*100))) : 0;
}
export function isCancelled(error:unknown):boolean {
  return (error as {code?:string}|null)?.code === 'MODEL_CANCELLED';
}
export function verifyDownloadResult(raw:string,id:DownloadModelId):void {
  const statuses:ModelStatus[]=JSON.parse(raw);
  if (!Array.isArray(statuses)||!statuses.some(item=>item.id===id&&item.downloaded===true)) throw new Error('AI model could not be verified. Please retry.');
}
