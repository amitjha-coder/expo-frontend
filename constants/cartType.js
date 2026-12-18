/**
 * Cart / checkout type scale.
 *
 * One source of truth for text in the cart so sizes, weights and colours stay in
 * sync. Rules:
 *  - Figtree only, weights 400 / 500 / 600 (static files are bundled, see lib/figtreeFonts.js)
 *  - whole-pixel sizes (iOS gets +2 via fs(), matching the rest of the app)
 *  - four text colours: primary, secondary, tertiary + semantic (brand, link, success, warning)
 *
 * Use by spreading a role, then add layout props:
 *   title: { ...CART_TYPE.title, marginBottom: 4 }
 */
import { Platform } from "react-native";

const fs = (n) => (Platform.OS === "ios" ? n + 2 : n);

export const CART_INK = {
  primary: "#270F05", // product names, prices, values, headings
  secondary: "#6E5E59", // labels, descriptions, subtitles
  tertiary: "#7A6E68", // SKU, struck-through prices, hints
  brand: "#594340", // brand-coloured text (outline buttons, pills)
  link: "#8C5A4C", // inline text actions: Edit, Remove, View summary
  success: "#15803D", // savings, in stock, applied
  warning: "#8A5A12", // made-to-order / delay copy
  onBrand: "#FFFFFF", // text on brand-filled buttons
};

const base = { fontFamily: "Figtree", includeFontPadding: false };

const t = (size, lineHeight, weight, color) => ({
  ...base,
  fontSize: fs(size),
  lineHeight: fs(lineHeight),
  fontWeight: weight,
  color,
});

export const CART_TYPE = {
  // Page / section level
  pageTitle: t(18, 24, "600", CART_INK.primary), // "My Cart"
  heading: t(13, 18, "600", CART_INK.primary), // card titles: coupon, savings rows, trust labels
  overline: { ...t(12, 16, "600", CART_INK.primary), letterSpacing: 0.8, textTransform: "uppercase" },

  // Product line
  title: t(14, 20, "500", CART_INK.primary), // product name
  price: t(16, 22, "600", CART_INK.primary),
  priceStrike: { ...t(12, 16, "400", CART_INK.tertiary), textDecorationLine: "line-through" },
  meta: t(12, 16, "400", CART_INK.secondary), // "Size:", "Metal:" labels
  metaValue: t(12, 16, "500", CART_INK.primary), // "12", "14KT Yellow Gold"
  caption: t(11, 14, "400", CART_INK.tertiary), // SKU, hints

  // Body copy
  body: t(12, 17, "400", CART_INK.secondary), // subtitles / descriptions
  bodyStrong: t(12, 17, "600", CART_INK.primary), // inline emphasis inside body copy

  // Order summary
  label: t(13, 18, "400", CART_INK.secondary),
  value: t(13, 18, "500", CART_INK.primary),
  total: t(15, 20, "600", CART_INK.primary),
  totalLarge: t(18, 24, "600", CART_INK.primary), // sticky bottom bar amount

  // Small UI
  badge: t(11, 14, "600", CART_INK.primary), // "14% off", "Applied"
  micro: t(9, 12, "600", CART_INK.primary), // labels inside the product image tile
  link: t(12, 16, "600", CART_INK.link),
  linkSmall: t(11, 14, "600", CART_INK.link),

  // Buttons
  button: t(14, 18, "600", CART_INK.onBrand), // main CTA: Proceed to checkout
  buttonSmall: t(13, 18, "600", CART_INK.onBrand),
  // Full-width action buttons inside cart cards: Apply / Remove coins, Claim / Remove gift
  buttonCaps: { ...t(13, 18, "600", CART_INK.onBrand), textTransform: "uppercase", letterSpacing: 0.5 },
};

/** Box for full-width action buttons inside cart cards (pair with CART_TYPE.buttonCaps). */
export const CART_BUTTON = {
  block: {
    alignSelf: "stretch",
    minHeight: 44,
    borderRadius: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
};
