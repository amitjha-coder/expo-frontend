import React, { useEffect, useState } from "react";
import { AccessibilityInfo, Platform, StyleSheet, View } from "react-native";

/**
 * Frosted-glass surface for small overlay chips (gallery badges, counters, action capsules).
 *
 *  • iOS 26+  → native Liquid Glass via expo-glass-effect (bundled with expo-router).
 *  • Web      → translucent white + real backdrop blur.
 *  • Android / older iOS → translucent white (no cheap native blur) — same edge, same shape.
 *  • "Reduce Transparency" (iOS a11y) → solid white.
 *
 * No drop shadows: the edge comes from a fine hairline so chips stay legible on white product shots.
 */

// Load lazily + defensively: the iOS module calls requireNativeView at import time and would
// throw in a build that doesn't include the native module.
let NativeGlassView = null;
if (Platform.OS === "ios") {
  try {
    const glass = require("expo-glass-effect");
    if (glass?.isLiquidGlassAvailable?.()) NativeGlassView = glass.GlassView;
  } catch {
    NativeGlassView = null;
  }
}

const DARK_EDGE = "rgba(24, 20, 19, 0.12)";

const useReduceTransparency = () => {
  const [reduce, setReduce] = useState(false);
  useEffect(() => {
    if (Platform.OS !== "ios") return undefined;
    let mounted = true;
    AccessibilityInfo.isReduceTransparencyEnabled?.()
      .then((value) => mounted && setReduce(!!value))
      .catch(() => {});
    const sub = AccessibilityInfo.addEventListener?.("reduceTransparencyChanged", (value) => setReduce(!!value));
    return () => {
      mounted = false;
      sub?.remove?.();
    };
  }, []);
  return reduce;
};

const GlassSurface = ({ style, children, ...rest }) => {
  const reduceTransparency = useReduceTransparency();

  if (NativeGlassView && !reduceTransparency) {
    return (
      <NativeGlassView
        glassEffectStyle="regular"
        colorScheme="light"
        tintColor="rgba(255, 255, 255, 0.70)"
        style={[styles.nativeRim, style]}
        {...rest}
      >
        {children}
      </NativeGlassView>
    );
  }

  return (
    <View style={[reduceTransparency ? styles.solid : styles.frosted, style]} {...rest}>
      {children}
    </View>
  );
};

export default GlassSurface;

const styles = StyleSheet.create({
  nativeRim: {
    borderWidth: 0,
  },
  frosted: {
    borderWidth: 0,
    ...Platform.select({
      web: {
        backgroundColor: "rgba(255, 255, 255, 0.84)",
        backdropFilter: "blur(18px) saturate(160%)",
        WebkitBackdropFilter: "blur(18px) saturate(160%)",
        boxShadow: "none",
      },
      default: {
        backgroundColor: "rgba(255, 255, 255, 0.88)",
        elevation: 0,
        shadowOpacity: 0,
      },
    }),
  },
  solid: {
    borderWidth: 0,
    backgroundColor: "#FFFFFF",
  },
});
