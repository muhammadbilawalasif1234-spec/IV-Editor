import mobileAds from 'react-native-google-mobile-ads';

let initialization: Promise<void> | null = null;

export function initializeAds(): Promise<void> {
  if (!initialization) {
    initialization = mobileAds()
      .initialize()
      .then(() => undefined)
      .catch(error => {
        initialization = null;
        throw error;
      });
  }

  return initialization;
}
