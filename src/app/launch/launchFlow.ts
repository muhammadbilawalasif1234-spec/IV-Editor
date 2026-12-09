export type LaunchStage = 'loading' | 'onboarding' | 'premium' | 'home';
export interface LaunchStorage {
  isOnboardingComplete(): Promise<boolean>;
  completeOnboarding(): Promise<boolean>;
}
export const LAST_PAGE = 2;
export function nextPage(page: number): {stage: LaunchStage; page: number} {
  return page >= LAST_PAGE ? {stage:'premium',page:LAST_PAGE} : {stage:'onboarding',page:Math.max(0,page+1)};
}
/** Storage cannot leave the application stuck indefinitely at launch. */
export function withDeadline<T>(task: Promise<T>, timeoutMs=2500): Promise<T> {
  return new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>reject(new Error('Local setup timed out')),timeoutMs);
    task.then(value=>{clearTimeout(timer);resolve(value);},error=>{clearTimeout(timer);reject(error);});
  });
}
export async function initialStage(storage: LaunchStorage|null): Promise<'onboarding'|'home'> {
  try {return storage && await withDeadline(storage.isOnboardingComplete()) === true ? 'home' : 'onboarding';}
  catch {return 'onboarding';}
}
export async function saveCompletion(storage: LaunchStorage|null): Promise<boolean> {
  try {return !!storage && await withDeadline(storage.completeOnboarding()) === true;}
  catch {return false;}
}

/** Let the branded React screen remain visible after its first layout, not just while storage is read. */
export const SPLASH_MIN_MS = 1350;
export function startLaunch(storage: LaunchStorage|null, onReady: (stage:'onboarding'|'home')=>void, minimumMs=SPLASH_MIN_MS): ()=>void {
  let cancelled=false,elapsed=false,ready: 'onboarding'|'home'|undefined;
  const advance=()=>{if(!cancelled && elapsed && ready){const stage=ready;cancelled=true;onReady(stage);}};
  const timer=setTimeout(()=>{elapsed=true;advance();},Math.max(0,minimumMs));
  void initialStage(storage).then(stage=>{ready=stage;advance();});
  return ()=>{cancelled=true;clearTimeout(timer);};
}

/** Reveal the dismiss control once the welcome has been visible briefly. */
export const PREMIUM_CLOSE_DELAY_MS = 3000;
export function revealPremiumClose(onReady:()=>void,delayMs=PREMIUM_CLOSE_DELAY_MS):()=>void {
  let active=true;
  const timer=setTimeout(()=>{if(active){active=false;onReady();}},Math.max(0,delayMs));
  return ()=>{active=false;clearTimeout(timer);};
}
