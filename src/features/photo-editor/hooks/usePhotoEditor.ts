import {useEffect, useRef, useState} from 'react';
import {append, initialHistory, redo, reset, undo, type History, type PhotoOperation} from '../domain/photoOperations';
import {useModelPreparation} from '../../../core/ai/useModelPreparation';
import {modelsForPhoto} from '../../../core/ai/modelPreparation';
import * as engine from '../services/ImageProcessor';
import type {ImageFormat, ImageResult, ImageSession} from '../services/ImageProcessor';

export const errorMessage = (e: unknown) => e instanceof Error ? e.message : String(e);

export function usePhotoEditor(uri: string) {
  const modelPreparation=useModelPreparation();
  const retryRef=useRef<(()=>void)|null>(null);
  const [canRetry,setCanRetry]=useState(false);
  const [session, setSession] = useState<ImageSession | null>(null);
  const [preview, setPreview] = useState<ImageResult | null>(null);
  const [history, setHistory] = useState<History>(initialHistory);
  const [busy, setBusy] = useState(true);
  const [saving,setSaving]=useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reopen,setReopen]=useState(0);
  const [saved, setSaved] = useState<ImageResult | null>(null);
  const active = useRef<{id: string | null; live: boolean; busy: boolean; session: ImageSession | null; history: History} | null>(null);
  useEffect(() => {
    const context = {id: null as string | null, live: true, busy: true, session: null as ImageSession | null, history: initialHistory()};
    active.current = context;
    retryRef.current=null;setCanRetry(false);
    setSession(null); setPreview(null); setHistory(context.history); setBusy(true); setSaving(false); setError(null); setSaved(null);
    engine.openSession(uri).then(result => {
      if (!context.live) { void engine.closeSession(result.sessionId).catch(console.warn); return; }
      context.id = result.sessionId; context.session = result;
      setSession(result); setPreview(result);
    }).catch(e => { if (context.live) {setError(errorMessage(e));retryRef.current=()=>setReopen(n=>n+1);setCanRetry(true);} }).finally(() => {
      context.busy = false; if (context.live) setBusy(false);
    });
    return () => { context.live = false; if (context.id) void engine.closeSession(context.id).catch(console.warn); };
  }, [uri,reopen]);

  async function change(makeNext: (h: History, s: ImageSession) => History | Promise<History>) {
    const ctx = active.current;
    if (!ctx?.live || !ctx.id || !ctx.session || ctx.busy) return;
    ctx.busy = true; setBusy(true); setError(null); setSaved(null);
    retryRef.current=null;setCanRetry(false);
    let preparedHistory:History|undefined;
    try {
      const next = await makeNext(ctx.history, ctx.session);
      if (!ctx.live) return;
      if (next === ctx.history) return;
      preparedHistory=next;
      for (const id of modelsForPhoto(next.present)) { await modelPreparation.prepare(id); if(!ctx.live)return; }
      const result = await engine.renderPreview(ctx.id, next.present);
      if (ctx.live) { ctx.history = next; setHistory(next); setPreview(result); }
    } catch (e) { if (ctx.live) {
      setError(errorMessage(e));
      const next=preparedHistory;
      if(next){retryRef.current=()=>{void change(()=>next);};setCanRetry(true);}
    } }
    finally { ctx.busy = false; if (ctx.live) setBusy(false); }
  }
  async function save(format: ImageFormat, quality: number) {
    const ctx = active.current;
    if (!ctx?.live || !ctx.id || ctx.busy) return;
    ctx.busy = true; setBusy(true); setSaving(true); setError(null); setSaved(null);
    retryRef.current=null;setCanRetry(false);
    try {
      for (const id of modelsForPhoto(ctx.history.present)) { await modelPreparation.prepare(id); if(!ctx.live)return; }
      const result = await engine.exportImage(ctx.id, ctx.history.present, format, quality);
      if (ctx.live) setSaved(result);
    } catch (e) { if (ctx.live) {setError(errorMessage(e));retryRef.current=()=>{void save(format,quality);};setCanRetry(true);} }
    finally { ctx.busy = false; if (ctx.live) {setBusy(false);setSaving(false);} }
  }
  return {
    session, preview, history, busy, saving, error, saved, setError, clearSaved:()=>setSaved(null), modelPreparation, canRetry, retry:()=>retryRef.current?.(),
    apply: (op: PhotoOperation) => change((h, s) => append(h, op, s)),
    applyBackgroundImage: (uri:string) => change(async (h,s) => {
      if(h.present.length>=40) throw new Error('Maximum 40 operations per session.');
      const id=await engine.stageBackground(s.sessionId,uri);
      return append(h,{type:'aiBackground',mode:'image',backgroundId:id},s);
    }),
    undo: () => change(undo), redo: () => change(redo), reset: () => change(reset), save,
  };
}
