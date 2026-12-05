import type { TurboModule } from 'react-native';
import { TurboModuleRegistry } from 'react-native';

export interface Spec extends TurboModule {
  openSession(uri: string): Promise<string>;
  renderPreview(sessionId: string, operationsJson: string): Promise<string>;
  exportImage(sessionId: string, operationsJson: string, format: string, quality: number): Promise<string>;
  closeSession(sessionId: string): Promise<void>;
}

export default TurboModuleRegistry.get<Spec>('NativeIVImageProcessor');
