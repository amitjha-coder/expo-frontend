import React, { forwardRef, useCallback, useImperativeHandle, useMemo, useRef, useState } from "react";
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View, Platform } from "react-native";
import { Image } from "expo-image";
import { BottomSheetBackdrop, BottomSheetModal, BottomSheetView } from "@gorhom/bottom-sheet";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { COLORS } from "@/constants/colors";
import {
  DRAWER_CONTAINER_STYLE,
  DRAWER_BACKDROP_STYLE,
  DRAWER_BACKGROUND_STYLE,
  DRAWER_WRAPPER_STYLE,
  DRAWER_HEADER_STYLE,
  DRAWER_TITLE_STYLE,
  DRAWER_CLOSE_STYLE,
} from "@/constants/drawerStyles";

const RemoveCartItemSheet = forwardRef(({ onRemove, onMoveToWishlist }, ref) => {
  const sheetRef = useRef(null);
  const [line, setLine] = useState(null);
  const [action, setAction] = useState(null);
  const insets = useSafeAreaInsets();

  useImperativeHandle(ref, () => ({
    present(item) {
      setLine(item);
      setAction(null);
      requestAnimationFrame(() => sheetRef.current?.present());
    },
    dismiss() {
      sheetRef.current?.dismiss();
    },
  }));

  const renderBackdrop = useCallback(
    (props) => (
      <BottomSheetBackdrop
        {...props}
        appearsOnIndex={0}
        disappearsOnIndex={-1}
        pressBehavior="close"
        style={[props.style, DRAWER_BACKDROP_STYLE]}
      />
    ),
    []
  );

  const runAction = async (type) => {
    if (!line || action) return;
    setAction(type);
    try {
      if (type === "remove") await onRemove(line);
      else await onMoveToWishlist(line);
      sheetRef.current?.dismiss();
    } finally {
      setAction(null);
    }
  };

  const product = line?.merchandise?.product;
  const variant = line?.merchandise;
  const size = variant?.selectedOptions?.find(o => o?.name?.toLowerCase() === "size")?.value;
  const color = variant?.selectedOptions?.find(o => o?.name?.toLowerCase() === "color")?.value || variant?.color;
  const image = variant?.image?.url || product?.featuredImage?.url;
  const price = Number(variant?.price?.amount || 0) * Number(line?.quantity || 1);
  const metaParts = [color, size ? `Size: ${size}` : null].filter(Boolean).join("  ·  ");

  return (
    <BottomSheetModal
      ref={sheetRef}
      enableDynamicSizing
      handleComponent={null}
      backdropComponent={renderBackdrop}
      containerStyle={DRAWER_CONTAINER_STYLE}
      backgroundStyle={styles.sheetBackground}
    >
      <BottomSheetView style={styles.sheetContainer}>
        <View style={styles.header}>
          <Text style={styles.heading}>Remove from Cart?</Text>
          <TouchableOpacity
            style={styles.closeBtn}
            hitSlop={8}
            accessibilityLabel="Close Drawer"
            onPress={() => sheetRef.current?.dismiss()}
            disabled={!!action}
          >
            <Ionicons name="close" size={18} color="#270F05" />
          </TouchableOpacity>
        </View>

        <View style={styles.bodyWrap}>
          <View style={styles.productRow}>
            <Image source={{ uri: image }} style={styles.image} contentFit="contain" />
            <View style={styles.details}>
              <Text style={styles.title} numberOfLines={2}>{product?.title}</Text>
              {!!variant?.sku && <Text style={styles.skuText} numberOfLines={1}>SKU: {variant.sku}</Text>}
              {!!metaParts && <Text style={styles.meta} numberOfLines={1}>{metaParts}</Text>}
              <Text style={styles.price}>₹{price.toLocaleString("en-IN")}</Text>
            </View>
          </View>
        </View>

        <View style={[styles.actionsFooter, { paddingBottom: Math.max(20, insets.bottom + 12) }]}>
          <TouchableOpacity
            style={styles.removeButton}
            onPress={() => runAction("remove")}
            disabled={!!action}
            activeOpacity={0.85}
          >
            {action === "remove" ? (
              <ActivityIndicator color="#594340" />
            ) : (
              <Text style={styles.removeText}>REMOVE</Text>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.wishlistButton}
            onPress={() => runAction("wishlist")}
            disabled={!!action}
            activeOpacity={0.85}
          >
            {action === "wishlist" ? (
              <ActivityIndicator color={COLORS.white} />
            ) : (
              <Text style={styles.wishlistText}>MOVE TO WISHLIST</Text>
            )}
          </TouchableOpacity>
        </View>
      </BottomSheetView>
    </BottomSheetModal>
  );
});

RemoveCartItemSheet.displayName = "RemoveCartItemSheet";

export default RemoveCartItemSheet;

const styles = StyleSheet.create({
  sheetBackground: { ...DRAWER_BACKGROUND_STYLE, backgroundColor: "#F8F8F8" },
  sheetContainer: {
    ...DRAWER_WRAPPER_STYLE,
    backgroundColor: "#F8F8F8",
    flex: 0,
  },
  header: { ...DRAWER_HEADER_STYLE, backgroundColor: "#FFFFFF", marginBottom: 0 },
  heading: DRAWER_TITLE_STYLE,
  closeBtn: DRAWER_CLOSE_STYLE,
  bodyWrap: { paddingHorizontal: 16, paddingVertical: 14 },
  productRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#EFEAE7",
    padding: 12,
  },
  image: { width: 80, height: 80, borderRadius: 10, backgroundColor: "#FAF8F6", marginRight: 12 },
  details: { flex: 1 },
  title: { fontFamily: "Figtree", fontSize: 14, fontWeight: "600", color: "#270F05", marginBottom: 3, lineHeight: 19 },
  skuText: { fontFamily: "Figtree", fontSize: 11, color: "#9A8F8A", marginBottom: 3 },
  meta: { fontFamily: "Figtree", fontSize: 12, color: "#6E5E59", marginBottom: 4 },
  price: { fontFamily: "Figtree", fontSize: 15, fontWeight: "700", color: "#270F05", marginTop: 2 },
  actionsFooter: {
    flexDirection: "row",
    gap: 10,
    paddingHorizontal: 16,
    paddingTop: 12,
    backgroundColor: "#FFFFFF",
    borderTopWidth: 1,
    borderTopColor: "#EEEEEE",
  },
  removeButton: {
    flex: 1,
    minHeight: 46,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#594340",
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  removeText: { fontFamily: "Figtree", color: "#594340", fontSize: 12.5, fontWeight: "600", letterSpacing: 0.6 },
  wishlistButton: {
    flex: 1.45,
    minHeight: 46,
    borderRadius: 12,
    backgroundColor: "#594340",
    alignItems: "center",
    justifyContent: "center",
  },
  wishlistText: { fontFamily: "Figtree", color: COLORS.white, fontSize: 12.5, fontWeight: "600", letterSpacing: 0.6 },
});
