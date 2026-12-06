import React from 'react';
import {ScrollView,Text,View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import {StudioCard,StudioButton,StudioChip,SectionTitle,useAppearance,useTheme} from '../../app-kit';
import type {RootStackParamList} from '../navigation/types';
export function StudioSettingsScreen({navigation}:NativeStackScreenProps<RootStackParamList,'Settings'>){
 const {colors}=useTheme();const {mode,setMode}=useAppearance();
 return <SafeAreaView edges={['bottom','left','right']} style={{flex:1,backgroundColor:colors.background}}><ScrollView contentContainerStyle={{padding:16,gap:16}}>
 <SectionTitle title="Make it yours" subtitle="Customize your editing workspace."/>
 <StudioCard><SectionTitle title="Appearance" subtitle="Applies to the React Native workspace for this session. The native AR camera remains dark."/><View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>{(['dark','light','system'] as const).map(m=><StudioChip key={m} title={m==='dark'?'Dark':m==='light'?'Light':'System'} selected={mode===m} onPress={()=>setMode(m)}/>)}</View></StudioCard>
 <StudioCard><SectionTitle title="Storage & privacy"/><Text style={{color:colors.textSecondary,lineHeight:22}}>Photo exports: Pictures/IVEditor
Video exports: Movies/IVEditor
Audio exports: Music/IVEditor
Local editing and AR use on-device processing. AI video generation is a separate development-only service that may send prompts and images to a provider.</Text></StudioCard>
 <StudioCard><SectionTitle title="Help & information" subtitle="IVEditor · Editing studio"/><StudioButton title="Getting started" onPress={()=>navigation.navigate('Guide')}/><Text style={{color:colors.textSecondary}}>Appearance resets to dark when the app process restarts. No account or payment settings are implemented in this phase.</Text></StudioCard>
 </ScrollView></SafeAreaView>;
}
