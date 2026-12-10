import React, {useEffect, useRef, useState} from 'react';
import {Animated, Image, StyleSheet, Text, View} from 'react-native';
import {
  NativeAdView,
  NativeAsset,
  NativeAssetType,
  NativeMediaView,
  TestIds,
  useNativeAd,
} from 'react-native-google-mobile-ads';
import {initializeAds} from './AdsInitialization';

const HEIGHT = 282;

export function OnboardingNativeAd() {
  const [sdkReady, setSdkReady] = useState(false);
  const reveal = useRef(new Animated.Value(0)).current;
  const {nativeAd, status, error} = useNativeAd({
    adUnitId: TestIds.NATIVE,
    autoLoad: sdkReady,
    requestOptions: {requestNonPersonalizedAdsOnly: true},
  });

  useEffect(() => {
    let active = true;
    initializeAds().then(
      () => {
        if (active) setSdkReady(true);
      },
      loadError => {
        console.error('[OnboardingNativeAd] Google Mobile Ads initialization failed:', loadError);
      },
    );
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if ((status === 'error' || status === 'no-fill') && error) {
      console.error('[OnboardingNativeAd] Native test ad failed to load:', error);
    }
  }, [error, status]);

  useEffect(() => {
    Animated.timing(reveal, {
      toValue: nativeAd ? 1 : 0,
      duration: 300,
      useNativeDriver: false,
    }).start();
  }, [nativeAd, reveal]);

  if (!nativeAd) return null;

  return (
    <Animated.View
      testID="onboarding-native-ad-slot"
      accessibilityLabel="Sponsored test ad"
      style={[
        styles.slot,
        {
          height: reveal.interpolate({inputRange: [0, 1], outputRange: [0, HEIGHT]}),
          opacity: reveal,
          transform: [{translateY: reveal.interpolate({inputRange: [0, 1], outputRange: [20, 0]})}],
        },
      ]}>
      <NativeAdView nativeAd={nativeAd} style={styles.ad}>
        <View style={styles.adHeader}>
          <Text style={styles.adLabel}>Ad</Text>
          {nativeAd.advertiser ? (
            <NativeAsset assetType={NativeAssetType.ADVERTISER}>
              <Text numberOfLines={1} style={styles.advertiser}>{nativeAd.advertiser}</Text>
            </NativeAsset>
          ) : <View style={styles.headerSpace} />}
          {nativeAd.icon?.url ? (
            <NativeAsset assetType={NativeAssetType.ICON}>
              <Image source={{uri: nativeAd.icon.url}} style={styles.icon}/>
            </NativeAsset>
          ) : null}
        </View>
        <NativeAsset assetType={NativeAssetType.HEADLINE}>
          <Text numberOfLines={1} style={styles.headline}>{nativeAd.headline}</Text>
        </NativeAsset>
        {nativeAd.body ? (
          <NativeAsset assetType={NativeAssetType.BODY}>
            <Text numberOfLines={2} style={styles.body}>{nativeAd.body}</Text>
          </NativeAsset>
        ) : null}
        {nativeAd.mediaContent ? <NativeMediaView style={styles.media}/> : null}
        {nativeAd.callToAction ? (
          <NativeAsset assetType={NativeAssetType.CALL_TO_ACTION}>
            <Text style={styles.callToAction}>{nativeAd.callToAction}</Text>
          </NativeAsset>
        ) : null}
      </NativeAdView>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  slot: {width: '100%', maxWidth: 540, alignSelf: 'center', overflow: 'hidden', paddingHorizontal: 12},
  ad: {height: HEIGHT - 8, marginTop: 8, padding: 10, gap: 5, borderRadius: 16, borderWidth: 1, borderColor: '#367C66', backgroundColor: '#0B2D25'},
  adHeader: {height: 28, flexDirection: 'row', alignItems: 'center', gap: 8},
  adLabel: {overflow: 'hidden', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4, color: '#06251C', backgroundColor: '#8EF8D6', fontSize: 10, fontWeight: '800'},
  advertiser: {flex: 1, color: '#D0E7DF', fontSize: 11, fontWeight: '600'},
  headerSpace: {flex: 1},
  icon: {width: 22, height: 22, borderRadius: 5},
  headline: {color: '#F5FAF8', fontSize: 15, lineHeight: 20, fontWeight: '700'},
  body: {color: '#D0E7DF', fontSize: 12, lineHeight: 17},
  media: {width: '100%', height: 112, borderRadius: 8, overflow: 'hidden'},
  callToAction: {alignSelf: 'flex-end', overflow: 'hidden', paddingHorizontal: 14, paddingVertical: 7, borderRadius: 14, color: '#03251C', backgroundColor: '#8EF8D6', fontSize: 12, fontWeight: '800'},
});
