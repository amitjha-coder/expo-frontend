/**
 * Figtree static-weight support for native (iOS / Android).
 *
 * Why: the app used to load Figtree as a single *variable* font. React Native
 * cannot select weights from a variable font, so fontWeight "500" rendered as
 * Regular and "600"/"700" were faked by the OS (blurry synthetic bold).
 *
 * Fix: we bundle one static TTF per weight and, at runtime, rewrite any Text /
 * TextInput style that uses `fontFamily: "Figtree"` (or inherits it from a
 * parent Text) + `fontWeight` / `fontStyle` into the matching real font file,
 * e.g. { fontFamily: "Figtree", fontWeight: "600" } -> "Figtree-SemiBold".
 * Existing screens keep writing styles exactly as before.
 *
 * Web is untouched: browsers handle the variable font correctly.
 */
import React, { createContext, useContext } from "react";
import { Platform, StyleSheet } from "react-native";
import { installFigtreeOnNative } from "./figtreeInstaller";

export const FIGTREE_FONT_FILES = {
  "Figtree-Light": require("../assets/fonts/Figtree-Light.ttf"),
  "Figtree-Regular": require("../assets/fonts/Figtree-Regular.ttf"),
  "Figtree-Medium": require("../assets/fonts/Figtree-Medium.ttf"),
  "Figtree-SemiBold": require("../assets/fonts/Figtree-SemiBold.ttf"),
  "Figtree-Bold": require("../assets/fonts/Figtree-Bold.ttf"),
  "Figtree-ExtraBold": require("../assets/fonts/Figtree-ExtraBold.ttf"),
  "Figtree-Black": require("../assets/fonts/Figtree-Black.ttf"),
  "Figtree-LightItalic": require("../assets/fonts/Figtree-LightItalic.ttf"),
  "Figtree-Italic": require("../assets/fonts/Figtree-Italic.ttf"),
  "Figtree-MediumItalic": require("../assets/fonts/Figtree-MediumItalic.ttf"),
  "Figtree-SemiBoldItalic": require("../assets/fonts/Figtree-SemiBoldItalic.ttf"),
  "Figtree-BoldItalic": require("../assets/fonts/Figtree-BoldItalic.ttf"),
  "Figtree-ExtraBoldItalic": require("../assets/fonts/Figtree-ExtraBoldItalic.ttf"),
  "Figtree-BlackItalic": require("../assets/fonts/Figtree-BlackItalic.ttf"),
  // Legacy family names used across the codebase. Static Regular / Italic are a
  // better default than the variable font if a style is ever left unmapped.
  Figtree: require("../assets/fonts/Figtree-Regular.ttf"),
  "Figtree Italic": require("../assets/fonts/Figtree-Italic.ttf"),
};

// Figtree never renders lighter than Regular: 100-300 use the Regular file (light text
// read as washed out on phones). 700+ keep their own Bold / ExtraBold / Black files.
const WEIGHT_NAMES = {
  100: "Regular",
  200: "Regular",
  300: "Regular",
  400: "Regular",
  500: "Medium",
  600: "SemiBold",
  700: "Bold",
  800: "ExtraBold",
  900: "Black",
};

const normalizeWeight = (w) => {
  if (w == null) return 400;
  if (w === "normal") return 400;
  if (w === "bold") return 700;
  const n = parseInt(w, 10);
  if (!Number.isFinite(n)) return 400;
  return Math.min(900, Math.max(100, Math.round(n / 100) * 100));
};

/** Static family name for a Figtree weight/style, e.g. (600, false) -> "Figtree-SemiBold". */
export const figtreeFamily = (weight = 400, italic = false) => {
  const name = WEIGHT_NAMES[normalizeWeight(weight)];
  if (!italic) return `Figtree-${name}`;
  return name === "Regular" ? "Figtree-Italic" : `Figtree-${name}Italic`;
};

const isFigtreeFamily = (f) => f === "Figtree" || f === "Figtree Italic";

// Context value is a short string ("600|0") so equal values never re-render children.
const FigtreeContext = createContext(null);

const resolveStyle = (style, inherited) => {
  const flat = StyleSheet.flatten(style);
  const family = flat?.fontFamily;
  const hasWeight = flat?.fontWeight != null;
  const hasStyle = flat?.fontStyle != null;

  if (family != null && !isFigtreeFamily(family)) {
    // Another font family (or an already-static Figtree-* name): leave it alone,
    // and stop Figtree inheritance for nested Text.
    return { style, ctx: null, changed: false };
  }
  if (family == null && !inherited) {
    return { style, ctx: inherited, changed: false };
  }
  if (family == null && !hasWeight && !hasStyle) {
    // Nested Text with no font changes: native inheritance already gives the right file.
    return { style, ctx: inherited, changed: false };
  }

  const [inhWeight, inhItalic] = inherited ? inherited.split("|") : ["400", "0"];
  const weight = hasWeight ? normalizeWeight(flat.fontWeight) : Number(inhWeight);
  const italic = hasStyle
    ? flat.fontStyle === "italic"
    : family === "Figtree Italic" || (family == null && inhItalic === "1");

  return {
    style: [
      style,
      // fontWeight/fontStyle must be reset, otherwise Android adds synthetic bold/slant
      // on top of the already-bold static file.
      { fontFamily: figtreeFamily(weight, italic), fontWeight: "normal", fontStyle: "normal" },
    ],
    ctx: `${weight}|${italic ? 1 : 0}`,
    changed: true,
  };
};

const STATIC_SKIP = new Set(["length", "name", "prototype", "caller", "arguments", "displayName"]);

// Android's default "highQuality" line breaking measures some strings a few pixels
// narrower than it draws them, so the last word wraps onto a hidden 2nd line
// ("9% off" -> "9%", "Apply coins" -> "Apply"). Worst with OEM system fonts
// (OnePlus, Samsung). "simple" measures and draws the same way. A Text that sets
// textBreakStrategy itself keeps its own value.
const DEFAULT_BREAK_STRATEGY = Platform.OS === "android" ? "simple" : undefined;

const wrapComponent = (Base, { providesContext }) => {
  function FigtreeAware(props) {
    const inherited = useContext(FigtreeContext);
    const { style, ctx, changed } = resolveStyle(props.style, providesContext ? inherited : null);
    const addBreak =
      providesContext && DEFAULT_BREAK_STRATEGY && props.textBreakStrategy == null;
    // React 19: `ref` arrives inside props and is forwarded by createElement.
    const nextProps =
      changed || addBreak
        ? {
            ...props,
            ...(changed ? { style } : null),
            ...(addBreak ? { textBreakStrategy: DEFAULT_BREAK_STRATEGY } : null),
          }
        : props;
    const element = React.createElement(Base, nextProps);
    if (!providesContext || ctx === inherited) return element;
    return React.createElement(FigtreeContext.Provider, { value: ctx }, element);
  }
  for (const key of Object.getOwnPropertyNames(Base)) {
    if (STATIC_SKIP.has(key)) continue;
    try {
      Object.defineProperty(FigtreeAware, key, Object.getOwnPropertyDescriptor(Base, key));
    } catch (_) {}
  }
  FigtreeAware.displayName = Base.displayName || Base.name || "Text";
  return FigtreeAware;
};

const replaceDefaultExport = (mod, next) => {
  try {
    mod.default = next;
  } catch (_) {}
  if (mod.default !== next) {
    try {
      Object.defineProperty(mod, "default", { value: next, writable: true, configurable: true, enumerable: true });
    } catch (_) {}
  }
  return mod.default === next;
};

let installed = false;

/** Call once, before any screen renders. No-op on web. */
export function installFigtreeWeights() {
  if (installed || Platform.OS === "web") return;
  installed = true;
  installFigtreeOnNative(wrapComponent, replaceDefaultExport);
}
