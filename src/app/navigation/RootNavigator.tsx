import React from 'react';
import { NavigationContainer, DarkTheme, DefaultTheme } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useTheme } from '../../app-kit';
import { HomeScreen } from '../screens/HomeScreen';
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
      <Stack.Navigator>
        <Stack.Screen name="Home" component={HomeScreen} options={{ title: 'I&V Editor' }} />
        <Stack.Screen name="AiVideoGeneration" component={AiVideoGenerationScreen} options={{ title: 'AI Video Generation' }} />
        <Stack.Screen name="PhotoEditor" component={PhotoEditorScreen} options={{ title: 'Photo preview' }} />
        <Stack.Screen name="VideoEditor" component={VideoEditorScreen} options={{ title: 'Video preview' }} />
      </Stack.Navigator>
    </NavigationContainer>
  );
}
