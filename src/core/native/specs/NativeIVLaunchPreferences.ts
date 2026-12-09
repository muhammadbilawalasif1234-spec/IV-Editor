import type {TurboModule} from 'react-native';
import {TurboModuleRegistry} from 'react-native';

export interface Spec extends TurboModule {
  isOnboardingComplete(): Promise<boolean>;
  completeOnboarding(): Promise<boolean>;
}
export default TurboModuleRegistry.get<Spec>('NativeIVLaunchPreferences');
