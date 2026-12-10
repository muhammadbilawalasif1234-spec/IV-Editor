import React, {useEffect, useRef, useState} from "react";
import {Animated, StyleSheet, Text, View} from "react-native";
import {
  BannerAd,
  BannerAdSize,
  TestIds,
} from "react-native-google-mobile-ads";
import {initializeAds} from "./AdsInitialization";

interface SmallNativeAdCardProps {
  isLight?: boolean;
}

export const SmallNativeAdCard: React.FC<SmallNativeAdCardProps> = ({
  isLight = true,
}) => {
  const [sdkReady, setSdkReady] = useState(false);
  const [bannerHeight, setBannerHeight] = useState(0);
  const reveal = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    let active = true;
    initializeAds().then(
      () => {
        if (active) setSdkReady(true);
      },
      error => console.error("[SmallNativeAdCard] Google Mobile Ads initialization failed:", error),
    );
    return () => {
      active = false;
    };
  }, []);

  if (!sdkReady) return null;

  return (
    <Animated.View
      testID="home-banner-ad-slot"
      style={[
        styles.cardContainer,
        isLight ? styles.cardLight : styles.cardDark,
        {
          height: reveal.interpolate({inputRange: [0, 1], outputRange: [0, bannerHeight]}),
          opacity: reveal,
        },
      ]}
    >
      <View style={styles.topRow}>
        <View style={styles.adBadge}>
          <Text style={styles.adBadgeText}>Ad</Text>
        </View>
      </View>

      <View style={styles.adWrapper}>
        <BannerAd
          unitId={TestIds.BANNER}
          size={BannerAdSize.BANNER}
          requestOptions={{
            requestNonPersonalizedAdsOnly: true,
          }}
          onAdLoaded={dimensions => {
            setBannerHeight(dimensions.height + 19);
            Animated.timing(reveal, {toValue: 1, duration: 250, useNativeDriver: false}).start();
          }}
          onAdFailedToLoad={error => console.error("[SmallNativeAdCard] Banner test ad failed to load:", error)}
        />
      </View>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  cardContainer: {
    width: "100%",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderTopWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  cardLight: {
    backgroundColor: "#FAFAFA",
    borderTopColor: "#E2E8F0",
  },
  cardDark: {
    backgroundColor: "#0F172A",
    borderTopColor: "#1E293B",
  },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    width: "100%",
    marginBottom: 1,
    paddingHorizontal: 2,
  },
  adBadge: {
    backgroundColor: "#FFE082",
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 3,
    marginRight: 6,
  },
  adBadgeText: {
    fontSize: 9,
    fontWeight: "700",
    color: "#5D4037",
  },
  adWrapper: {
    width: "100%",
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
    borderRadius: 8,
  },
});