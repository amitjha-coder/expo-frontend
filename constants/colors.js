import { Platform } from 'react-native';

export const COLORS = {
  // =====================
  // BRAND
  // =====================
  primary: "#594340",
  primaryLight: "#C9B2AF",
  primarySoft: "#E7DAD8",
  primaryDark: "#7C5E5B",
  primaryHighlight: "#8c5a4c",
  primaryGradient: ["#7C5E5B", "#594340"],

  secondary: "#4A3B39",

  accent: "#C59D5F",
  accentSoft: "#EAD7B7",
  gold: "#B8860B",
  goldYellow: "#FFD700",
  greenStock: "#0A8F08",
  whatsapp: "#25D366",

  // =====================
  // NEUTRALS
  // =====================
  black: "#2E2E2E",
  white: "#FFFFFF",
  bgGray: "#F9F9FB",
  navyDark: "#001A33",

  gray900: "#1C1C1C",
  gray800: "#333333",
  gray700: "#4A4A4A",
  gray600: "#666666",
  gray500: "#7A7A7A",
  gray400: "#999999",
  gray300: "#CFCFCF",
  gray200: "#E5E7EB", // Updated from #EEEEEE to match standard Tailwind gray-200
  gray100: "#F4F4F5", // Updated to match standard zinc-100
  gray50: "#F8F9FA",

  // =====================
  // BACKGROUNDS
  // =====================
  background: "#FFFFFF",
  btnBackground: "#f4dfda",
  surface: "#FAF7F6",
  pinkSoft: "#FDF9F8",
  card: "#FFFFFF",
  border: "#f4dfda",
  pinkBorder: "#F5EEEB",

  // =====================
  // TRENDING NOW COLORS
  // =====================
  trendingTitle: "#4B3253", // Dark purple
  trendingYellow: "#FFF6D9",
  trendingBlue: "#EAF5F8",
  trendingGreen: "#E6F3E1",
  trendingPink: "#FFF1F6",
  pinkAccent: "#EC6AA0",

  // =====================
  // EARRINGS BY STYLE COLORS
  // =====================
  earringGradients: {
    studs: ["#E8EBFF", "#F5F6FF"],
    drops: ["#FFEBEA", "#FFF6F5"],
    hoops: ["#E0F7F6", "#F2FEFD"],
    solitaire: ["#E6F4F1", "#F4FAF9"],
    gold22kt: ["#FFF3DF", "#FFF9EF"],
    pearls: ["#F9E8F8", "#FDF5FC"],
  },
  earringsButtonGradient: ["#DC74FE", "#8B50FE"],

  // =====================
  // TEXT
  // =====================
  textPrimary: "#1C1C1C",
  textSecondary: "#555555",
  textMuted: "#9CA3AF",
  textInverse: "#FFFFFF",

  // =====================
  // STATES
  // =====================
  success: "#4CAF50",
  successSoft: "#E6F4EA",
  greenSuccess: "#1BAA4B",
  successBorder: "#C8E6C9",

  error: "#D9534F",
  errorSoft: "#F9E3E2",

  warning: "#F0AD4E",
  warningSoft: "#FFF3E0",
  warningYellow: "#EAB308",
  warningOrange: "#B45309",
  warningLight: "#FFF9E6",
  warningBorder: "#FFF4D6",

  info: "#5B8DEF",
  infoSoft: "#EAF0FF",
  iconOutlline: "#b77767",

  // =====================
  // GRADIENTS (Luxury)
  // =====================
  gradientStart: "#F7E6E2",
  gradientMiddle: "#F1C7CF",
  gradientEnd: "#E8A9B8",

  // =====================
  // OVERLAY
  // =====================
  overlay: "rgba(0,0,0,0.4)",

  // =====================
  // CHECKOUT
  // =====================
  checkoutBg: "#FAF8F6",
  checkoutBorder: "#eee",
  checkoutCardBorder: "#EAEAEA",
  checkoutProductBorder: "#F0F0F0",
  checkoutTextDark: "#000",
  checkoutTextLight: "#fff",
  checkoutTextGray: "#666",
  checkoutTextGrayLight: "#999",
  checkoutTextGrayDark: "#333",
  checkoutIconOff: "#ccc",
  checkoutRadioActive: "#5D4037",
  checkoutShadow: "#5D4037",
  checkoutSummaryTitle: "#3F3351",
  checkoutProductBg: "#FAFAFA",
  checkoutProductImgBorder: "#EEEEEE",
  checkoutProductTitle: "#222",
  checkoutProductQty: "#777",
  checkoutProductPrice: "#111",
  checkoutDispatchBg: "#F8F8F8",
  checkoutDiscountText: "#27AE60",
  checkoutFooterBg: "#F2F5F8",
  checkoutFooterBorder: "#E5E5E5",
  checkoutViewSummary: "#B57D6A",
  checkoutPayBtn: "#5D4037",
  checkoutRazorpayTheme: "#0E6B6B",
  checkoutPrimarySoftBorder: "#D4C2BF",
  checkoutRadioHighlight: "rgba(93, 64, 55, 0.05)",
  checkoutCardGradient: ["#FFF0F3", "#FCE4EC"],

  // =====================
  // SCHEMES
  // =====================
  schemePrimary: "#5a413f",
  schemeGold: "#d4af37",
  schemeBgCard: "#fcfbf9",
  schemeBorder: "#f2ece9",
  schemeBrownDot: "#a68d85",
  schemeActiveBg: "#fdf8ec",
  schemeActiveBorder: "#f1dc9d",
  schemeActiveText: "#8a6d1c",
};

// =====================
// GLOBAL SIZES
// =====================
export const SIZES = {
  sectionTitle: 24,
  sectionTitleLineHeight: 32,
  sectionSubtitle: 14,
  sectionSubtitleLineHeight: 20,
  sectionWeight: Platform.OS === 'web' ? '700' : undefined,
  headingFont: Platform.OS === 'web' ? 'Abhaya Libre' : 'AbhayaLibre-Bold',
  headingColor: '#270F05',
  subtitleColor: '#000000',
};
