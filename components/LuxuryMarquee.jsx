import React, { useEffect, useState } from "react";
import { Platform, View, Text, StyleSheet } from "react-native";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withTiming,
  Easing,
} from "react-native-reanimated";
import Svg, { Path } from "react-native-svg";
import { COLORS } from "@/constants/colors";

const defaultItems = [
  "Personalized Jewelry, Made For You",
  "Fast & Secure Shipping",
  "Quality Control & Assurance",
  "Bespoke Experience",
];

const StarIcon = () => (
  <Svg width="14" height="14" viewBox="0 0 800 800" fill="none">
    <Path
      d="M800 400C669.767 400 400 669.767 400 800C400 669.767 130.233 400 0 400C130.233 400 400 130.233 400 0C400 130.233 669.767 400 800 400Z"
      fill="#FFFFFF"
    />
  </Svg>
);

export default function LuxuryMarquee() {
  return null;
}

const styles = StyleSheet.create({
  container: {
    marginVertical: 18,
    paddingVertical: Platform.OS === "ios" ? 16 : 14,
    overflow: "hidden",
    backgroundColor: "#594340",
  },
  marqueeInner: {
    flexDirection: "row",
  },
  itemContainer: {
    flexDirection: "row",
    alignItems: "center",
    paddingRight: 28,
  },
  text: {
    fontFamily: "Figtree",
    fontSize: 13.5,
    fontWeight: "600",
    fontStyle: "italic",
    letterSpacing: 0.3,
    marginRight: 28,
    color: "#FFFFFF",
  },
  iconContainer: {
    justifyContent: "center",
    alignItems: "center",
  },
});
