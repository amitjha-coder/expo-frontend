/**
 * App-wide screen theme (cards, inputs, buttons, notes, sticky bars, drawer rows).
 *
 * Built on the same tokens as home / PLP / PDP / cart / checkout:
 *  - CART_INK + CART_TYPE for every colour and text style (Figtree 400/500/600 only)
 *  - Abhaya Libre section headings (SIZES.headingFont)
 *  - brand brown #594340 for CTAs, pills and selected states
 *  - white 16px cards on the #F8F8F8 checkout page background
 *
 * Used by the scheme flow, store locator and My Account so they stay in step.
 */
import { Platform } from "react-native";
import { CART_INK, CART_TYPE } from "@/constants/cartType";
import { COLORS, SIZES } from "@/constants/colors";

export const THEME = {
  brand: CART_INK.brand, // #594340
  pageBg: "#F8F8F8",
  card: "#FFFFFF",
  border: "#EFEAE7", // card / row dividers
  inputBorder: "#E5DDD9", // inputs, inactive pills
  track: "#E8E1DC", // slider track, timeline rail
  warmTint: "#F5EFEA", // icon badges
  warmSurface: "#FAF7F5", // amount panels, inset cards
  gold: COLORS.accent, // #C59D5F — gift / reward accents only
  goldSoft: "#FBF5EA",
  goldBorder: COLORS.accentSoft,
  successSoft: "#E6F4EA",
  placeholder: "#A99D98",
  checkboxOff: "#B5A6A1",
};

export const THEME_UI = {
  page: { flex: 1, backgroundColor: THEME.pageBg },

  card: {
    backgroundColor: THEME.card,
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
  },
  overline: {
    ...CART_TYPE.overline,
    color: CART_INK.secondary,
    marginBottom: 12,
  },
  sectionTitle: {
    fontFamily: SIZES.headingFont,
    fontWeight: SIZES.sectionWeight,
    fontSize: 24,
    lineHeight: 32,
    color: SIZES.headingColor,
  },
  cardHeaderRow: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 14 },
  cardTitle: { ...CART_TYPE.heading },
  cardSub: { ...CART_TYPE.body, marginTop: 2 },
  divider: { height: 1, backgroundColor: THEME.border },

  iconBadge: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: THEME.warmTint,
    justifyContent: "center",
    alignItems: "center",
    flexShrink: 0,
  },
  iconBadgeSmall: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: THEME.warmTint,
    justifyContent: "center",
    alignItems: "center",
    flexShrink: 0,
  },

  /* Key / value rows (order-summary style) */
  row: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 12 },
  rowLabel: { ...CART_TYPE.label, flexShrink: 1 },
  rowValue: { ...CART_TYPE.value },
  rowLabelStrong: { ...CART_TYPE.total },
  rowValueStrong: { ...CART_TYPE.total },
  success: { color: CART_INK.success },

  /* Form fields */
  fieldLabel: { ...CART_TYPE.meta, fontWeight: "500", marginBottom: 6 },
  input: {
    minHeight: 48,
    borderWidth: 1,
    borderColor: THEME.inputBorder,
    borderRadius: 12,
    paddingHorizontal: 14,
    backgroundColor: "#FFFFFF",
    fontFamily: "Figtree",
    fontSize: Platform.OS === "ios" ? 16 : 14,
    fontWeight: "500",
    color: CART_INK.primary,
    justifyContent: "center",
    includeFontPadding: false,
  },
  inputDisabled: { backgroundColor: THEME.warmSurface, color: CART_INK.tertiary },

  /* Pills / tags */
  pill: {
    alignSelf: "flex-start",
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 3,
    backgroundColor: THEME.successSoft,
  },
  pillText: { ...CART_TYPE.badge, color: CART_INK.success },

  /* Neutral info note (replaces the old blue info boxes) */
  note: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: THEME.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  noteText: { ...CART_TYPE.body, flex: 1 },

  /* Buttons — same box as the cart's Place Order */
  primaryBtn: {
    backgroundColor: THEME.brand,
    minHeight: 48,
    borderRadius: 12,
    flexDirection: "row",
    gap: 8,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 18,
  },
  primaryBtnText: { ...CART_TYPE.buttonCaps, letterSpacing: 0.6 },
  outlineBtn: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: THEME.brand,
    minHeight: 48,
    borderRadius: 12,
    flexDirection: "row",
    gap: 8,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 18,
  },
  outlineBtnText: { ...CART_TYPE.buttonCaps, color: THEME.brand, letterSpacing: 0.6 },
  ghostBtn: { minHeight: 44, justifyContent: "center", alignItems: "center" },
  ghostBtnText: { ...CART_TYPE.link, fontSize: CART_TYPE.value.fontSize },
  btnDisabled: { opacity: 0.45 },

  /* Sticky bottom bar — matches the cart's checkout bar */
  bottomBar: {
    backgroundColor: "#FFFFFF",
    paddingHorizontal: 16,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: "#EEEEEE",
  },
  bottomBarSummary: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  bottomBarLabel: { ...CART_TYPE.meta },
  bottomBarValue: { ...CART_TYPE.totalLarge, marginTop: 2 },

  /* Drawer option rows (relation picker etc.) */
  sheetOption: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 14,
    paddingHorizontal: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: THEME.inputBorder,
    marginBottom: 8,
    backgroundColor: "#FFFFFF",
  },
  sheetOptionActive: { borderColor: THEME.brand, backgroundColor: THEME.warmSurface },
  sheetOptionText: { ...CART_TYPE.title },
  sheetOptionTextActive: { fontWeight: "600", color: THEME.brand },
};
