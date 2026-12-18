import React, { memo, useEffect, useMemo, useState } from "react";
import {
  Platform,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
} from "react-native";
import { Image } from "expo-image";
import Ionicons from "@expo/vector-icons/Ionicons";
import { COLORS } from "@/constants/colors";
import { CART_TYPE, CART_INK } from "@/constants/cartType";
import { getDispatchInfo } from "@/lib/dispatch";
import { getColorKey, ColorDotGradient } from "@/components/QuickAddSheet";

const fs = (n) => (Platform.OS === "ios" ? n + 2 : n);

const SOCIAL_PROOF_AMPLIFY = {
  orders: 10,
  cart: 25,
  wishlist: 50,
};

const ICON_SRC = {
  orders: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/orders.png?v=1784271964",
  cart: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/cart_6fdf02a3-06a1-4db8-ab57-61f5f70d1acf.png?v=1784271963",
  wishlist: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/wishlist.png?v=1784271963",
};

const SOCIAL_BADGE_STYLES = {
  orders: { backgroundColor: "#FED5A9", color: "#E54C2C", label: "Ordered" },
  cart: { backgroundColor: "#E7D3F8", color: "#7926BC", label: "In Cart" },
  wishlist: { backgroundColor: "#FFE5E7", color: "#FF4A59", label: "Wishlisted" },
};

const formatSocialCount = (n) => {
  if (n >= 1000) {
    const k = n / 1000;
    const rounded = k >= 10 ? Math.round(k) : Math.round(k * 10) / 10;
    return `${String(rounded).replace(/\.0$/, "")}K+`;
  }
  return `${n}+`;
};

const buildDefaultDispatchText = (isAvailable) =>
  getDispatchInfo({ inStock: Boolean(isAvailable) }).shortText;

const CartItem = memo(
  ({
    image,
    title,
    sku,
    unitPrice = 0,
    comparePrice = 0,
    color,
    size,
    qty = 1,
    available,
    estDelivery,
    socialProof,
    onPress,
    onRemove,
    onMoveToWishlist,
    onEdit,
    onEditSize,
    onEditQty,
  }) => {
    const socialMetrics = useMemo(() => {
      if (!socialProof) return [];
      const list = [];
      if (socialProof.orders > 0) {
        list.push({ key: "orders", value: socialProof.orders * SOCIAL_PROOF_AMPLIFY.orders });
      }
      if (socialProof.addToCart > 0) {
        list.push({ key: "cart", value: socialProof.addToCart * SOCIAL_PROOF_AMPLIFY.cart });
      }
      if (socialProof.wishlist > 0) {
        list.push({ key: "wishlist", value: socialProof.wishlist * SOCIAL_PROOF_AMPLIFY.wishlist });
      }
      return list;
    }, [socialProof]);

    const [metricIdx, setMetricIdx] = useState(0);

    useEffect(() => {
      setMetricIdx(0);
    }, [socialMetrics.length]);

    useEffect(() => {
      if (socialMetrics.length <= 1) return;
      const timer = setInterval(() => {
        setMetricIdx((i) => (i + 1) % socialMetrics.length);
      }, 2600);
      return () => clearInterval(timer);
    }, [socialMetrics.length]);

    try {
      const numUnitPrice = Number(unitPrice) || 0;
      const numComparePrice = Number(comparePrice) || 0;
      const numQty = Number(qty) || 1;
      const total = numUnitPrice * numQty;
      const compareTotal = numComparePrice * numQty;

      const totalStr = Number.isFinite(total) ? total.toLocaleString("en-IN") : "0";
      const compareTotalStr = Number.isFinite(compareTotal) ? compareTotal.toLocaleString("en-IN") : "0";

      let discountPct = 0;
      if (numComparePrice > numUnitPrice && numComparePrice > 0) {
        discountPct = Math.round(((numComparePrice - numUnitPrice) / numComparePrice) * 100);
      }

      const imageSource = (typeof image === "object" && image && image.uri)
        ? image
        : (typeof image === "string" && image)
        ? { uri: image }
        : { uri: "https://placehold.co/100x100" };

      const safeTitle = typeof title === "string" ? title : (title ? String(title) : "Product");
      const safeSku = typeof sku === "string" ? sku : (sku ? String(sku) : "");
      const safeColor = typeof color === "string" && color.trim() !== "" && color.trim() !== "-" ? color.trim() : "";
      const safeSize = (typeof size === "string" || typeof size === "number") ? String(size) : "-";
      const showSize = Boolean(safeSize && safeSize.trim() !== "" && safeSize.trim() !== "-");

      const formatDispatchLine = (raw, isAvailable) => {
        const s = String(raw || "").trim();
        if (!s) {
          return buildDefaultDispatchText(isAvailable);
        }
        const cleaned = s
          .replace(/^(in stock|made to order)\s*[•·-]\s*/i, "")
          .replace(/^estimated\s+/i, "")
          .trim();
        if (!cleaned) return buildDefaultDispatchText(isAvailable);
        if (/^(dispatch|dispatches|order dispatches|ready)/i.test(cleaned)) {
          return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
        }
        if (/^by\b/i.test(cleaned)) {
          return `Dispatch ${cleaned}`;
        }
        return `Dispatch by ${cleaned}`;
      };

      const activeMetric = socialMetrics.length > 0 ? socialMetrics[metricIdx % socialMetrics.length] : null;
      const activeBadgeStyle = activeMetric ? SOCIAL_BADGE_STYLES[activeMetric.key] : null;

      const handleEdit = () => {
        if (onEdit) {
          onEdit();
        } else if (showSize && onEditSize) {
          onEditSize();
        } else if (onEditQty) {
          onEditQty();
        }
      };

      return (
        <View style={styles.itemContainer}>
          {/* Top Row: Image & Product Info */}
          <View style={styles.topRow}>
            <TouchableOpacity
              style={styles.imageBox}
              onPress={onPress}
              activeOpacity={0.85}
              accessibilityLabel={`View ${safeTitle}`}
            >
              <Image source={imageSource} style={styles.ringImage} contentFit="contain" />
              <View style={styles.stockBadge}>
                <Text style={[styles.stockBadgeText, available ? styles.stockBadgeInStock : styles.stockBadgeMto]}>
                  {available ? "In Stock" : "Made to Order"}
                </Text>
              </View>
              {activeMetric && activeBadgeStyle && (
                <View style={[styles.socialPill, { backgroundColor: activeBadgeStyle.backgroundColor }]}>
                  {ICON_SRC[activeMetric.key] ? (
                    <Image
                      source={{ uri: ICON_SRC[activeMetric.key] }}
                      style={styles.socialIcon}
                      contentFit="contain"
                    />
                  ) : null}
                  <Text style={[styles.socialPillText, { color: activeBadgeStyle.color }]} numberOfLines={1}>
                    {formatSocialCount(activeMetric.value)} {activeBadgeStyle.label}
                  </Text>
                </View>
              )}
            </TouchableOpacity>

            <View style={styles.infoCol}>
              <TouchableOpacity onPress={onPress} activeOpacity={0.7}>
                <Text style={styles.title} numberOfLines={1}>{safeTitle}</Text>
              </TouchableOpacity>

              {!!safeSku && (
                <Text style={styles.skuText} numberOfLines={1}>
                  SKU: {safeSku}
                </Text>
              )}

              <View style={styles.priceRow}>
                <Text style={styles.price}>₹{totalStr}</Text>
                {numComparePrice > numUnitPrice && (
                  <Text style={styles.comparePrice}>₹{compareTotalStr}</Text>
                )}
                {discountPct > 0 && (
                  <View style={styles.discountPill}>
                    <Text style={styles.discountText} numberOfLines={1}>{`${discountPct}% OFF`}</Text>
                  </View>
                )}
              </View>

              <Text style={[styles.attributeText, styles.metalInlineText]} numberOfLines={1}>
                {[
                  showSize ? `Size: ${safeSize}` : null,
                  `Qty: ${numQty}`,
                ]
                  .filter(Boolean)
                  .join("  ·  ")}
              </Text>
            </View>
          </View>

          <View style={styles.inlineSelectorsRow}>
            <View style={styles.metalLabelGroup}>
              {safeColor !== "-" && (
                <ColorDotGradient
                  colorKey={getColorKey(safeColor)}
                  style={styles.metalSwatchDot}
                />
              )}
              <Text style={styles.sizeQtyInlineText} numberOfLines={1}>
                {safeColor}
              </Text>
            </View>

            <View style={styles.actionsRightGroup}>
              <TouchableOpacity
                style={styles.editActionChip}
                onPress={handleEdit}
                activeOpacity={0.7}
                hitSlop={{ top: 6, bottom: 6, left: 4, right: 6 }}
                accessibilityLabel="Edit item"
              >
                <Ionicons name="create-outline" size={13.5} color="#5A413F" />
                <Text style={styles.editActionChipText}>Edit</Text>
              </TouchableOpacity>

              <Text style={styles.actionDivider}>|</Text>

              <TouchableOpacity
                style={styles.deleteActionChip}
                onPress={onRemove}
                activeOpacity={0.7}
                hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                accessibilityLabel="Remove item"
              >
                <Ionicons name="trash-outline" size={13} color="#8C5A4C" />
                <Text style={styles.deleteActionChipText}>Delete</Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Bottom Row: Dispatch Banner (Website Format, without stock prefix) */}
          <View style={[styles.dispatchBanner, available ? styles.dispatchBannerInStock : styles.dispatchBannerMto]}>
            <Ionicons
              name="car-outline"
              size={15}
              color={available ? "#15803D" : "#F59E0B"}
            />
            <Text
              style={[styles.dispatchText, available ? styles.dispatchTextInStock : styles.dispatchTextMto]}
              numberOfLines={1}
            >
              {formatDispatchLine(estDelivery, available)}
            </Text>
          </View>
        </View>
      );
    } catch (err) {
      console.error("[CartItem] Render error:", err);
      return null;
    }
  }
);

CartItem.displayName = "CartItem";

const styles = StyleSheet.create({
  itemContainer: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    paddingTop: 16,
    paddingHorizontal: 16,
    paddingBottom: 0,
    marginBottom: 12,
    overflow: "hidden",
    position: "relative",
  },
  removeCircleBtn: {
    position: "absolute",
    top: 12,
    right: 12,
    zIndex: 10,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: "#F5F5F5",
    alignItems: "center",
    justifyContent: "center",
  },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },
  imageBox: {
    width: 96,
    height: 96,
    borderRadius: 14,
    backgroundColor: "#FAFAFA",
    justifyContent: "center",
    alignItems: "center",
    flexShrink: 0,
    position: "relative",
    overflow: "hidden",
  },
  ringImage: {
    width: "100%",
    height: "100%",
    ...(Platform.OS === "web" ? { mixBlendMode: "multiply" } : {}),
  },
  socialPill: {
    position: "absolute",
    bottom: 4,
    left: 3,
    right: 3,
    borderRadius: 4,
    paddingHorizontal: 4,
    paddingVertical: 2,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 3.5,
  },
  socialIcon: {
    width: 11,
    height: 11,
  },
  socialPillText: {
    fontFamily: "Figtree",
    fontSize: fs(9),
    lineHeight: fs(12),
    fontWeight: "600",
    includeFontPadding: false,
  },
  stockBadge: {
    position: "absolute",
    top: 5,
    left: 5,
    backgroundColor: "#FFFFFF",
    borderRadius: 4,
    paddingHorizontal: 5,
    paddingVertical: 2.5,
  },
  stockBadgeText: {
    ...CART_TYPE.micro,
  },
  stockBadgeInStock: {
    color: CART_INK.success,
  },
  stockBadgeMto: {
    color: CART_INK.warning,
  },
  infoCol: {
    flex: 1,
    minWidth: 0,
    justifyContent: "center",
  },
  title: {
    ...CART_TYPE.title,
    marginBottom: 2,
  },
  skuText: {
    fontFamily: "Figtree",
    fontSize: 9,
    lineHeight: 13,
    fontWeight: "400",
    color: "#9A8F8A",
    marginTop: 0,
  },
  priceRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 5,
  },
  price: {
    ...CART_TYPE.price,
  },
  comparePrice: {
    ...CART_TYPE.priceStrike,
  },
  discountPill: {
    backgroundColor: "#E6F4EA",
    paddingVertical: 2.5,
    paddingHorizontal: 8,
    borderRadius: 6,
    alignItems: "center",
    justifyContent: "center",
  },
  discountText: {
    fontFamily: "Figtree",
    fontSize: fs(11),
    lineHeight: fs(14),
    fontWeight: "600",
    color: "#15803D",
    includeFontPadding: false,
  },
  infoDivider: {
    height: 1,
    backgroundColor: "rgba(234, 234, 234, 0.85)",
    marginTop: 14,
  },
  detailsRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    marginTop: 12,
  },
  attributesCol: {
    flex: 1,
    minWidth: 0,
    gap: 5,
  },
  attributeText: {
    ...CART_TYPE.metaValue,
  },
  metalInlineText: {
    marginTop: 6,
    color: CART_INK.secondary,
  },
  inlineSelectorsRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: "rgba(234, 234, 234, 0.85)",
  },
  metalLabelGroup: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    flexShrink: 1,
  },
  metalSwatchDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    borderWidth: 0.75,
    borderColor: "rgba(0,0,0,0.12)",
  },
  sizeQtyInlineText: {
    ...CART_TYPE.metaValue,
    color: CART_INK.secondary,
    flexShrink: 1,
  },
  actionsRightGroup: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flexShrink: 0,
  },
  editActionChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingVertical: 2,
  },
  editActionChipText: {
    fontFamily: "Figtree",
    fontSize: 12.5,
    fontWeight: "600",
    color: "#5A413F",
  },
  actionDivider: {
    fontFamily: "Figtree",
    fontSize: 12,
    color: "#D6CEC9",
  },
  deleteActionChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingVertical: 2,
  },
  deleteActionChipText: {
    fontFamily: "Figtree",
    fontSize: 12.5,
    fontWeight: "500",
    color: "#6E5E59",
  },
  attributeLabel: {
    ...CART_TYPE.meta,
  },
  sizeQtyLine: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
  },
  attributePipe: {
    ...CART_TYPE.meta,
    color: "#C4B8B4",
    marginHorizontal: 6,
  },
  stockLeftText: {
    ...CART_TYPE.meta,
    fontWeight: "500",
    color: CART_INK.success,
  },
  editLinkBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
    paddingVertical: 4,
    paddingHorizontal: 2,
  },
  editLinkText: {
    ...CART_TYPE.link,
  },
  dispatchBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 14,
    marginHorizontal: -16,
    paddingVertical: 10,
    paddingHorizontal: 16,
  },
  dispatchBannerInStock: {
    backgroundColor: "#E6F4EA",
  },
  dispatchBannerMto: {
    backgroundColor: "#FFFAEB",
  },
  dispatchText: {
    ...CART_TYPE.meta,
    fontWeight: "500",
    flex: 1,
  },
  dispatchTextInStock: {
    color: CART_INK.success,
  },
  dispatchTextMto: {
    color: CART_INK.warning,
  },
  dispatchBold: {
    fontWeight: "600",
  },
});

export default CartItem;
