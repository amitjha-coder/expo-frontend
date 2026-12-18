import { Platform, StyleSheet } from "react-native";

export const IS_PDP_IOS = Platform.OS === "ios";
export const IS_PDP_WEB = Platform.OS === "web";
export const PDP_IOS_FONT_DELTA = 2;

/** Adds an iOS-only delta to a numeric font size, line height, or container dimension. */
export function pdpIosValue(value, delta = PDP_IOS_FONT_DELTA) {
  if (!IS_PDP_IOS || typeof value !== "number") return value;
  return value + delta;
}

/**
 * Wraps StyleSheet.create for PDP screens and components so:
 * - On iOS: fontSize and paired lineHeight increase by +2px (without altering Android/Web).
 * - On Web: underlined text styles receive textUnderlineOffset: "3px".
 */
export function createPdpStyleSheet(stylesObj, { skipFontKeys = [] } = {}) {
  if (!IS_PDP_IOS && !IS_PDP_WEB) {
    return StyleSheet.create(stylesObj);
  }

  const skipSet = new Set(skipFontKeys);
  const transformed = {};

  for (const [key, entry] of Object.entries(stylesObj)) {
    if (!entry || typeof entry !== "object") {
      transformed[key] = entry;
      continue;
    }

    const next = { ...entry };

    if (IS_PDP_IOS && !skipSet.has(key) && typeof entry.fontSize === "number") {
      next.fontSize = entry.fontSize + PDP_IOS_FONT_DELTA;
      if (typeof entry.lineHeight === "number") {
        next.lineHeight = entry.lineHeight + PDP_IOS_FONT_DELTA;
      }
    }

    if (IS_PDP_WEB && entry.textDecorationLine === "underline" && next.textUnderlineOffset === undefined) {
      next.textUnderlineOffset = "3px";
    }

    transformed[key] = next;
  }

  return StyleSheet.create(transformed);
}
