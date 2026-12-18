import React, { memo, useCallback, useEffect, useRef, useState } from "react";
import { View, Pressable, StyleSheet } from "react-native";
import Animated, {
  Easing,
  interpolateColor,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";

// Sliding underline + cross-fading labels for the cart's jump-link tabs.
// The indicator glides to the active tab and resizes to its label width;
// labels cross-fade between the inactive and active weights so the bolder
// weight never makes the text jump.

const INDICATOR_SPRING = { damping: 20, stiffness: 220, mass: 0.9 };
const PRESS_SPRING = { damping: 15, stiffness: 300 };
const FADE = { duration: 220, easing: Easing.out(Easing.cubic) };
const INACTIVE_COLOR = "#8A7A75";
const ACTIVE_COLOR = "#270F05";

const Tab = memo(function Tab({ tab, isActive, onPress, onTabLayout, onLabelLayout, reduceMotion }) {
  const active = useSharedValue(isActive ? 1 : 0);
  const pressed = useSharedValue(0);

  useEffect(() => {
    const target = isActive ? 1 : 0;
    active.value = reduceMotion ? target : withTiming(target, FADE);
  }, [isActive, reduceMotion, active]);

  // One label, colour tweened on the UI thread — no stacked layers to ghost.
  const labelStyle = useAnimatedStyle(() => ({
    color: interpolateColor(active.value, [0, 1], [INACTIVE_COLOR, ACTIVE_COLOR]),
  }));
  const pressStyle = useAnimatedStyle(() => ({
    transform: [{ scale: 1 - pressed.value * 0.06 }],
  }));

  return (
    <Pressable
      style={styles.tabBtn}
      accessibilityRole="tab"
      accessibilityLabel={tab.label}
      accessibilityState={{ selected: isActive }}
      onLayout={(e) => onTabLayout(tab.key, e.nativeEvent.layout)}
      onPressIn={() => {
        if (!reduceMotion) pressed.value = withTiming(1, { duration: 90 });
      }}
      onPressOut={() => {
        pressed.value = reduceMotion ? 0 : withSpring(0, PRESS_SPRING);
      }}
      onPress={() => onPress(tab)}
    >
      <Animated.View style={pressStyle}>
        <Animated.Text
          numberOfLines={1}
          style={[styles.text, labelStyle]}
          onLayout={(e) => onLabelLayout(tab.key, e.nativeEvent.layout.width)}
        >
          {tab.label}
        </Animated.Text>
      </Animated.View>
    </Pressable>
  );
});

function CartTabsBar({ tabs, activeKey, onTabPress }) {
  const reduceMotion = useReducedMotion();
  const [tabLayouts, setTabLayouts] = useState({});
  const [labelWidths, setLabelWidths] = useState({});
  const indicatorX = useSharedValue(0);
  const indicatorW = useSharedValue(0);
  const placedRef = useRef(false);

  const onTabLayout = useCallback((key, { x, width }) => {
    setTabLayouts((prev) =>
      prev[key]?.x === x && prev[key]?.width === width ? prev : { ...prev, [key]: { x, width } }
    );
  }, []);

  const onLabelLayout = useCallback((key, width) => {
    setLabelWidths((prev) => (prev[key] === width ? prev : { ...prev, [key]: width }));
  }, []);

  useEffect(() => {
    const tab = tabLayouts[activeKey];
    const labelW = labelWidths[activeKey];
    if (!tab || !labelW) return;
    const x = tab.x + (tab.width - labelW) / 2;
    if (!placedRef.current || reduceMotion) {
      // First paint: place it without sliding in from the left edge.
      indicatorX.value = x;
      indicatorW.value = labelW;
      placedRef.current = true;
      return;
    }
    indicatorX.value = withSpring(x, INDICATOR_SPRING);
    indicatorW.value = withSpring(labelW, INDICATOR_SPRING);
  }, [activeKey, tabLayouts, labelWidths, reduceMotion, indicatorX, indicatorW]);

  const indicatorStyle = useAnimatedStyle(() => ({
    width: indicatorW.value,
    opacity: indicatorW.value > 0 ? 1 : 0,
    transform: [{ translateX: indicatorX.value }],
  }));

  return (
    <View style={styles.bar} accessibilityRole="tablist">
      {tabs.map((tab) => (
        <Tab
          key={tab.key}
          tab={tab}
          isActive={activeKey === tab.key}
          onPress={onTabPress}
          onTabLayout={onTabLayout}
          onLabelLayout={onLabelLayout}
          reduceMotion={reduceMotion}
        />
      ))}
      <Animated.View pointerEvents="none" style={[styles.indicator, indicatorStyle]} />
    </View>
  );
}

export default memo(CartTabsBar);

const styles = StyleSheet.create({
  bar: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    borderBottomWidth: 1,
    borderBottomColor: "#EAEAEA",
    paddingHorizontal: 12,
  },
  tabBtn: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 11,
  },
  // Fixed weight on every tab: a weight swap re-lays-out the text and
  // reads as a flicker, so emphasis comes from colour + the underline.
  text: {
    fontFamily: "Figtree",
    fontSize: 13,
    lineHeight: 18,
    fontWeight: "600",
    includeFontPadding: false,
    textAlign: "center",
  },
  indicator: {
    position: "absolute",
    left: 0,
    bottom: 0,
    height: 2.5,
    borderRadius: 2,
    backgroundColor: "#594340",
  },
});
