import React, { useState, useEffect } from "react";
import { Platform, Pressable, StyleSheet, Text, DeviceEventEmitter } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import Animated, { FadeInUp, FadeOutUp } from "react-native-reanimated";
import { SIZES } from "@/constants/colors";

const HEADER_OFFSET = 76;

const ScrollBadge = ({ totalProducts, onPress }) => {
  const [viewableIndex, setViewableIndex] = useState(0);
  const insets = useSafeAreaInsets();

  useEffect(() => {
    const sub = DeviceEventEmitter.addListener("update_scroll_badge", (newIndex) => {
      setViewableIndex(newIndex);
    });
    return () => sub.remove();
  }, []);

  if (viewableIndex < 20) return null;

  const total = Number(totalProducts || 0);
  const current = total > 0 ? Math.min(viewableIndex, total) : viewableIndex;

  return (
    <Animated.View
      entering={FadeInUp.duration(220)}
      exiting={FadeOutUp.duration(180)}
      style={[styles.wrapper, { top: insets.top + HEADER_OFFSET }]}
      pointerEvents="box-none"
    >
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={`Back to top, viewing ${current} of ${total} products`}
        style={({ pressed }) => [
          styles.pill,
          pressed && styles.pillPressed,
        ]}
        android_ripple={{ color: "rgba(39, 15, 5, 0.08)", borderless: false }}
      >
        <Feather name="arrow-up" size={13} color="#270F05" />
        <Text style={styles.countText} allowFontScaling={false}>
          <Text style={styles.currentCount}>{current}</Text>
          {total > 0 ? <Text style={styles.totalCount}> / {total}</Text> : null}
        </Text>
      </Pressable>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    position: "absolute",
    left: 0,
    right: 0,
    alignItems: "center",
    zIndex: 100,
  },
  pill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: "#FFFFFF",
    overflow: "hidden",
    ...Platform.select({
      ios: {
        shadowColor: "#270F05",
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.08,
        shadowRadius: 8,
      },
      android: {
        elevation: 2,
      },
      web: {
        boxShadow: "0 2px 10px rgba(39, 15, 5, 0.08)",
      },
    }),
  },
  pillPressed: {
    opacity: 0.88,
    transform: [{ scale: 0.96 }],
  },
  countText: {
    fontFamily: SIZES.bodyFont,
    fontVariant: ["tabular-nums"],
    letterSpacing: 0.3,
  },
  currentCount: {
    color: "#270F05",
    fontSize: 12,
    fontWeight: "500",
  },
  totalCount: {
    color: "#8A7A75",
    fontSize: 11.5,
    fontWeight: "400",
  },
});

export default ScrollBadge;
