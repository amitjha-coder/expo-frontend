import { Platform } from "react-native";

export const DRAWER_Z_INDEX = 99999;
export const DRAWER_BACKDROP_Z_INDEX = 99990;

export const DRAWER_CONTAINER_STYLE = {
  zIndex: DRAWER_Z_INDEX,
  elevation: DRAWER_Z_INDEX,
};

export const DRAWER_BACKDROP_STYLE = {
  zIndex: DRAWER_BACKDROP_Z_INDEX,
  elevation: DRAWER_BACKDROP_Z_INDEX,
};

export const DRAWER_BACKGROUND_STYLE = {
  backgroundColor: "#F8F8F8",
  borderTopLeftRadius: 24,
  borderTopRightRadius: 24,
  ...Platform.select({
    web: {
      maxWidth: 480,
      marginHorizontal: "auto",
      borderTopWidth: 1,
      borderLeftWidth: 1,
      borderRightWidth: 1,
      borderColor: "#EAE6E2",
      borderTopLeftRadius: 24,
      borderTopRightRadius: 24,
    },
  }),
};

export const DRAWER_WRAPPER_STYLE = {
  flex: 1,
  backgroundColor: "#F8F8F8",
  borderTopLeftRadius: 24,
  borderTopRightRadius: 24,
  overflow: "hidden",
};

export const DRAWER_HEADER_STYLE = {
  flexDirection: "row",
  justifyContent: "space-between",
  alignItems: "center",
  backgroundColor: "#FFFFFF",
  paddingHorizontal: 16,
  paddingTop: 16,
  paddingBottom: 14,
  marginBottom: 10,
  borderBottomWidth: 1,
  borderBottomColor: "#EFEAE7",
};

export const DRAWER_TITLE_STYLE = {
  fontFamily: "Figtree",
  fontSize: 17,
  lineHeight: 22,
  fontWeight: "600",
  color: "#270F05",
  letterSpacing: -0.2,
};

export const DRAWER_CLOSE_STYLE = {
  width: 34,
  height: 34,
  borderRadius: 17,
  backgroundColor: "#F5F1EF",
  alignItems: "center",
  justifyContent: "center",
};

