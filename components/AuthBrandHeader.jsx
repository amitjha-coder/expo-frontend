import React from "react";
import { View, Text, StyleSheet } from "react-native";
import { Image } from "expo-image";
import LuciraWordmark from "./LuciraWordmark";

const HALLMARK_LOGO_URL = "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/image_3529.png?v=1793775153";

export default function AuthBrandHeader({ style }) {
  return (
    <View style={[styles.container, style]}>
      {/* Lucira Brand Wordmark */}
      <View style={styles.wordmarkWrapper}>
        <LuciraWordmark width={180} color="#4A2E2B" showSparkle={true} />
      </View>

      {/* 3 Certification Badges */}
      <View style={styles.badgesRow}>
        <Image
          source={require("@/assets/BIS.png")}
          style={styles.badgeImage}
          contentFit="contain"
        />
        <Image
          source={require("@/assets/SGL.png")}
          style={styles.badgeImage}
          contentFit="contain"
        />
        <Image
          source={require("@/assets/hallmark.png")}
          style={styles.badgeImage}
          contentFit="contain"
        />
      </View>

      {/* Certification Caption */}
      <Text style={styles.certifiedText}>100% Certified Products</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 20,
    backgroundColor: "#FAF4EF",
  },
  wordmarkWrapper: {
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 20,
  },
  badgesRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 16,
  },
  badgeImage: {
    width: 28,
    height: 28,
  },
  certifiedText: {
    marginTop: 8,
    fontSize: 11,
    color: "#685C5B",
    fontFamily: "Figtree",
    fontWeight: "600",
    letterSpacing: 0.2,
  },
});
