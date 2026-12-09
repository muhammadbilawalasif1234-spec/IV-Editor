import React from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import {AppearanceProvider} from './src/app-kit/theme/AppearanceProvider';
import {LaunchExperience} from './src/app/launch/LaunchExperience';
import { RootNavigator } from './src/app/navigation/RootNavigator';

export default function App() {
  return (
    <SafeAreaProvider>
      <AppearanceProvider><LaunchExperience><RootNavigator /></LaunchExperience></AppearanceProvider>
    </SafeAreaProvider>
  );
}
