import React from "react";
import { Pressable, Text, View, StyleSheet, Platform } from "react-native";
import Svg, { Rect, Path, Line, Circle } from "react-native-svg";

const ICON_SIZE = Platform.OS === "ios" ? 22 : 21;
const ICON_COLOR = "#3A312F";

export const CategoriesTabIcon = ({ color = ICON_COLOR, size = ICON_SIZE, strokeWidth = 1.5 }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Rect x={3.6} y={5.6} width={7.4} height={7.4} rx={1.5} stroke={color} strokeWidth={strokeWidth} />
    <Rect x={3.6} y={13} width={7.4} height={7.4} rx={1.5} stroke={color} strokeWidth={strokeWidth} />
    <Rect x={11} y={13} width={7.4} height={7.4} rx={1.5} stroke={color} strokeWidth={strokeWidth} />
    <Rect x={13.5} y={3.2} width={6.8} height={6.8} rx={1.4} stroke={color} strokeWidth={strokeWidth} />
  </Svg>
);

export const SortTabIcon = ({ color = ICON_COLOR, size = ICON_SIZE, strokeWidth = 1.5 }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
    <Path d="M8 5v14M8 5l-3 3M8 5l3 3" />
    <Path d="M16 19V5M16 19l-3-3M16 19l3-3" />
  </Svg>
);

export const FilterTabIcon = ({ color = ICON_COLOR, size = ICON_SIZE, strokeWidth = 1.5 }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
    <Line x1="4" y1="7" x2="20" y2="7" />
    <Circle cx="9" cy="7" r="2.5" fill="#FFFFFF" stroke={color} strokeWidth={strokeWidth} />
    <Line x1="4" y1="17" x2="20" y2="17" />
    <Circle cx="15" cy="17" r="2.5" fill="#FFFFFF" stroke={color} strokeWidth={strokeWidth} />
  </Svg>
);

const FooterButton = ({ icon, label, onPress, badgeCount = 0 }) => {
  return (
    <Pressable
      style={({ pressed }) => [styles.tabItem, pressed && styles.tabItemPressed]}
      onPress={onPress}
      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
    >
      <View style={styles.iconSlot}>
        {icon === "categories" || icon === "grid-outline" ? (
          <CategoriesTabIcon />
        ) : icon === "sort" || icon === "swap-vertical-outline" ? (
          <SortTabIcon />
        ) : (
          <FilterTabIcon />
        )}
        {badgeCount > 0 && (
          <View style={styles.badge}>
            <Text style={styles.badgeText}>{badgeCount}</Text>
          </View>
        )}
      </View>
      <Text
        style={styles.tabLabel}
        numberOfLines={1}
        maxFontSizeMultiplier={1.05}
        textBreakStrategy="simple"
      >
        {label}
      </Text>
    </Pressable>
  );
};

const styles = StyleSheet.create({
  tabItem: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 2,
  },
  tabItemPressed: {
    opacity: 0.72,
  },
  iconSlot: {
    height: Platform.OS === "ios" ? 25 : 24,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 4,
    position: "relative",
  },
  badge: {
    position: "absolute",
    top: -5,
    right: -10,
    backgroundColor: "#5A413F",
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 4,
  },
  badgeText: {
    color: "#FFFFFF",
    fontSize: 9.5,
    fontWeight: "600",
    fontFamily: "Figtree",
    includeFontPadding: false,
  },
  tabLabel: {
    fontFamily: "Figtree",
    fontSize: Platform.OS === "ios" ? 12 : 11.5,
    lineHeight: Platform.OS === "ios" ? 14 : 13,
    letterSpacing: 0.1,
    width: "100%",
    paddingHorizontal: 2,
    textAlign: "center",
    color: "#3A312F",
    fontWeight: "500",
    includeFontPadding: false,
  },
});

export default FooterButton;
