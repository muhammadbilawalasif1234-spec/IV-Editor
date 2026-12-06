import React, {createContext, useContext, useState, type ReactNode} from 'react';
export type AppearanceMode = 'system' | 'dark' | 'light';
const AppearanceContext = createContext<{mode:AppearanceMode; setMode:(mode:AppearanceMode)=>void}>({mode:'dark',setMode:()=>{}});
export function AppearanceProvider({children}:{children:ReactNode}) {
  const [mode,setMode]=useState<AppearanceMode>('dark');
  return <AppearanceContext.Provider value={{mode,setMode}}>{children}</AppearanceContext.Provider>;
}
export const useAppearance=()=>useContext(AppearanceContext);
