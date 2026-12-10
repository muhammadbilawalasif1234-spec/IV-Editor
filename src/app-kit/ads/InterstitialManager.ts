import {InterstitialAd, AdEventType, TestIds} from 'react-native-google-mobile-ads';
import {initializeAds} from './AdsInitialization';

class InterstitialManager {
  private interstitial: InterstitialAd | null = null;
  private isLoaded = false;
  private isLoading = false;
  private isShowing = false;
  private shownCount = 0;
  private readonly maxShows = 2;

  public loadAd(): void {
    if (this.isLoaded || this.isLoading || this.shownCount >= this.maxShows) return;

    this.isLoading = true;
    initializeAds()
      .then(() => {
        const ad = InterstitialAd.createForAdRequest(TestIds.INTERSTITIAL, {
          requestNonPersonalizedAdsOnly: true,
        });
        this.interstitial = ad;

        const unsubscribeLoaded = ad.addAdEventListener(AdEventType.LOADED, () => {
          unsubscribeLoaded();
          unsubscribeError();
          this.isLoaded = true;
          this.isLoading = false;
        });
        const unsubscribeError = ad.addAdEventListener(AdEventType.ERROR, error => {
          unsubscribeLoaded();
          unsubscribeError();
          console.error('[InterstitialManager] Interstitial test ad failed to load:', error);
          this.isLoaded = false;
          this.isLoading = false;
          this.interstitial = null;
        });

        ad.load();
      })
      .catch(error => {
        console.error('[InterstitialManager] Google Mobile Ads initialization failed:', error);
        this.isLoading = false;
      });
  }

  public showAd(onAdClosed?: () => void): void {
    if (!this.isLoaded || !this.interstitial || this.isShowing || this.shownCount >= this.maxShows) {
      this.loadAd();
      onAdClosed?.();
      return;
    }

    const ad = this.interstitial;
    this.isLoaded = false;
    this.isShowing = true;
    this.shownCount += 1;
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      unsubscribeClosed();
      this.isShowing = false;
      this.interstitial = null;
      ad.destroy();
      try {
        onAdClosed?.();
      } finally {
        this.loadAd();
      }
    };
    const unsubscribeClosed = ad.addAdEventListener(AdEventType.CLOSED, finish);
    ad.show().catch(error => {
      console.error('[InterstitialManager] Interstitial test ad failed to show:', error);
      finish();
    });
  }
}

export const interstitialManager = new InterstitialManager();