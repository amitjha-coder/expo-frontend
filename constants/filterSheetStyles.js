import { Platform } from "react-native";
import { COLORS } from "./colors";
import { TYPOGRAPHY } from "./typography";
import {
  DRAWER_BACKGROUND_STYLE,
  DRAWER_HEADER_STYLE,
  DRAWER_TITLE_STYLE,
  DRAWER_CLOSE_STYLE,
} from "./drawerStyles";

// Shared look for the two-pane filter sheet used on the category, search and
// image-search screens. Spread into each screen's StyleSheet.create() so the
// three sheets stay visually identical.

const HAIRLINE = "#EFEAE8";
const PANE_BG = "#F7F5F4";

export const FILTER_SHEET_STYLES = {
  filterSheetBg: DRAWER_BACKGROUND_STYLE,

  filterHeader: DRAWER_HEADER_STYLE,

  filterTitle: DRAWER_TITLE_STYLE,

  filterClose: DRAWER_CLOSE_STYLE,

  // ----- Left pane: filter groups -----
  leftPanel: {
    width: "38%",
    backgroundColor: PANE_BG,
  },

  leftItem: {
    minHeight: 54,
    paddingLeft: 18,
    paddingRight: 12,
    paddingVertical: 12,
    flexDirection: "row",
    alignItems: "center",
    borderBottomWidth: 1,
    borderBottomColor: HAIRLINE,
  },

  leftItemActive: {
    backgroundColor: COLORS.white,
  },

  leftItemIndicator: {
    position: "absolute",
    left: 0,
    top: 0,
    bottom: 0,
    width: 3,
    backgroundColor: COLORS.primary,
  },

  leftItemText: {
    ...TYPOGRAPHY.label,
    flex: 1,
    fontSize: 13,
    fontWeight: "500",
    color: COLORS.textSecondary,
  },

  leftItemTextActive: {
    fontWeight: "700",
    color: COLORS.textPrimary,
  },

  badge: {
    minWidth: 18,
    height: 18,
    paddingHorizontal: 5,
    borderRadius: 9,
    backgroundColor: COLORS.primary,
    alignItems: "center",
    justifyContent: "center",
    marginLeft: 6,
  },

  badgeText: { color: COLORS.white, fontSize: 10, fontWeight: "700" },

  // ----- Right pane: options -----
  rightPanel: {
    flex: 1,
    backgroundColor: COLORS.white,
    paddingLeft: 18,
    paddingRight: 20,
    paddingTop: 6,
  },

  optionRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: Platform.OS === "ios" ? 14 : 12,
  },

  checkbox: {
    width: 18,
    height: 18,
    borderRadius: 4,
    borderWidth: 1.5,
    borderColor: "#C9C3C1",
    backgroundColor: COLORS.white,
    alignItems: "center",
    justifyContent: "center",
  },

  checkboxChecked: {
    borderColor: COLORS.primary,
    backgroundColor: COLORS.primary,
  },

  optionText: {
    ...TYPOGRAPHY.body,
    flex: 1,
    marginLeft: 12,
    fontSize: 14,
    color: COLORS.textPrimary,
  },

  optionTextChecked: {
    fontWeight: "600",
    color: COLORS.primary,
  },

  count: {
    ...TYPOGRAPHY.bodySmall,
    marginLeft: 8,
    color: COLORS.textMuted,
  },

  // ----- Footer -----
  filterFooter: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingTop: 12,
    backgroundColor: COLORS.white,
    borderTopWidth: 1,
    borderTopColor: HAIRLINE,
    gap: 12,
  },

  clearBtn: {
    flex: 1,
    height: 48,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 6,
  },

  clearBtnText: {
    ...TYPOGRAPHY.label,
    fontSize: 13,
    fontWeight: "700",
    letterSpacing: 1,
    color: COLORS.textPrimary,
  },

  applyBtn: {
    flex: 1.4,
    height: 48,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 6,
    backgroundColor: COLORS.primary,
  },

  applyBtnText: {
    ...TYPOGRAPHY.label,
    fontSize: 13,
    fontWeight: "700",
    letterSpacing: 1,
    color: COLORS.white,
  },

  btnPressed: { opacity: 0.75 },
};
