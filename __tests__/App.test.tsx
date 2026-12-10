/**
 * @format
 */

import React from 'react';
import ReactTestRenderer from 'react-test-renderer';

jest.mock('react-native-google-mobile-ads', () => {
  const ReactNative = require('react');
  const {View} = require('react-native');
  const createAd = () => ({
    addAdEventListener: () => () => {},
    load: () => {},
    show: () => Promise.resolve(),
    destroy: () => {},
  });
  return {
    __esModule: true,
    default: () => ({initialize: () => Promise.resolve([])}),
    BannerAd: (props: object) => ReactNative.createElement(View, props),
    BannerAdSize: {BANNER: 'BANNER'},
    NativeAdView: (props: object) => ReactNative.createElement(View, props),
    NativeAsset: ({children}: {children: React.ReactNode}) => ReactNative.createElement(ReactNative.Fragment, null, children),
    NativeAssetType: {ADVERTISER: 'advertiser', BODY: 'body', CALL_TO_ACTION: 'callToAction', HEADLINE: 'headline', ICON: 'icon'},
    NativeMediaView: (props: object) => ReactNative.createElement(View, props),
    TestIds: {BANNER: 'test-banner', INTERSTITIAL: 'test-interstitial', NATIVE: 'test-native', REWARDED: 'test-rewarded'},
    useNativeAd: () => ({autoLoad: false, status: 'idle', nativeAd: null, error: null, retry: () => {}, destroy: () => {}}),
    InterstitialAd: {createForAdRequest: createAd},
    RewardedAd: {createForAdRequest: createAd},
    AdEventType: {LOADED: 'loaded', ERROR: 'error', CLOSED: 'closed'},
    RewardedAdEventType: {LOADED: 'loaded', EARNED_REWARD: 'earned_reward'},
  };
});

import App from '../App';

test('renders correctly', async () => {
  await ReactTestRenderer.act(() => {
    ReactTestRenderer.create(<App />);
  });
});
