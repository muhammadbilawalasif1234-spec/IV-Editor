import React from 'react';
import {StatusBar} from 'react-native';
import {StudioSettingsScreen} from '../screens/StudioSettingsScreen';
import {StudioGuideScreen} from '../screens/StudioGuideScreen';
import { NavigationContainer, DarkTheme, DefaultTheme } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useTheme } from '../../app-kit';
import { HomeScreen, AiToolsScreen } from '../screens/HomeScreen';
import { PhotoEditorScreen } from '../../features/photo-editor/PhotoEditorScreen';
import { VideoEditorScreen } from '../../features/video-editor/VideoEditorScreen';
import type { RootStackParamList } from './types';

import { AiVideoGenerationScreen } from '../../features/ai-video/AiVideoGenerationScreen';

const Stack = createNativeStackNavigator<RootStackParamList>();

export function RootNavigator() {
  const { colors, isDark } = useTheme();
  const base = isDark ? DarkTheme : DefaultTheme;
  return (
    <NavigationContainer theme={{ ...base, colors: {
      ...base.colors, primary: colors.primary, background: colors.background,
      card: colors.card, text: colors.textPrimary, border: colors.border,
    } }}>
      <StatusBar barStyle={isDark?'light-content':'dark-content'} />
      <Stack.Navigator screenOptions={{headerStyle:{backgroundColor:colors.background},headerTintColor:colors.textPrimary,headerShadowVisible:false,headerTitleStyle:{fontWeight:'700'}}}>
        <Stack.Screen name="Home" component={HomeScreen} options={{headerShown:false}} />
        <Stack.Screen name="AiTools" component={AiToolsScreen} options={{headerShown:false}} />
        <Stack.Screen name="Settings" component={StudioSettingsScreen} options={{title:'Settings'}}/>
        <Stack.Screen name="Guide" component={StudioGuideScreen} options={{title:'Studio guide'}}/>
        {__DEV__ && <Stack.Screen name="AiVideoGeneration" component={AiVideoGenerationScreen} options={{ title: 'AI Video Generation' }} />}
        <Stack.Screen name="PhotoEditor" component={PhotoEditorScreen} options={{ title: 'Photo studio' }} />
        <Stack.Screen name="VideoEditor" component={VideoEditorScreen} options={{ title: 'Video studio' }} />
      </Stack.Navigator>
    </NavigationContainer>
  );
}
