import {StyleSheet} from 'react-native';
import type {useVideoStudioTheme} from './videoStudioTheme';

/** Shared compact panel styling; selection and primary action use the same semantic ink. */
export function videoToolStyles(c:ReturnType<typeof useVideoStudioTheme>){
 return StyleSheet.create({
  root:{gap:6,backgroundColor:c.surface,padding:6,borderRadius:10,borderWidth:1,borderColor:c.border},
  heading:{color:c.textPrimary,fontWeight:'700',fontSize:14},
  text:{color:c.textPrimary,fontWeight:'600',fontSize:12},
  hint:{color:c.textSecondary,fontSize:12},
  row:{flexDirection:'row',flexWrap:'wrap',gap:4,alignItems:'center'},
  chips:{gap:4,alignItems:'center'},
  button:{paddingHorizontal:8,paddingVertical:4,minHeight:48,minWidth:48,justifyContent:'center',alignItems:'center',borderRadius:8,backgroundColor:c.card,borderWidth:1,borderColor:c.border},
  active:{backgroundColor:c.primary,borderColor:c.primary},
  activeText:{color:c.onPrimary},disabled:{opacity:.45},
  error:{color:c.error,fontSize:12},warning:{color:c.warning,fontSize:12},
  section:{gap:4,padding:6,borderRadius:8,backgroundColor:c.card,borderWidth:1,borderColor:c.border},
  toggle:{flexDirection:'row',alignItems:'center',gap:6,minHeight:48},
  toggleLabel:{flex:1,color:c.textPrimary,fontSize:12,fontWeight:'600'},
 });
}
