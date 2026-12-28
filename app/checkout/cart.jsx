import React, { useEffect, useState, memo, useRef, useMemo } from "react";
import {
  Platform, View, Dimensions,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Pressable,
  StatusBar
} from "react-native";
import { Image } from "expo-image";
import { getCartItemLeadTime, getDispatchInfo, getOrderDispatchFields, isCartItemInStock } from "@/lib/dispatch";
import { LinearGradient } from "expo-linear-gradient";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import Ionicons from "@expo/vector-icons/Ionicons";
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import FontAwesome5 from "@expo/vector-icons/FontAwesome5";
import AppHeader from "@/components/AppHeader";
import CheckoutHeader from "@/components/CheckoutHeader";
import { COLORS } from "@/constants/colors";
import { CART_TYPE, CART_INK } from "@/constants/cartType";
import { TYPOGRAPHY } from "@/constants/typography";
import EmptyCart from "@/components/EmptyCart";
import Shimmer from "@/components/Shimmer";
import { useSelector, useDispatch } from "react-redux";
import { openWhatsApp } from "@/utils/whatsapp";
import { router, useFocusEffect } from "expo-router";
import {
  API_BASE_URL,
  addToCartApi,
  fetchCartApi,
  fetchProduct,
  removeCartItemApi,
  fetchCustomerProfile,
  updateCartItemApi,
  ensureWishlistApi,
  fetchWishlistApi,
  getCartSessionId
} from "@/lib/api";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  setCartData,
  setVariantOverride,
  updateLineQuantity,
  applyCoupon,
  removeCoupon,
  applyPoints,
  removePoints,
  removeLineItem
} from "@/store/slices/cartSlice";
import { setWishlistData } from "@/store/slices/wishlistSlice";
import CouponSheet from "@/components/CouponSheet";
import { calculateCouponDiscount, isCouponApplicable, getItemOfferCategory, OFFER_CATEGORY } from "@/lib/coupons";
import FreeGiftReward from "@/components/FreeGiftReward";
import { isFreeGiftItem } from "@/lib/freeGifts";
import SizeSelectionSheet from "@/components/SizeSelectionSheet";
import QuantitySelectionSheet from "@/components/QuantitySelectionSheet";
import RemoveCartItemSheet from "@/components/RemoveCartItemSheet";
import QuickAddSheet from "@/components/QuickAddSheet";
import SmoothToggle from "@/components/SmoothToggle";
import CartItem from "@/components/CartItem";
import CartTabsBar from "@/components/CartTabsBar";

const CART_TABS = [
  { key: "items", label: "Items" },
  { key: "offers", label: "Coupons & Offers" },
  { key: "price", label: "Price Details" },
];
import { LoginBottomSheet } from "@/components/LoginBottomSheet";
import { logout } from "@/store/slices/authSlice";
import { Linking } from "react-native";
import Toast from "react-native-toast-message";
import {
  pushPageView,
  pushViewCart,
  trackCartUpdated,
  pushPromoClick,
  pushAddToWishlist,
  logBeginCheckout,
  logRemoveFromCart,
  trackContactUsClicked,
  getAppSource,
  mapCartLine,
} from "@/lib/analytics";

/* ===================================================== */
/* ================= HELPERS & CART ITEM =============== */
/* ===================================================== */

const fs = (n) => (Platform.OS === "ios" ? n + 2 : n);

/* Contact pills: website measurements, scaled so the row fits the phone width */
const CONTACT_ROW_WIDTH = 434; // website row width (3 pills + 2 gaps)
const CONTACT_SCALE = Math.min(
  1,
  (Dimensions.get("window").width - 32 /* section gutter */ - 24 /* card padding */) / CONTACT_ROW_WIDTH
);
const cs = (n) => Math.round(n * CONTACT_SCALE * 10) / 10;

const formatKarat = (raw) => {
  const s = String(raw ?? "").trim();
  if (!s) return "";
  const m = s.match(/^0*(\d{1,2})\s*k(?:t)?$/i);
  return m ? `${m[1]}KT` : s;
};

const formatMetal = (karat, color) => {
  const k = formatKarat(karat);
  const c = String(color ?? "").trim();
  if (!k) return c;
  if (!c) return k;
  if (c.toLowerCase().includes(k.toLowerCase())) return c;
  return `${k} ${c}`;
};

const inferMetalFromSku = (sku) => {
  const s = String(sku || "").toUpperCase();
  if (!s) return "";
  const m = s.match(/(\d{2})(YG|RG|WG|PT|SL)/);
  if (m) {
    const karat = `${parseInt(m[1], 10)}KT`;
    const colorMap = {
      YG: "Yellow Gold",
      RG: "Rose Gold",
      WG: "White Gold",
      PT: "Platinum",
      SL: "Silver",
    };
    return m[2] === "PT" ? "Platinum" : `${karat} ${colorMap[m[2]] || ""}`.trim();
  }
  if (s.includes("PT")) return "Platinum";
  return "";
};

const formatMetalWithSkuFallback = (karat, color, sku) => {
  const formatted = formatMetal(karat, color);
  if (formatted && /\d+\s*KT/i.test(formatted)) return formatted;
  const fromSku = inferMetalFromSku(sku);
  if (fromSku) {
    if (!formatted || formatted === "-") return fromSku;
    const karatMatch = fromSku.match(/^(\d+\s*KT)\b/i);
    if (karatMatch) return `${karatMatch[1]} ${formatted}`;
  }
  return formatted;
};

const getVariantOption = (variant, target) => {
  if (!variant) return "-";
  if (target === "color") {
    // Prefer variant.title metal or SKU-inferred metal when present so stale selectedOptions
    // from an older backend response never masks a newly selected gold color/karat.
    const skuMetal = inferMetalFromSku(variant.sku);
    if (skuMetal) return skuMetal;
    if (typeof variant.title === "string" && variant.title.trim()) {
      const parts = variant.title.split("/").map((p) => p.trim()).filter(Boolean);
      const metalPart = parts.find((p) => /\b(gold|platinum|silver)\b/i.test(p) || /^\d{1,2}\s*kt?\b/i.test(p));
      if (metalPart) return formatMetalWithSkuFallback(variant.karat, metalPart, variant.sku);
    }
  }
  const opts = variant.selectedOptions;
  if (Array.isArray(opts)) {
    const found = opts.find((o) => {
      const n = String(o?.name || "").toLowerCase();
      if (target === "color") return n === "color" || n === "metal";
      if (target === "size") return n === "size" || n === "ring size";
      return n === target.toLowerCase();
    });
    if (found && found.value !== undefined && found.value !== null && String(found.value).trim() !== "") {
      return target === "color"
        ? formatMetalWithSkuFallback(variant.karat, found.value, variant.sku)
        : String(found.value).trim();
    }
  } else if (opts && typeof opts === "object") {
    if (target === "color") {
      const val = opts.Color || opts.color || opts.Metal || opts.metal;
      if (val !== undefined && val !== null && String(val).trim() !== "") {
        return formatMetalWithSkuFallback(variant.karat, val, variant.sku);
      }
    }
    if (target === "size") {
      const val = opts.Size || opts.size || opts["Ring Size"] || opts["ring size"];
      if (val !== undefined && val !== null && String(val).trim() !== "") return String(val).trim();
    }
  }
  if (target === "color") {
    const direct = String(variant.color || variant.metal || "").trim();
    if (direct) return formatMetalWithSkuFallback(variant.karat, direct, variant.sku);
    if (typeof variant.title === "string" && variant.title.trim()) {
      const parts = variant.title.split("/").map((p) => p.trim()).filter(Boolean);
      const metalPart = parts.find((p) => /\b(gold|platinum|silver)\b/i.test(p) || /^\d{1,2}\s*kt?\b/i.test(p));
      if (metalPart) return formatMetalWithSkuFallback(variant.karat, metalPart, variant.sku);
    }
    const skuMetal = inferMetalFromSku(variant.sku);
    if (skuMetal) return skuMetal;
  }
  if (target === "size" && variant.size !== undefined && variant.size !== null && String(variant.size).trim() !== "") {
    return String(variant.size).trim();
  }
  return "-";
};

/* ===================================================== */
/* ================= CHECKOUT BUTTON =================== */
/* ===================================================== */

const CheckoutButton = ({ total, onViewSummary, onPressOrder }) => {
  const insets = useSafeAreaInsets();
  const safeTotal = Number(total) || 0;
  return (
    <View
      style={[
        styles.bottomBar,
        {
          paddingBottom:
            Platform.OS === "android"
              ? Math.max(20, insets.bottom + 12)
              : Math.max(16, insets.bottom + 8),
        },
      ]}
    >
      <View style={styles.bottomSideBySideRow}>
        <View style={styles.bottomPriceCol}>
          <Text style={styles.bottomTotal}>₹{safeTotal.toLocaleString("en-IN")}</Text>
          <TouchableOpacity
            onPress={onViewSummary}
            activeOpacity={0.7}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            accessibilityRole="button"
          >
            <Text style={styles.viewSummaryText}>View Order Summary</Text>
          </TouchableOpacity>
        </View>

        <TouchableOpacity
          activeOpacity={0.85}
          onPress={onPressOrder}
          style={[styles.placeOrderBtn, { flex: 1, maxWidth: 210 }]}
          accessibilityRole="button"
        >
          <Text style={styles.placeOrderText}>Place Order</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

/* ===================================================== */
/* ================= SKELETON ========================== */
/* ===================================================== */

// Loading placeholder that mirrors the current cart top to bottom: jump-link tab bar,
// CartItem cards, the unified offers card (coupon · insurance · coins rows), the order
// summary (savings banner at its bottom), the IGI | BIS trust strip, the contact card,
// and the sticky Place Order bar. Sizes come from the real styles, so nothing jumps.
const SkCard = ({ children, style }) => (
  <View style={[{ backgroundColor: "#FFFFFF", borderRadius: 16, marginHorizontal: 16, marginBottom: 12, overflow: "hidden" }, style]}>
    {children}
  </View>
);

const SK_DIVIDER = "#EFE8E4";

const CartSkeleton = () => {
  const insets = useSafeAreaInsets();
  return (
    <View style={{ backgroundColor: "#F8F8F8", flex: 1 }}>
      {/* CartTabsBar: white, 1px bottom border, 3 tabs (11 + 18 + 11) */}
      <View style={{ flexDirection: "row", backgroundColor: "#FFFFFF", borderBottomWidth: 1, borderBottomColor: "#EAEAEA", paddingHorizontal: 12 }}>
        {[44, 112, 86].map((w, i) => (
          <View key={i} style={{ flex: 1, alignItems: "center", justifyContent: "center", paddingVertical: 11 }}>
            <View style={{ height: 18, justifyContent: "center" }}>
              <Shimmer width={w} height={12} radius={6} />
            </View>
          </View>
        ))}
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingTop: 12, paddingBottom: 16 }}>
        {/* CartItem cards (styles.itemContainer) */}
        {[0, 1].map((i) => (
          <SkCard key={i} style={{ paddingTop: 16, paddingHorizontal: 16 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
              <Shimmer width={96} height={96} radius={14} delay={i * 120} />
              <View style={{ flex: 1, minWidth: 0 }}>
                {/* title (20 line, +2) · SKU (13 line) */}
                <View style={{ height: 20, marginBottom: 2, justifyContent: "center" }}>
                  <Shimmer width="85%" height={13} radius={6} delay={i * 120} />
                </View>
                <View style={{ height: 13, justifyContent: "center" }}>
                  <Shimmer width="48%" height={9} radius={4} delay={i * 120} />
                </View>
                {/* price row (marginTop 5, 22 line): price · struck · % OFF pill */}
                <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginTop: 5, height: 22 }}>
                  <Shimmer width={74} height={15} radius={6} delay={i * 120} />
                  <Shimmer width={50} height={11} radius={5} delay={i * 120} />
                  <Shimmer width={56} height={19} radius={6} delay={i * 120} />
                </View>
                {/* Size · Qty (marginTop 6, 16 line) */}
                <View style={{ height: 16, marginTop: 6, justifyContent: "center" }}>
                  <Shimmer width="52%" height={11} radius={5} delay={i * 120} />
                </View>
              </View>
            </View>
            {/* metal + Edit | Delete row (marginTop 12, paddingTop 10, hairline) */}
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
                marginTop: 12,
                paddingTop: 10,
                borderTopWidth: 1,
                borderTopColor: "rgba(234, 234, 234, 0.85)",
              }}
            >
              <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                <Shimmer width={12} height={12} radius={6} delay={i * 120} />
                <Shimmer width={112} height={11} radius={5} delay={i * 120} />
              </View>
              <Shimmer width={104} height={12} radius={6} delay={i * 120} />
            </View>
            {/* dispatch strip, edge to edge (marginTop 14, 10 + 16 + 10) */}
            <Shimmer height={36} radius={0} delay={i * 120} style={{ marginTop: 14, marginHorizontal: -16 }} />
          </SkCard>
        ))}

        {/* Unified offers card: coupon · insurance · coins (savingsRow 14 / 16, 40 icon) */}
        <SkCard>
          {[0, 1, 2].map((i) => (
            <View key={i}>
              {i > 0 && <View style={{ height: 1, backgroundColor: SK_DIVIDER, marginHorizontal: 16 }} />}
              <View style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingVertical: 14 }}>
                <Shimmer width={40} height={40} radius={12} />
                <View style={{ flex: 1, gap: 6 }}>
                  <Shimmer width={[176, 116, 104][i]} height={13} radius={6} />
                  <Shimmer width={[184, 150, 160][i]} height={11} radius={5} />
                </View>
                {i === 0 && <Shimmer width={28} height={28} radius={14} />}
                {i === 1 && <Shimmer width={44} height={24} radius={12} />}
                {i === 2 && <Shimmer width={62} height={32} radius={8} />}
              </View>
            </View>
          ))}
        </SkCard>

        {/* Order summary (summaryBody padding 16, gap 11): heading, 4 rows, divider,
            Grand Total, then the green savings banner at the bottom. */}
        <SkCard>
          <View style={{ padding: 16, gap: 11 }}>
            <View style={{ height: 22, justifyContent: "center" }}>
              <Shimmer width={130} height={17} radius={6} />
            </View>
            {[60, 56, 66, 116].map((w, i) => (
              <View key={i} style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", height: 18 }}>
                <Shimmer width={w} height={12} radius={6} />
                <Shimmer width={i === 3 ? 86 : 70} height={12} radius={6} />
              </View>
            ))}
            <View style={{ height: 1, backgroundColor: SK_DIVIDER, marginVertical: 4 }} />
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingTop: 2, height: 22 }}>
              <Shimmer width={96} height={15} radius={6} />
              <Shimmer width={88} height={15} radius={6} />
            </View>
            <Shimmer height={36} radius={10} style={{ marginTop: 4 }} />
          </View>
        </SkCard>

        {/* Trust strip: IGI | BIS (marginTop 16) */}
        <SkCard style={{ flexDirection: "row", alignItems: "center", paddingVertical: 12, marginTop: 16 }}>
          {[0, 1].map((i) => (
            <React.Fragment key={i}>
              {i === 1 && <View style={{ width: 1, height: 20, backgroundColor: SK_DIVIDER }} />}
              <View style={{ flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 }}>
                <Shimmer width={22} height={22} radius={11} />
                <Shimmer width={92} height={12} radius={6} />
              </View>
            </React.Fragment>
          ))}
        </SkCard>

        {/* Contact card: overline + Call / Whatsapp / Chat pills */}
        <SkCard style={{ paddingHorizontal: 12, paddingVertical: 24, alignItems: "center" }}>
          <View style={{ height: 16, justifyContent: "center", marginBottom: 16 }}>
            <Shimmer width={190} height={11} radius={5} />
          </View>
          <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "center", columnGap: 10, rowGap: 8 }}>
            {[78, 108, 78].map((w, i) => (
              <Shimmer key={i} width={w} height={cs(49)} radius={cs(24.5)} />
            ))}
          </View>
        </SkCard>
      </ScrollView>

      {/* Sticky Place Order bar (styles.bottomBar): total + "View Order Summary" | CTA */}
      <View
        style={[
          styles.bottomBar,
          { paddingBottom: Platform.OS === "android" ? Math.max(20, insets.bottom + 12) : Math.max(16, insets.bottom + 8) },
        ]}
      >
        <View style={styles.bottomSideBySideRow}>
          <View style={[styles.bottomPriceCol, { gap: 6 }]}>
            <Shimmer width={104} height={20} radius={6} />
            <Shimmer width={124} height={12} radius={6} />
          </View>
          <Shimmer height={46} radius={12} style={{ flex: 1, maxWidth: 210 }} />
        </View>
      </View>
    </View>
  );
};

/* ===================================================== */
/* ================= MAIN SCREEN ======================= */
/* ===================================================== */

const INSURANCE_VARIANT_ID = "gid://shopify/ProductVariant/47709366026458";
const isInsuranceLine = (line) => {
  const vid = String(line?.merchandise?.id || line?.variantId || "");
  return vid.includes("47709366026458");
};

const ShoppingBagScreen = () => {
  const dispatch = useDispatch();
  const lastItemPressTime = useRef(0);
  const cartId = useSelector((s) => s.cart.cartId);
  const cartItems = useSelector((s) => s.cart.items) || [];
  const totalQty = useSelector((s) => s.cart.totalQty) || 0;
  const wishlistCount = useSelector((s) => s.wishlist?.totalCount || s.wishlist?.items?.length || 0);
  const coupon = useSelector((s) => s.cart.coupon);
  const nectorPoints = useSelector((s) => s.cart.nectorPoints);
  const user = useSelector((state) => state.auth?.user);
  const userToken = useSelector((state) => state.auth?.accessToken);
  const [sessionId, setSessionId] = useState(null);
  // Bumped on every remove. A cart fetch that started before a remove must not overwrite
  // the newer state (it would show the deleted item again).
  const cartMutationSeqRef = useRef(0);

  useFocusEffect(
    React.useCallback(() => {
      const loadCart = async () => {
        try {
          const seq = cartMutationSeqRef.current;
          const sid = await getCartSessionId();
          setSessionId(sid);
          const userId = user?.id;
          if (sid || userId) {
            const data = await fetchCartApi({ userId, sessionId: sid });
            if (seq === cartMutationSeqRef.current) dispatch(setCartData(data));
          }
        } catch (error) {
          console.warn("Failed to fetch cart on focus:", error?.message || error);
        }
      };
      loadCart();
    }, [user?.id, dispatch])
  );

  const [loading, setLoading] = useState(true);
  const couponRef = useRef(null);
  const sizeRef = useRef(null);
  const qtyRef = useRef(null);
  const removeRef = useRef(null);
  const customizeRef = useRef(null);
  const loginSheetRef = useRef(null);
  const scrollRef = useRef(null);
  const itemsYRef = useRef(0);
  const offersYRef = useRef(0);
  const summaryYRef = useRef(0);
  const isTabScrollingRef = useRef(false);
  const tabScrollTimerRef = useRef(null);
  const tabScrollTargetYRef = useRef(0);
  const [activeCartTab, setActiveCartTab] = useState("items");
  const [editingLine, setEditingLine] = useState(null);
  const [customizingLine, setCustomizingLine] = useState(null);

  const [pointsData, setPointsData] = useState(null);
  const [loadingPoints, setLoadingPoints] = useState(false);
  const [socialProof, setSocialProof] = useState({});
  const [resolvedVariantImages, setResolvedVariantImages] = useState({});
  const fetchedHandlesRef = useRef(new Set());

  useEffect(() => {
    let active = true;
    const normalizeVid = (id) => String(id || "").replace(/.*ProductVariant\//i, "").trim();
    cartItems.forEach(async (line) => {
      const handle = line?.merchandise?.product?.handle;
      const vid = normalizeVid(line?.merchandise?.id);
      if (!handle || !vid || fetchedHandlesRef.current.has(`${handle}_${vid}`)) return;
      fetchedHandlesRef.current.add(`${handle}_${vid}`);
      try {
        const res = await fetchProduct(handle);
        const prod = res?.product || res?.data?.product || res;
        const variants = prod?.variants?.edges?.map((e) => e.node) || prod?.variants?.nodes || prod?.variants || [];
        const matched = variants.find((v) => normalizeVid(v?.id) === vid);
        const img = matched?.image?.url || matched?.image;
        if (active && img && typeof img === "string") {
          setResolvedVariantImages((prev) => (prev[vid] === img ? prev : { ...prev, [vid]: img }));
          dispatch(setVariantOverride({ variantId: vid, image: img }));
        }
      } catch (e) {}
    });
    return () => {
      active = false;
    };
  }, [cartItems, dispatch]);

  const extractProductNumericId = (line) => {
    const raw = line?.merchandise?.product?.id || line?.productId || "";
    const match = String(raw).match(/\d+/g);
    return match ? match[match.length - 1] : "";
  };

  const proofKey = useMemo(() => {
    return cartItems
      .filter((line) => line && line.merchandise && !isInsuranceLine(line) && !isFreeGiftItem(line))
      .map(extractProductNumericId)
      .filter(Boolean)
      .join(",");
  }, [cartItems]);

  useEffect(() => {
    if (!proofKey) return;
    let active = true;
    const fetchSocialProof = async () => {
      try {
        let res = await fetch(`${API_BASE_URL}/api/products/social-proof`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ productIds: proofKey.split(",") }),
        });
        if (!res.ok && res.status === 404) {
          res = await fetch(`${API_BASE_URL}/api/product/social-proof`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ productIds: proofKey.split(",") }),
          });
        }
        if (res.ok) {
          const data = await res.json();
          if (active && data?.counts) setSocialProof(data.counts);
        }
      } catch (e) {
        // graceful: app-only fallback (no badge shown)
      }
    };
    fetchSocialProof();
    return () => {
      active = false;
    };
  }, [proofKey]);

  /* ================= LOAD CART ================= */
  const loadCart = async () => {
    try {
      const seq = cartMutationSeqRef.current;
      const sid = await getCartSessionId();
      setSessionId(sid);
      const cart = await fetchCartApi({ userId: user?.id, sessionId: sid });
      if (seq === cartMutationSeqRef.current) dispatch(setCartData(cart));
    } catch (err) {
      console.log("Cart load failed", err);
    }
    setLoading(false);
  };

  useEffect(() => {
    loadCart();
  }, [user?.id]);

  useEffect(() => {
    pushPageView({
      page_name: "Cart",
      location_id: "cart",
      source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
    });
  }, []);

  const subtotal = cartItems.reduce((acc, line) => {
    if (isFreeGiftItem(line)) return acc;
    const price = Number(line?.merchandise?.price?.amount ?? line?.merchandise?.price) || 0;
    return acc + price * (Number(line.quantity) || 1);
  }, 0);

  const diamondTotal = useMemo(() => {
    return cartItems
      .filter((line) => {
        if (isInsuranceLine(line)) return false;
        if (isFreeGiftItem(line)) return false;
        return true;
      })
      .reduce((acc, line) => {
        const price = Number(line?.merchandise?.price?.amount ?? line?.price ?? line?.finalPrice) || 0;
        const lineTotal = price * (Number(line.quantity) || 1);
        if (getItemOfferCategory(line) === OFFER_CATEGORY.DIAMOND) {
          return acc + lineTotal;
        }
        return acc;
      }, 0);
  }, [cartItems]);

  /* ================= FETCH NECTOR POINTS ================= */
  useEffect(() => {
    const fetchPoints = async () => {
      if (!user?.id) return;
      try {
        setLoadingPoints(true);
        const data = await fetch(`${API_BASE_URL}/api/customer/nector-checkout`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            userId: user.id,
            amount: Math.max(subtotal || 0, 1)
          })
        }).then(res => res.json());

        const points = data?.data || data;
        const statusCode = data?.meta?.code || data?.status || 200;

        if (statusCode === 200 || points?.points_balance !== undefined) {
          setPointsData(points);
        }
      } catch (e) {
        console.error("Error fetching nector points:", e);
      } finally {
        setLoadingPoints(false);
      }
    };

    // Only fetch points once per session after subtotal is calculated
    if (subtotal > 0 && !pointsData) {
      fetchPoints();
    }
  }, [user?.id, subtotal, pointsData]);

  const hasDiamondJewellery = React.useMemo(() => {
    return cartItems.reduce((acc, item) => {
      const type = (item?.merchandise?.product?.productType || "").toLowerCase();
      const productTitle = (item?.merchandise?.product?.title || "").toLowerCase();
      const variantTitle = (item?.merchandise?.title || "").toLowerCase();
      const hasDiamondCharges = !!item.diamondCharges;

      const isDiamond = type.includes("diamond") || productTitle.includes("diamond") || variantTitle.includes("diamond") ||
        type.includes("solitaire") || productTitle.includes("solitaire") || variantTitle.includes("solitaire") ||
        type.includes("gemstone") || productTitle.includes("gemstone") || variantTitle.includes("gemstone") ||
        hasDiamondCharges;

      const variantId = item?.merchandise?.id;
      const isGoldCoin = variantId === "gid://shopify/ProductVariant/47661824082138"; // True Gold Coin ID
      const isInsurance = variantId === "gid://shopify/ProductVariant/47709366026458"; // Insurance ID

      if (isDiamond && !isGoldCoin && !isInsurance) {
        return acc + (Number(item?.merchandise?.price?.amount || 0) * Number(item.quantity || 1));
      }
      return acc;
    }, 0) > 0;
  }, [cartItems]);

  const handleApplyPoints = () => {
    if (!hasDiamondJewellery) {
      Toast.show({ type: 'info', text1: "Loyalty points can only be applied to Diamond Jewellery." });
      return;
    }

    if (!pointsData?.promotions?.[0]) {
      Toast.show({ type: 'info', text1: "No available promotions to apply" });
      return;
    }

    if (coupon) {
      dispatch(removeCoupon());
      Toast.show({ type: 'info', text1: "Coupon removed. Only one discount applies." });
    }

    const promotion = pointsData.promotions[0];
    dispatch(applyPoints({
      id: promotion.id || `nector_${Date.now()}`,
      coin_value: promotion.coin_value,
      fiat_value: promotion.fiat_value,
      points_label: pointsData.points_label || "Lucira Coins"
    }));

    pushPromoClick({
      creative_name: "Cart Apply Loyalty Points",
      promo_id: String(promotion.id || "nector_points"),
      promo_name: pointsData.points_label || "Lucira Coins",
      location_id: "cart",
      source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
    });

    Toast.show({
      type: 'success',
      text1: "Coins applied",
      text2: `₹${Number(promotion.fiat_value || 0).toLocaleString("en-IN")} off using ${Number(promotion.coin_value || 0).toLocaleString("en-IN")} Lucira Coins`
    });
  };

  /* ================= UPDATE QTY ================= */
  const handleUpdate = async (line) => {
    const { id: lineId, quantity } = line;
    if (quantity < 1) return;

    const seq = ++cartMutationSeqRef.current;
    dispatch(updateLineQuantity({ lineId, quantity }));

    try {
      const sessionId = await getCartSessionId();
      const currentInStock = line._oldInStock !== undefined ? line._oldInStock : line.inStock;
      let cart = await updateCartItemApi({ userId: user?.id, sessionId, currentVariantId: line.merchandise.id, quantity, inStock: line.inStock, currentInStock });

      if (seq === cartMutationSeqRef.current) dispatch(setCartData(cart));
    } catch (err) {
      console.log("Update failed");
    }
  };

  const handleRemove = async (line) => {
    logRemoveFromCart(mapCartLine(line));
    const seq = ++cartMutationSeqRef.current;
    dispatch(removeLineItem(line.id));
    let sid = null;
    try {
      sid = await getCartSessionId();
      const cart = await removeCartItemApi({
        userId: user?.id,
        sessionId: sid,
        variantId: line.merchandise.id,
        inStock: line.inStock,
        lineId: line.id,
      });
      if (seq === cartMutationSeqRef.current) dispatch(setCartData(cart));
    } catch (err) {
      console.log("Remove failed", err?.message || err);
      Toast.show({ type: "error", text1: "Could not remove item", text2: "Please try again." });
      // Restore the real server cart so the UI never shows a removal that didn't happen.
      try {
        const fresh = await fetchCartApi({ userId: user?.id, sessionId: sid || (await getCartSessionId()) });
        if (seq === cartMutationSeqRef.current) dispatch(setCartData(fresh));
      } catch (_e) {
        // keep optimistic state if offline
      }
    }
  };

  const handleMoveToWishlist = async (line) => {
    try {
      const productId = line?.merchandise?.product?.id;
      const variantId = line?.merchandise?.id;
      const variant = line?.merchandise;
      const product = variant?.product;
      const userId = user?.id || await AsyncStorage.getItem("userId");
      const colorVal = getVariantOption(variant, "color");
      const sizeVal = getVariantOption(variant, "size");
      const color = colorVal !== "-" ? colorVal : "";
      const size = sizeVal !== "-" ? sizeVal : "";

      await ensureWishlistApi({
        userId,
        sessionId,
        productId,
        variantId,
        metadata: {
          handle: product.handle,
          title: product.title,
          image: variant.image?.url || product.featuredImage?.url,
          price: variant.price?.amount,
          compareAtPrice: variant.compareAtPrice?.amount,
          sku: variant.sku,
          variantTitle: variant.title,
          inStock: product.inStock,
          color,
          size
        }
      });

      const wishlist = await fetchWishlistApi({ userId, sessionId });
      dispatch(setWishlistData(wishlist));

      pushAddToWishlist({
        id: productId || variantId,
        variantId,
        sku: variant?.sku || "",
        category: product?.productType || "",
        title: product?.title || variant?.title || "Wishlist Item",
        price: Number(variant?.price?.amount || 0),
        comparePrice: Number(variant?.compareAtPrice?.amount || 0),
        handle: product?.handle || "",
        image: variant?.image?.url || product?.featuredImage?.url || "",
        source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
      });

      // 2. Remove from cart
      await handleRemove(line);
    } catch (err) {
      console.log("Move to wishlist failed", err);
    }
  };

  const handleItemPress = (line) => {
    const now = Date.now();
    if (now - lastItemPressTime.current < 800) return;
    lastItemPressTime.current = now;

    const handle = line?.merchandise?.product?.handle;
    const color = getVariantOption(line?.merchandise, "color");
    const size = getVariantOption(line?.merchandise, "size");

    router.push({
      pathname: `/products/${handle}`,
      params: {
        color: color !== "-" ? color : undefined,
        initialSize: size !== "-" ? size : undefined,
        fromCart: true,
        initialVariantId: line?.merchandise?.id,
        lineId: line?.id
      }
    });
  };

  const handleSizeChange = (newSize, newVariant) => {
    if (!editingLine) return;
    const { id: lineId, merchandise, inStock } = editingLine;
    const quantity = editingLine.quantity;

    // Call API to update size
    (async () => {
      const seq = ++cartMutationSeqRef.current;
      try {
        const sessionId = await getCartSessionId();

        const stockValue = newVariant?.inStock ?? newVariant?.availableForSale;
        const isNewVariantInStock = stockValue === true || stockValue === "true" || stockValue === 1 || stockValue === "1";
        const targetInStock = isNewVariantInStock && quantity === 1;

        const cart = await updateCartItemApi({
          userId: user?.id,
          sessionId,
          currentVariantId: merchandise.id,
          nextVariantId: newVariant?.id,
          size: newSize,
          price: newVariant?.price || merchandise.price?.amount,
          finalPrice: newVariant?.price || merchandise.price?.amount,
          inStock: targetInStock,
          ...getOrderDispatchFields({ inStock: targetInStock, leadTime: getCartItemLeadTime(editingLine) }),
          currentInStock: inStock,
          sku: newVariant?.sku,
          variantTitle: newVariant?.title,
          goldWeight: newVariant?.goldWeight,
          diamondTotalPcs: newVariant?.diamondTotalPcs,
          diamondCarat: newVariant?.diamondCarat,
          quantity
        });
        if (seq === cartMutationSeqRef.current) dispatch(setCartData(cart));
      } catch (err) {
        console.log("Size update failed", err);
      }
    })();
  };

  const handleQtyChange = async (newQty) => {
    if (!editingLine) return;
    const nextQty = Math.max(1, Number(newQty || 1));
    const wasInStock = editingLine.inStock === true || editingLine.inStock === "true";

    if (wasInStock && nextQty > 1) {
      const seq = ++cartMutationSeqRef.current;
      try {
        const sid = await getCartSessionId();
        const variant = editingLine?.merchandise || {};
        const productObj = variant?.product || {};
        const unitPrice = Number(variant?.price?.amount || variant?.price || 0);
        const comparePrice = Number(
          variant?.compareAtPrice?.amount ||
          variant?.comparePrice?.amount ||
          variant?.compareAtPrice ||
          variant?.comparePrice ||
          0
        );
        const cart = await addToCartApi({
          userId: user?.id,
          sessionId: sid,
          product: {
            variantId: variant.id,
            productId: productObj?.id,
            quantity: nextQty - 1,
            price: unitPrice,
            finalPrice: unitPrice,
            compareAtPrice: comparePrice,
            comparePrice: comparePrice,
            title: productObj?.title || variant?.title || "Product",
            variantTitle: variant?.title || "",
            sku: variant?.sku || "",
            inStock: false,
            ...getOrderDispatchFields({ inStock: false, leadTime: getCartItemLeadTime(editingLine) }),
            handle: productObj?.handle || "",
            image: variant?.image?.url || variant?.image || "",
            color: getVariantOption(variant, "color"),
            size: getVariantOption(variant, "size"),
            fromCart: false,
          },
        });
        if (seq === cartMutationSeqRef.current) dispatch(setCartData(cart));
      } catch (err) {
        console.log("Split MTO add failed", err);
      }
      return;
    }

    handleUpdate({ ...editingLine, quantity: nextQty, inStock: wasInStock, _oldInStock: editingLine.inStock });
  };

  const buildCouponPayloadItems = (items = cartItems) =>
    (items || []).map((line) => ({
      id: line?.merchandise?.id,
      variantId: line?.merchandise?.id,
      productId: line?.merchandise?.product?.id,
      shopifyId: line?.merchandise?.product?.id,
      price: Number(line?.merchandise?.price?.amount || 0),
      quantity: Number(line?.quantity || 1),
      handle: line?.merchandise?.product?.handle,
      title: line?.merchandise?.product?.title,
      type: line?.merchandise?.product?.productType || line?.merchandise?.product?.type,
      category: line?.merchandise?.product?.productType || line?.merchandise?.product?.type,
      tags: line?.merchandise?.product?.tags || line?.tags || [],
      properties: line?.properties || line?.customAttributes || {},
      diamondTotalPcs: line?.diamondTotalPcs || 0,
      diamondCharges: line?.diamondCharges || 0,
      makingCharges: line?.makingCharges || 0,
      merchandise: line?.merchandise
    }));

  const handleApplyCoupon = async (code) => {
    const normalizedCode = String(code || "").trim();

    if (!normalizedCode) {
      Toast.show({
        type: "error",
        text1: "Coupon required",
        text2: "Please enter a coupon code"
      });
      return false;
    }

    if (!cartItems.length) {
      Toast.show({
        type: "error",
        text1: "Cart is empty",
        text2: "Add items before applying a coupon"
      });
      return false;
    }

    try {
      const payloadItems = buildCouponPayloadItems();

      const response = await fetch(`${API_BASE_URL}/api/cart/coupon/validate`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-platform": "mobile"
        },
        body: JSON.stringify({
          couponCode: normalizedCode,
          items: payloadItems,
          platform: "mobile"
        })
      });

      const data = await response.json();
      if (response.ok) {
        if (nectorPoints) {
          dispatch(removePoints());
        }
        // If a free gift was applied, remove it because gifts and coupons are mutually exclusive
        const appliedGift = cartItems.find((item) => isFreeGiftItem(item));
        if (appliedGift) {
          const vId = appliedGift.variantId || appliedGift.merchandise?.id;
          removeCartItemApi({ userId: user?.id, sessionId, variantId: vId, inStock: true })
            .then(() => loadCart())
            .catch(() => {});
          Toast.show({
            type: "info",
            text1: "Free Gift Removed",
            text2: "Cannot be combined with an applied coupon."
          });
        }
        dispatch(applyCoupon(data));
        pushPromoClick({
          creative_name: "Cart Apply Coupon",
          promo_id: normalizedCode,
          promo_name: normalizedCode,
          location_id: "cart",
          source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
        });
        Toast.show({
          type: "success",
          text1: "Coupon applied",
          text2: `${data.code} applied successfully`
        });
        return true;
      } else {
        Toast.show({
          type: "error",
          text1: "Coupon not applied",
          text2: data?.error || data?.message || "Invalid coupon"
        });
        return false;
      }
    } catch (err) {
      console.error("Coupon apply failed", err);
      Toast.show({
        type: "error",
        text1: "Coupon failed",
        text2: "Failed to apply coupon"
      });
      return false;
    }
  };

  const insuranceItem = cartItems.find(item => isInsuranceLine(item));

  const handleInsuranceAdd = async () => {
    const seq = ++cartMutationSeqRef.current;
    try {
      await AsyncStorage.removeItem("insuranceRemoved");
      const sessionId = await getCartSessionId();
      const productTotalQty = cartItems
        .filter(line => !isInsuranceLine(line))
        .reduce((sum, line) => sum + line.quantity, 0);

      const cart = await fetch(`${API_BASE_URL}/api/cart/add`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: user?.id,
          sessionId,
          product: {
            variantId: INSURANCE_VARIANT_ID,
            quantity: Math.max(productTotalQty, 1),
            price: 1,
            title: "Insurance",
            variantTitle: "Shipping Protection",
            image: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/story-ring.jpg",
            inStock: true,
            order_source: Platform.OS === 'ios' ? 'ios' : Platform.OS === 'android' ? 'android' : 'web',
            orderSource: Platform.OS === 'ios' ? 'ios' : Platform.OS === 'android' ? 'android' : 'web',
          },
          order_source: Platform.OS === 'ios' ? 'ios' : Platform.OS === 'android' ? 'android' : 'web',
          orderSource: Platform.OS === 'ios' ? 'ios' : Platform.OS === 'android' ? 'android' : 'web',
        })
      }).then(res => res.json());
      if (seq === cartMutationSeqRef.current) dispatch(setCartData(cart));
    } catch (err) { }
  };

  const handleInsuranceRemove = async () => {
    const seq = ++cartMutationSeqRef.current;
    try {
      await AsyncStorage.setItem("insuranceRemoved", "true");
      const sessionId = await getCartSessionId();
      const cart = await removeCartItemApi({ userId: user?.id, sessionId, variantId: INSURANCE_VARIANT_ID });
      if (seq === cartMutationSeqRef.current) dispatch(setCartData(cart));
    } catch (err) { }
  };

  // Flip the insurance switch immediately (optimistic), then sync with the server.
  // If the request fails the cart is unchanged, so the switch slides back on its own.
  const [insuranceOptimistic, setInsuranceOptimistic] = useState(null);
  const insuranceBusyRef = useRef(false);
  const handleInsuranceToggle = async (currentlyOn) => {
    if (insuranceBusyRef.current) return;
    insuranceBusyRef.current = true;
    setInsuranceOptimistic(!currentlyOn);
    try {
      if (currentlyOn) await handleInsuranceRemove();
      else await handleInsuranceAdd();
    } finally {
      insuranceBusyRef.current = false;
      setInsuranceOptimistic(null);
    }
  };

  const openContact = (type) => {
    pushPromoClick({
      creative_name: `Cart Help ${type}`,
      promo_id: `cart_contact_${type}`,
      promo_name: `Cart Contact ${type}`,
      location_id: "cart",
      source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
    });
    const optionLabel = type === "call" ? "Call" : type === "whatsapp" ? "WhatsApp" : "Email";
    trackContactUsClicked(optionLabel);
    if (type === 'call') Linking.openURL('tel:+919004436052');
    if (type === 'whatsapp') {
      const firstCartItem = cartItems.find((line) => !isInsuranceLine(line) && !isFreeGiftItem(line));
      const firstProductTitle = String(
        firstCartItem?.title ||
        firstCartItem?.merchandise?.product?.title ||
        ""
      ).trim();
      const message = firstProductTitle
        ? `Hi, I'm on the cart page and need help with the ${firstProductTitle}`
        : "Hi, I want to get more information about Lucira";
      openWhatsApp(message);
    }
    if (type === 'chat') Linking.openURL('mailto:care@lucira.com');
  };

  const nonInsuranceItems = cartItems.filter(line => !isInsuranceLine(line) && !isFreeGiftItem(line));
  const freeGiftItem = cartItems.find(line => isFreeGiftItem(line));
  const freeGiftDisplayTitle = useMemo(() => {
    if (!freeGiftItem) return "Free 100 mg gold coin (1)";
    const raw = String(
      freeGiftItem.title ||
      freeGiftItem.merchandise?.product?.title ||
      freeGiftItem.merchandise?.title ||
      "100 mg gold coin"
    ).trim();
    const titleWithFree = raw.toLowerCase().startsWith("free") ? raw : `Free ${raw}`;
    const qty = Number(freeGiftItem.quantity || freeGiftItem.qty || 1);
    return `${titleWithFree} (${qty})`;
  }, [freeGiftItem]);
  const empty = nonInsuranceItems.length === 0;

  useEffect(() => {
    if (empty) {
      if (coupon) dispatch(removeCoupon());
      if (nectorPoints) dispatch(removePoints());
      AsyncStorage.removeItem("insuranceRemoved");
    }
  }, [empty, coupon, nectorPoints]);

  useEffect(() => {
    if (!user?.id && coupon) {
      dispatch(removeCoupon());
    }
    if (!user?.id && nectorPoints) {
      dispatch(removePoints());
    }
  }, [user?.id, coupon, nectorPoints]);

  useEffect(() => {
    const autoAddInsurance = async () => {
      if (!loading && cartItems.length > 0) {
        const productTotalQty = cartItems
          .filter(line => !isInsuranceLine(line))
          .reduce((sum, line) => sum + line.quantity, 0);

        if (productTotalQty > 0 && !insuranceItem) {
          const removed = await AsyncStorage.getItem("insuranceRemoved");
          if (!removed) {
            handleInsuranceAdd();
          }
        }
      }
    };
    autoAddInsurance();
  }, [loading, cartItems.length, insuranceItem]);

  useEffect(() => {
    let ignore = false;

    const revalidateCoupon = async () => {
      if (!coupon?.code || !cartItems.length) return;

      try {
        const payloadItems = buildCouponPayloadItems();
        if (!isCouponApplicable(coupon, payloadItems)) {
          dispatch(removeCoupon());
          Toast.show({
            type: "error",
            text1: "Coupon removed",
            text2: "This coupon is no longer applicable to items in your cart"
          });
          return;
        }

        const response = await fetch(`${API_BASE_URL}/api/cart/coupon/validate`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-platform": "mobile"
          },
          body: JSON.stringify({
            couponCode: coupon.code,
            items: payloadItems,
            platform: "mobile"
          })
        });

        const data = await response.json();
        if (ignore) return;

        if (!response.ok) {
          dispatch(removeCoupon());
          Toast.show({
            type: "error",
            text1: "Coupon removed",
            text2: data?.error || data?.message || "This coupon is no longer applicable"
          });
        } else {
          dispatch(applyCoupon(data));
        }
      } catch (err) {
        if (!ignore) {
          console.error("Coupon revalidation failed", err);
        }
      }
    };

    revalidateCoupon();
    return () => {
      ignore = true;
    };
  }, [cartItems, coupon?.code, dispatch]);

  // Calculate Order Summary with Coupon
  const insuranceAmount = insuranceItem ? 1 * insuranceItem.quantity : 0;
  const rawSubtotal = subtotal - insuranceAmount;
  const discountAmount = coupon
    ? calculateCouponDiscount(coupon, buildCouponPayloadItems(cartItems), rawSubtotal)
    : 0;
  const grandTotal = subtotal - discountAmount - (nectorPoints ? nectorPoints.fiat_value : 0);

  const totalCompareAt = useMemo(() => {
    return cartItems.reduce((acc, line) => {
      if (isInsuranceLine(line) || isFreeGiftItem(line)) return acc;
      const variant = line?.merchandise;
      const comparePrice = Number(variant?.compareAtPrice?.amount || variant?.comparePrice?.amount || variant?.compareAtPrice || variant?.comparePrice) || 0;
      const unitPrice = Number(variant?.price?.amount || variant?.price) || 0;
      const effectiveCompare = comparePrice > unitPrice ? comparePrice : unitPrice;
      return acc + effectiveCompare * (line?.quantity || 1);
    }, 0);
  }, [cartItems]);

  const catalogSavings = useMemo(() => Math.max(0, totalCompareAt - rawSubtotal), [totalCompareAt, rawSubtotal]);

  const totalSavings = useMemo(() => {
    const couponSavings = discountAmount || 0;
    const coinsSavings = nectorPoints?.fiat_value || 0;
    return catalogSavings + couponSavings + coinsSavings;
  }, [catalogSavings, discountAmount, nectorPoints]);

  useEffect(() => {
    if (!loading && cartItems.length > 0) {
      const normalizedItems = cartItems
        .filter((line) => !isInsuranceLine(line))
        .map(mapCartLine);

      pushViewCart({
        totalAmount: grandTotal,
        totalPrice: grandTotal,
        items: normalizedItems,
        source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
      });
      trackCartUpdated({
        items: normalizedItems,
        total: grandTotal,
        source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
      });
    }
  }, [loading, cartItems.length, grandTotal]);

  const handleProceedToShipping = () => {
    pushPromoClick({
      creative_name: "Cart Proceed To Checkout",
      promo_id: "proceed_to_checkout",
      promo_name: "Place Order",
      location_id: "cart",
      source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
    });

    const checkoutItems = cartItems
      .filter((line) => !isInsuranceLine(line))
      .map(mapCartLine);

    logBeginCheckout({
      totalAmount: grandTotal,
      items: checkoutItems,
      coupon: coupon?.code || "",
      currency: "INR",
      source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
    });

    router.push("/checkout/shipping");
  };

  const handleWishlistPress = () => {
    pushPromoClick({
      creative_name: "Wishlist icon cart header",
      promo_id: "header_wishlist",
      promo_name: "Wishlist Header CTA",
      location_id: "cart",
      source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
    });
    router.push("/wishlist");
  };

  return (
    <SafeAreaView edges={["top"]} style={styles.safeArea}>
      <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />
      <CheckoutHeader
        title="My Cart"
        badgeText={totalQty > 0 ? `${totalQty} ${totalQty === 1 ? "item" : "items"}` : undefined}
        badgePosition="left"
      />
      <View style={styles.container}>

        {loading ? (
          <CartSkeleton />
        ) : empty ? (
          <EmptyCart />
        ) : (
          <>
            {/* JUMP-LINK TAB BAR (Items / Coupons & Offers / Price Details) */}
            <CartTabsBar
              tabs={CART_TABS}
              activeKey={activeCartTab}
              onTabPress={(tab) => {
                const targetRef =
                  tab.key === "offers" ? offersYRef : tab.key === "price" ? summaryYRef : itemsYRef;
                const targetY = Math.max(0, (targetRef.current || 0) - 6);
                setActiveCartTab(tab.key);
                // Lock scroll-driven tab updates until the scroll lands on the
                // target, so the underline doesn't bounce through tabs in between.
                isTabScrollingRef.current = true;
                tabScrollTargetYRef.current = targetY;
                if (tabScrollTimerRef.current) clearTimeout(tabScrollTimerRef.current);
                tabScrollTimerRef.current = setTimeout(() => {
                  isTabScrollingRef.current = false;
                }, 1200);
                scrollRef.current?.scrollTo({ y: targetY, animated: true });
              }}
            />

            <ScrollView
              ref={scrollRef}
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{ paddingBottom: 16 }}
              scrollEventThrottle={16}
              removeClippedSubviews={true}
              onScrollBeginDrag={() => {
                // User took over: hand tab tracking back to the scroll position.
                isTabScrollingRef.current = false;
                if (tabScrollTimerRef.current) clearTimeout(tabScrollTimerRef.current);
              }}
              onScroll={(e) => {
                const { contentOffset, layoutMeasurement, contentSize } = e.nativeEvent;
                const atBottom = contentOffset.y + layoutMeasurement.height >= contentSize.height - 20;
                if (isTabScrollingRef.current) {
                  // Release once the tap-scroll lands (or can't go further).
                  if (atBottom || Math.abs(contentOffset.y - tabScrollTargetYRef.current) < 4) {
                    isTabScrollingRef.current = false;
                    if (tabScrollTimerRef.current) clearTimeout(tabScrollTimerRef.current);
                  }
                  return;
                }
                const y = contentOffset.y + 40;
                // Price Details goes active as soon as the order summary's top
                // edge reaches the middle of the screen, not only at the top.
                const midY = contentOffset.y + layoutMeasurement.height / 2;
                if (atBottom || (summaryYRef.current > 0 && midY >= summaryYRef.current)) {
                  if (activeCartTab !== "price") setActiveCartTab("price");
                } else if (offersYRef.current > 0 && y >= offersYRef.current) {
                  if (activeCartTab !== "offers") setActiveCartTab("offers");
                } else {
                  if (activeCartTab !== "items") setActiveCartTab("items");
                }
              }}
            >
              <View
                style={[styles.cartItemsWrapper, { paddingTop: 12 }]}
                onLayout={(e) => {
                  itemsYRef.current = e.nativeEvent.layout.y;
                }}
              >
                {cartItems
                  .filter(line => line && line.merchandise && !isInsuranceLine(line) && !isFreeGiftItem(line))
                  .map((line, idx) => {
                    try {
                      const product = line?.merchandise?.product;
                      const variant = line?.merchandise;
                      const isInStock = isCartItemInStock(line);
                      const cleanLineVid = String(variant?.id || "").replace(/.*ProductVariant\//i, "").trim();
                      const imageUri =
                        resolvedVariantImages[cleanLineVid] ||
                        variant?.image?.url ||
                        (typeof variant?.image === 'string' ? variant.image : '') ||
                        product?.featuredImage?.url ||
                        (typeof product?.featuredImage === 'string' ? product.featuredImage : '') ||
                        "https://placehold.co/100x100";

                      const colorVal = getVariantOption(variant, "color");
                      const sizeVal = getVariantOption(variant, "size");

                      if (!CartItem) {
                        return null;
                      }

                      const openCustomizeSheet = () => {
                        const rawColor = colorVal !== "-" ? colorVal : undefined;
                        const rawSize = sizeVal !== "-" ? sizeVal : undefined;
                        setCustomizingLine({
                          line,
                          handle: product?.handle,
                          color: rawColor,
                          size: rawSize,
                          quantity: line?.quantity || 1,
                          inStock: isInStock,
                        });
                        requestAnimationFrame(() => {
                          customizeRef.current?.present();
                        });
                      };

                      return (
                        <CartItem
                          key={`cart-item-${line?.id || line?.merchandise?.id || 'item'}-${idx}`}
                          image={{ uri: imageUri }}
                          title={product?.title || variant?.title || "Product"}
                          sku={variant?.sku || ""}
                          unitPrice={
                            Number(variant?.price?.amount || variant?.price) || 0
                          }
                          comparePrice={
                            Number(variant?.compareAtPrice?.amount || variant?.comparePrice?.amount || variant?.compareAtPrice || variant?.comparePrice) || 0
                          }
                          color={colorVal}
                          size={sizeVal}
                          qty={line?.quantity || 1}
                          available={isInStock}
                          estDelivery={
                            getDispatchInfo({
                              inStock: isInStock,
                              leadTime: getCartItemLeadTime(line),
                            }).shortText
                          }
                          socialProof={socialProof[extractProductNumericId(line)]}
                          onPress={() => handleItemPress(line)}
                          onRemove={() => removeRef.current?.present(line)}
                          onMoveToWishlist={() => handleMoveToWishlist(line)}
                          onEdit={openCustomizeSheet}
                          onEditSize={openCustomizeSheet}
                          onEditQty={openCustomizeSheet}
                        />
                      );
                    } catch (err) {
                      console.log("[CartMap] Item error:", err?.name, err?.message);
                      return null;
                    }
                  })}
              </View>

              {/* OFFERS & SAVINGS */}
              <View
                style={styles.sectionWrapper}
                onLayout={(e) => {
                  offersYRef.current = e.nativeEvent.layout.y;
                }}
              >
                {/* Free Gift Reward Standalone Card (above Apply Coupon) */}
                <FreeGiftReward
                  diamondTotal={diamondTotal}
                  sessionId={sessionId}
                  onOpenLogin={() => {
                    if (loginSheetRef.current?.open) {
                      loginSheetRef.current.open("login", () => loadCart());
                    } else {
                      loginSheetRef.current?.present?.("login", () => loadCart());
                    }
                  }}
                  onRefreshCart={loadCart}
                />

                <View style={styles.savingsUnifiedCard}>
                  {/* Coupon & Bank Offers Row */}
                  <Pressable
                    style={styles.savingsRow}
                    onPress={() => {
                      if (!user?.id) {
                        if (loginSheetRef.current?.open) {
                          loginSheetRef.current.open();
                        } else {
                          loginSheetRef.current?.present?.();
                        }
                      } else {
                        couponRef.current?.present();
                      }
                    }}
                  >
                    <View style={[styles.savingsIconBadge, coupon ? styles.savingsIconBadgeApplied : styles.savingsIconBadgeCoupon]}>
                      <Ionicons
                        name="ticket-outline"
                        size={20}
                        color={coupon ? "#15803D" : "#8C5A4C"}
                      />
                    </View>
                    <View style={{ flex: 1, minWidth: 0 }}>
                      {coupon ? (
                        <>
                          <View style={styles.couponAppliedRow}>
                            <Text style={styles.couponAppliedCode} numberOfLines={1}>
                              {coupon.code}
                            </Text>
                            <View style={styles.couponAppliedBadge}>
                              <Ionicons name="checkmark" size={10} color="#15803D" />
                              <Text style={styles.couponAppliedBadgeText}>Applied</Text>
                            </View>
                          </View>
                          <Text style={styles.savingsRowSubtitle} numberOfLines={1}>
                            {discountAmount > 0 ? (
                              <Text style={styles.couponSavedInline}>
                                You saved ₹{discountAmount.toLocaleString("en-IN")}
                              </Text>
                            ) : null}
                            {discountAmount > 0 ? "  ·  " : ""}View all offers
                          </Text>
                        </>
                      ) : (
                        <>
                          <Text style={styles.savingsRowTitle}>Apply coupon & bank offers</Text>
                          <Text style={styles.savingsRowSubtitle}>View available coupons & savings</Text>
                        </>
                      )}
                    </View>
                    <View style={[styles.couponChevronBadge, coupon && styles.couponChevronBadgeApplied]}>
                      <Ionicons name="chevron-forward" size={15} color={coupon ? "#15803D" : "#8C5A4C"} />
                    </View>
                  </Pressable>

                  {/* Lucira Insurance Row */}
                  <View style={styles.savingsDivider} />
                  <Pressable
                    style={styles.savingsRow}
                    onPress={() => handleInsuranceToggle(insuranceOptimistic ?? Boolean(insuranceItem))}
                    accessibilityRole="switch"
                    accessibilityState={{ checked: insuranceOptimistic ?? Boolean(insuranceItem) }}
                    accessibilityLabel="Lucira Insurance, one-time protection plan for 1 rupee"
                  >
                    <View style={[styles.savingsIconBadge, styles.savingsIconBadgeInsurance]}>
                      <Ionicons name="shield-checkmark-outline" size={20} color="#8C5A4C" />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.savingsRowTitle}>Lucira Insurance</Text>
                      {/* Always one line. The price never shrinks; if space is short,
                          only the label ellipsizes, so "₹999 ₹1" is always visible. */}
                      <View style={styles.insuranceSubRow}>
                        <Text style={[styles.savingsRowSubtitle, styles.insuranceSubLabel]} numberOfLines={1}>
                          One-time protection plan ·
                        </Text>
                        <Text style={[styles.savingsRowSubtitle, styles.insuranceSubPrice]} numberOfLines={1}>
                          <Text style={styles.insuranceStrike}>₹999</Text>{" "}
                          <Text style={styles.insurancePriceBold}>₹1</Text>
                        </Text>
                      </View>
                    </View>
                    <SmoothToggle
                      value={insuranceOptimistic ?? Boolean(insuranceItem)}
                      width={36}
                      height={20}
                      padding={2}
                    />
                  </Pressable>

                  {/* Lucira Coins Row (Integrated into Unified Offers Card) */}
                  {Boolean(user && (loadingPoints || nectorPoints || pointsData?.points_balance > 0)) && (
                    <>
                      <View style={styles.savingsDivider} />
                      <View style={styles.savingsRow}>
                        <View style={[styles.savingsIconBadge, nectorPoints ? styles.savingsIconBadgeApplied : styles.savingsIconBadgeCoupon]}>
                          <Image
                            source={{ uri: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/lucira-coin.png?v=1786602463" }}
                            style={styles.coinsCardImg}
                            contentFit="contain"
                          />
                        </View>

                        <View style={{ flex: 1, minWidth: 0 }}>
                          <Text style={styles.savingsRowTitle} numberOfLines={1}>
                            Lucira Coins
                          </Text>

                          {Boolean(nectorPoints) ? (
                            <Text style={styles.savingsRowSubtitle} numberOfLines={1}>
                              <Text style={styles.couponSavedInline}>
                                Saved ₹{Number(nectorPoints.fiat_value).toLocaleString("en-IN")}
                              </Text>
                            </Text>
                          ) : (
                            <Text style={styles.savingsRowSubtitle} numberOfLines={1}>
                              Available:{" "}
                              <Text style={styles.couponSavedInline}>
                                {Number(pointsData?.points_balance || 0).toLocaleString("en-IN", { maximumFractionDigits: 0 })} coins
                              </Text>
                            </Text>
                          )}
                        </View>

                        {nectorPoints ? (
                          <TouchableOpacity
                            style={styles.coinsCompactBtnRemove}
                            onPress={() => dispatch(removePoints())}
                            activeOpacity={0.75}
                          >
                            <Text style={styles.coinsCompactBtnRemoveText}>Remove</Text>
                          </TouchableOpacity>
                        ) : (
                          <TouchableOpacity
                            style={[
                              styles.coinsCompactBtnApply,
                              !pointsData?.promotions?.[0]?.fiat_value && { opacity: 0.45 },
                            ]}
                            disabled={!pointsData?.promotions?.[0]?.fiat_value}
                            onPress={handleApplyPoints}
                            activeOpacity={0.8}
                          >
                            <Text style={styles.coinsCompactBtnApplyText}>Apply</Text>
                          </TouchableOpacity>
                        )}
                      </View>
                    </>
                  )}
                </View>
              </View>

              {/* ORDER SUMMARY (MATCHING FIGMA/HTML) */}
              <View style={styles.sectionWrapper} onLayout={(e) => { summaryYRef.current = e.nativeEvent.layout.y; }}>
                <View style={styles.summaryUnifiedCard}>
                  <View style={styles.summaryBody}>
                    <Text style={styles.summaryHeading}>Order Summary</Text>

                    <View style={styles.summaryLine}>
                      <View style={styles.summaryDashedLabelWrap}>
                        <Text style={styles.summaryDashedLabel}>Subtotal</Text>
                      </View>
                      <Text style={styles.summaryValue}>
                        ₹ {(totalCompareAt > rawSubtotal ? totalCompareAt : rawSubtotal).toLocaleString("en-IN")}
                      </Text>
                    </View>

                    {catalogSavings > 0 && (
                      <View style={styles.summaryLine}>
                        <View style={styles.summaryDashedLabelWrap}>
                          <Text style={styles.summaryDashedLabel}>Savings</Text>
                        </View>
                        <Text style={styles.summaryValueGreenBold}>
                          - ₹ {catalogSavings.toLocaleString("en-IN")}
                        </Text>
                      </View>
                    )}

                    <View style={styles.summaryLine}>
                      {Boolean(coupon) ? (
                        <>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                            <Text style={styles.summaryLabelGreen}>
                              {coupon?.code ? `Coupon (${coupon.code})` : "Coupon Discount"}
                            </Text>
                            <TouchableOpacity onPress={() => dispatch(removeCoupon())} hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}>
                              <Text style={styles.summaryRemoveLink}>(Remove)</Text>
                            </TouchableOpacity>
                          </View>
                          <Text style={styles.summaryValueGreenBold}>- ₹ {discountAmount.toLocaleString("en-IN")}</Text>
                        </>
                      ) : (
                        <>
                          <View style={styles.summaryDashedLabelWrap}>
                            <Text style={styles.summaryDashedLabel}>Coupon Discount</Text>
                          </View>
                          <TouchableOpacity
                            onPress={() => couponRef.current?.present()}
                            hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                            activeOpacity={0.7}
                          >
                            <Text style={styles.summaryApplyCouponLink}>Apply Coupon</Text>
                          </TouchableOpacity>
                        </>
                      )}
                    </View>

                    {Boolean(nectorPoints) && (
                      <View style={styles.summaryLine}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                          <Text style={styles.summaryLabelGreen}>Lucira Coins ({nectorPoints.coin_value})</Text>
                          <TouchableOpacity onPress={() => dispatch(removePoints())} hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}>
                            <Text style={styles.summaryRemoveLink}>(Remove)</Text>
                          </TouchableOpacity>
                        </View>
                        <Text style={styles.summaryValueGreenBold}>- ₹ {nectorPoints.fiat_value.toLocaleString("en-IN")}</Text>
                      </View>
                    )}

                    {Boolean(freeGiftItem) && (
                      <View style={styles.summaryLine}>
                        <Text style={styles.summaryLabel}>{freeGiftDisplayTitle}</Text>
                        <Text style={styles.summaryValueGreenBold}>Free</Text>
                      </View>
                    )}

                    <View style={styles.summaryLine}>
                      <View style={styles.summaryDashedLabelWrap}>
                        <Text style={styles.summaryDashedLabel}>Insurance</Text>
                      </View>
                      <Text style={insuranceItem ? styles.summaryValue : styles.summaryValueMuted}>
                        {insuranceItem ? `₹ ${insuranceAmount.toLocaleString("en-IN")}` : "Not added"}
                      </Text>
                    </View>

                    <View style={styles.summaryLine}>
                      <View style={styles.summaryDashedLabelWrap}>
                        <Text style={styles.summaryDashedLabel}>Shipping (Standard)</Text>
                      </View>
                      <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                        <Text style={styles.summaryValueGreenBold}>Free</Text>
                        <Text style={styles.summaryShippingStrike}>₹ 500</Text>
                      </View>
                    </View>

                    <View style={styles.summaryDivider} />

                    <View style={styles.summaryTotalLine}>
                      <Text style={styles.grandTotalLabel}>Grand Total</Text>
                      <Text style={styles.grandTotalValue}>₹ {grandTotal.toLocaleString("en-IN")}</Text>
                    </View>

                    {totalSavings > 0 && (
                      <View style={styles.summarySavingsBanner}>
                        <Text style={styles.summarySavingsText}>
                          ₹{totalSavings.toLocaleString("en-IN")} savings on your current order
                        </Text>
                      </View>
                    )}
                  </View>
                </View>
              </View>

              {/* TRUST BADGES ROW */}
              <View style={styles.trustStripCard}>
                <View style={styles.trustStripCol}>
                  <Image
                    source={{ uri: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/igi-certified.png?v=1786168166" }}
                    style={styles.trustStripIcon}
                    contentFit="contain"
                  />
                  <Text style={styles.trustStripText}>IGI Certified</Text>
                </View>
                <View style={styles.trustStripDivider} />
                <View style={styles.trustStripCol}>
                  <Image
                    source={{ uri: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/bsi-hallmarked.png?v=1786168167" }}
                    style={styles.trustStripIcon}
                    contentFit="contain"
                  />
                  <Text style={styles.trustStripText}>BIS Hallmarked</Text>
                </View>
              </View>

              {/* QUESTIONS? WE'RE HERE. (MATCHING FIGMA/HTML) */}
              <View style={styles.sectionWrapper}>
                <View style={styles.questionsCard}>
                  <Text style={styles.questionsTitle}>Contact us for assistance</Text>
                  <View style={styles.questionsActionRow}>
                    {[
                      { type: "call", label: "Call", icon: "call-outline", size: cs(22), circle: "#DA3779", pill: "#FFE4EF", a11y: "Call us" },
                      { type: "whatsapp", label: "Whatsapp", icon: "logo-whatsapp", size: cs(24), circle: "#32D950", pill: "#DEFFE4", a11y: "WhatsApp us" },
                      { type: "chat", label: "Chat", icon: "chatbox-ellipses-outline", size: cs(22), circle: "#0066CC", pill: "#DAEDFF", a11y: "Chat with us" },
                    ].map((c) => (
                      <TouchableOpacity
                        key={c.type}
                        style={[styles.contactPill, { backgroundColor: c.pill }]}
                        onPress={() => openContact(c.type)}
                        activeOpacity={0.75}
                        accessibilityLabel={c.a11y}
                      >
                        <View style={[styles.contactPillCircle, { backgroundColor: c.circle }]}>
                          <Ionicons name={c.icon} size={c.size} color="#FFFFFF" />
                        </View>
                        <Text style={styles.contactPillLabel}>{c.label}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>
              </View>

            </ScrollView>

            <CheckoutButton
              total={grandTotal}
              onViewSummary={() => scrollRef.current?.scrollTo({ y: summaryYRef.current, animated: true })}
              onPressOrder={async () => {
                if (!user?.id || !userToken) {
                  loginSheetRef.current?.open();
                } else {
                  try {
                    // Safety check: verify customer token is still valid on server
                    const profile = await fetchCustomerProfile(userToken);
                    if (profile && profile.customer) {
                      handleProceedToShipping();
                    } else {
                      throw new Error("Invalid session");
                    }
                  } catch (e) {
                    loginSheetRef.current?.open();
                  }
                }
              }}
            />
            <SizeSelectionSheet ref={sizeRef} onSelect={handleSizeChange} />
            <QuantitySelectionSheet ref={qtyRef} onSelect={handleQtyChange} />
            <CouponSheet
              ref={couponRef}
              onApply={handleApplyCoupon}
              onRemove={() => dispatch(removeCoupon())}
              items={buildCouponPayloadItems(nonInsuranceItems)}
              appliedCouponCode={coupon?.code}
            />
            <QuickAddSheet
              ref={customizeRef}
              productHandle={customizingLine?.handle}
              initialColor={customizingLine?.color}
              initialSize={customizingLine?.size}
              initialQuantity={customizingLine?.quantity || 1}
              showQuantity={true}
              title="Customize Item"
              confirmButtonText="Update Item"
              locationId="cart"
              onDismiss={() => setCustomizingLine(null)}
              onConfirm={async ({ variant: newVariant, color: newColor, size: newSize, quantity: newQty }) => {
                if (!customizingLine?.line || !newVariant) {
                  customizeRef.current?.dismiss?.();
                  return;
                }
                const { merchandise, quantity, inStock } = customizingLine.line;
                const nextQty = Math.max(1, Number(newQty || quantity || 1));
                const resolvedInStock = customizingLine.inStock ?? inStock;
                customizeRef.current?.dismiss?.();
                const seq = ++cartMutationSeqRef.current;
                try {
                  const sid = await getCartSessionId();
                  const normalizeVid = (id) => String(id || "").replace(/.*ProductVariant\//i, "").trim();
                  const currentVid = normalizeVid(merchandise?.id);
                  const nextVid = normalizeVid(newVariant?.id);
                  const variantChanged = currentVid !== nextVid;

                  const stockValue = newVariant?.inStock ?? newVariant?.availableForSale;
                  const isNewVariantInStock =
                    stockValue === true || stockValue === "true" || stockValue === 1 || stockValue === "1";

                  const otherInStockExists = cartItems.some((item) => {
                    if (item?.id === customizingLine.line?.id) return false;
                    const itemVid = normalizeVid(item?.merchandise?.id);
                    const itemStock = item?.inStock ?? item?.merchandise?.inStock ?? item?.merchandise?.product?.inStock;
                    const itemIsInStock = itemStock === true || itemStock === "true" || itemStock === 1 || itemStock === "1";
                    return itemVid === nextVid && itemIsInStock;
                  });

                  const canHaveInStockUnit = variantChanged
                    ? (isNewVariantInStock && !otherInStockExists)
                    : Boolean(resolvedInStock);

                  const newPrice =
                    newVariant?.metafields?.price_breakup?.final_price ||
                    (typeof newVariant?.price === "object" ? newVariant?.price?.amount : newVariant?.price) ||
                    merchandise?.price?.amount ||
                    merchandise?.price;

                  const comparePrice =
                    newVariant?.compareAtPrice?.amount ||
                    newVariant?.comparePrice?.amount ||
                    newVariant?.compareAtPrice ||
                    newVariant?.compare_price ||
                    merchandise?.compareAtPrice?.amount ||
                    merchandise?.comparePrice?.amount ||
                    0;

                  const nextColor = newColor || getVariantOption(newVariant, "color") || "";
                  const nextImage =
                    newVariant?.image?.url ||
                    newVariant?.image ||
                    merchandise?.image?.url ||
                    merchandise?.image ||
                    "";

                  let cart;
                  const customizeLeadTime = getCartItemLeadTime(customizingLine.line);
                  if (canHaveInStockUnit && nextQty > 1) {
                    // Keep 1 unit In-Stock on the existing line, and create/increment a separate Made to Order line for the extra qty
                    await updateCartItemApi({
                      userId: user?.id,
                      sessionId: sid,
                      currentVariantId: merchandise.id,
                      nextVariantId: newVariant.id,
                      size: newSize || getVariantOption(newVariant, "size"),
                      color: nextColor,
                      image: nextImage,
                      price: newPrice,
                      finalPrice: newPrice,
                      compareAtPrice: comparePrice,
                      comparePrice: comparePrice,
                      inStock: true,
                      ...getOrderDispatchFields({ inStock: true, leadTime: customizeLeadTime }),
                      currentInStock: resolvedInStock,
                      sku: newVariant?.sku,
                      variantTitle: newVariant?.title,
                      goldWeight: newVariant?.goldWeight,
                      diamondTotalPcs: newVariant?.diamondTotalPcs,
                      diamondCarat: newVariant?.diamondCarat,
                      quantity: 1,
                    });

                    const productObj = merchandise?.product || {};
                    cart = await addToCartApi({
                      userId: user?.id,
                      sessionId: sid,
                      product: {
                        variantId: newVariant.id,
                        productId: productObj?.id,
                        quantity: nextQty - 1,
                        price: newPrice,
                        finalPrice: newPrice,
                        compareAtPrice: comparePrice,
                        comparePrice: comparePrice,
                        title: productObj?.title || merchandise?.title || "Product",
                        variantTitle: newVariant?.title || merchandise?.title || "",
                        sku: newVariant?.sku || merchandise?.sku || "",
                        inStock: false,
                        ...getOrderDispatchFields({ inStock: false, leadTime: customizeLeadTime }),
                        handle: productObj?.handle || customizingLine?.handle || "",
                        image: nextImage,
                        color: nextColor || customizingLine?.color || "",
                        size: newSize || getVariantOption(newVariant, "size") || "",
                        goldWeight: newVariant?.goldWeight || customizingLine.line?.goldWeight || 0,
                        diamondTotalPcs: newVariant?.diamondTotalPcs || customizingLine.line?.diamondTotalPcs || 0,
                        diamondCarat: newVariant?.diamondCarat || customizingLine.line?.diamondCarat || 0,
                        fromCart: false,
                      },
                    });
                  } else {
                    cart = await updateCartItemApi({
                      userId: user?.id,
                      sessionId: sid,
                      currentVariantId: merchandise.id,
                      nextVariantId: newVariant.id,
                      size: newSize || getVariantOption(newVariant, "size"),
                      color: nextColor,
                      image: nextImage,
                      price: newPrice,
                      finalPrice: newPrice,
                      compareAtPrice: comparePrice,
                      comparePrice: comparePrice,
                      inStock: canHaveInStockUnit,
                      ...getOrderDispatchFields({ inStock: canHaveInStockUnit, leadTime: customizeLeadTime }),
                      currentInStock: resolvedInStock,
                      sku: newVariant?.sku,
                      variantTitle: newVariant?.title,
                      goldWeight: newVariant?.goldWeight,
                      diamondTotalPcs: newVariant?.diamondTotalPcs,
                      diamondCarat: newVariant?.diamondCarat,
                      quantity: nextQty,
                    });
                  }
                  // Ensure client state immediately reflects updated color, image, and compare price
                  // even if the remote backend has not yet persisted those fields on /update.
                  const edges = cart?.data?.cart?.lines?.edges;
                  if (Array.isArray(edges)) {
                    const updatedEdges = edges.map((edge) => {
                      const node = edge?.node;
                      if (!node) return edge;
                      const nodeVid = normalizeVid(node?.merchandise?.id);
                      const nodeInStock = Boolean(node?.inStock ?? node?.merchandise?.inStock ?? true);
                      if (nodeVid === nextVid && nodeInStock === Boolean(canHaveInStockUnit)) {
                        const prevOpts = Array.isArray(node.merchandise?.selectedOptions)
                          ? node.merchandise.selectedOptions
                          : [];
                        const nextOpts = prevOpts.map((o) =>
                          String(o?.name || "").toLowerCase() === "color"
                            ? { ...o, value: nextColor || o.value }
                            : o
                        );
                        if (!nextOpts.some((o) => String(o?.name || "").toLowerCase() === "color") && nextColor) {
                          nextOpts.push({ name: "Color", value: nextColor });
                        }
                        return {
                          ...edge,
                          node: {
                            ...node,
                            merchandise: {
                              ...node.merchandise,
                              color: nextColor || node.merchandise?.color,
                              image: nextImage ? { url: nextImage } : node.merchandise?.image,
                              compareAtPrice: comparePrice
                                ? { amount: String(comparePrice), currencyCode: "INR" }
                                : node.merchandise?.compareAtPrice,
                              comparePrice: comparePrice
                                ? { amount: String(comparePrice), currencyCode: "INR" }
                                : node.merchandise?.comparePrice,
                              selectedOptions: nextOpts,
                            },
                          },
                        };
                      }
                      return edge;
                    });
                    cart = {
                      ...cart,
                      data: {
                        ...cart.data,
                        cart: {
                          ...cart.data.cart,
                          lines: { ...cart.data.cart.lines, edges: updatedEdges },
                        },
                      },
                    };
                  }

                  if (seq === cartMutationSeqRef.current) {
                    dispatch(
                      setVariantOverride({
                        variantId: newVariant.id,
                        color: nextColor,
                        image: nextImage,
                        compareAtPrice: comparePrice,
                      })
                    );
                    dispatch(setCartData(cart));
                  }
                  Toast.show({
                    type: "success",
                    text1: "Item Updated",
                    text2: "Your customization has been updated.",
                  });
                } catch (err) {
                  console.log("Customize update failed", err);
                  Toast.show({
                    type: "error",
                    text1: "Update Failed",
                    text2: "Could not update item customization.",
                  });
                }
              }}
            />
          </>
        )}
        <RemoveCartItemSheet
          ref={removeRef}
          onRemove={handleRemove}
          onMoveToWishlist={handleMoveToWishlist}
        />
        <LoginBottomSheet
          ref={loginSheetRef}
          variant="checkoutDrawer"
          drawerTitle="Checkout Securely"
          drawerSubtitle="Login / Signup to proceed checkout"
          onSuccess={() => {
            handleProceedToShipping();
          }}
        />
      </View>
    </SafeAreaView>
  );
};

/* ===================================================== */
/* ================= STYLES ============================ */
/* ===================================================== */

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "#FFFFFF",
  },
  container: {
    flex: 1,
    backgroundColor: "#F8F8F8",
  },
  cartWishlistBtn: {
    width: 36,
    height: 36,
    justifyContent: "center",
    alignItems: "center",
    position: "relative",
  },
  cartWishlistBadge: {
    position: "absolute",
    top: 1,
    right: -2,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: "#E53935",
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 3,
  },
  cartWishlistBadgeText: {
    fontFamily: "Figtree",
    fontSize: 9.5,
    fontWeight: "700",
    color: "#FFFFFF",
    includeFontPadding: false,
    textAlign: "center",
    lineHeight: 12,
  },

  appHeaderTitle: {
    fontFamily: Platform.OS === "web" ? "Abhaya Libre" : "AbhayaLibre-Bold",
    fontSize: 22,
    ...(Platform.OS === "web" ? { fontWeight: "700" } : {}),
    color: "#270F05",
    letterSpacing: 0.2,
  },

  appHeaderSubtitle: {
    fontFamily: "Figtree",
    fontSize: 13.5,
    fontWeight: "500",
    color: COLORS.gray500,
    letterSpacing: 0,
  },

  topTrustStrip: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 36,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.gray100,
    marginBottom: 0,
  },

  topTrustItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },

  topTrustIcon: {
    width: 34,
    height: 34,
  },

  topTrustLabel: {
    fontFamily: "Figtree",
    fontSize: 13.5,
    fontWeight: "600",
    color: COLORS.textPrimary,
  },

  cartItemsWrapper: {
    paddingHorizontal: 16,
    paddingTop: 0,
  },

  itemContainer: {
    marginBottom: 16,
    backgroundColor: "#FFFFFF",
  },

  card: {
    flexDirection: "row",
    padding: 4,
  },

  imageBlock: {
    width: 120,
    height: 120,
    backgroundColor: '#FAFAFA',
    borderRadius: 8,
    position: 'relative',
    overflow: 'hidden',
    marginRight: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },

  ringImage: {
    width: '100%',
    height: '100%',
  },

  madeToOrderBadge: {
    position: 'absolute',
    top: 6,
    left: 6,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderRadius: 4,
  },

  madeToOrderText: {
    fontFamily: 'Figtree',
    fontSize: 8,
    fontWeight: '700',
    color: '#5A413F',
    textAlign: 'center',
  },

  infoBlock: {
    flex: 1,
  },

  title: {
    fontFamily: 'Figtree',
    fontSize: 14,
    fontWeight: "500",
    color: '#000000',
    marginBottom: 8,
  },

  priceRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 8,
    marginBottom: 8,
  },

  price: {
    fontFamily: 'Figtree',
    fontSize: 15,
    fontWeight: "600",
    color: '#270F05',
  },

  comparePrice: {
    fontFamily: 'Figtree',
    fontSize: 12,
    color: '#A1A1AA',
    textDecorationLine: 'line-through',
  },

  skuText: {
    fontFamily: 'Figtree',
    fontSize: 10,
    color: '#7A6E68',
    marginBottom: 6,
  },

  metalText: {
    fontFamily: 'Figtree',
    fontSize: 12,
    fontWeight: '500',
    color: '#000000',
    marginBottom: 8,
  },

  optionsRow: {
    flexDirection: 'row',
    gap: 10,
    alignItems: 'center',
  },

  staticBox: {
    flexDirection: 'row',
    alignItems: 'center',
  },

  staticValue: {
    fontFamily: 'Figtree',
    fontSize: 13,
    fontWeight: '700',
    color: '#270F05',
    marginRight: 4,
  },

  dropdownBox: {
    flexDirection: 'row',
    alignItems: 'center',
  },

  lockedDropdownBox: {
    opacity: 0.65,
  },

  dropdownLabel: {
    fontFamily: 'Figtree',
    fontSize: 12,
    color: '#27272A',
  },

  dropdownValue: {
    fontFamily: 'Figtree',
    fontSize: 12,
    fontWeight: '500',
    color: '#27272A',
    marginRight: 4,
  },

  qtyControl: {
    flexDirection: 'row',
    alignItems: 'center',
  },

  actionRowBottom: {
    flexDirection: 'row',
    marginTop: 8,
  },

  actionBtn: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: Platform.OS === 'ios' ? 13 : 11,
    gap: 6,
  },

  actionBtnText: {
    fontFamily: 'Figtree',
    fontSize: 11.5,
    fontWeight: '600',
    color: '#7A7A7A',
    letterSpacing: 0.5,
  },

  actionBtnTextWishlist: {
    fontFamily: 'Figtree',
    fontSize: 11.5,
    fontWeight: '600',
    color: '#5A413F',
    letterSpacing: 0.5,
  },

  actionDivider: {
    width: 1,
    backgroundColor: '#F4F4F5',
  },

  /* ================= SECTION BLOCKS ================= */
  sectionWrapper: {
    paddingHorizontal: 16,
    marginBottom: 12,
  },

  sectionTitle: {
    fontFamily: 'Figtree',
    fontSize: 12,
    fontWeight: '600',
    color: '#555555',
    marginBottom: 10,
    marginLeft: 4,
    letterSpacing: 1.2,
    textTransform: 'uppercase',
    includeFontPadding: false,
  },

  offersUnifiedCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#EAE7E2',
    shadowColor: "#2A1409",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
    shadowRadius: 2,
    elevation: 1,
    overflow: 'hidden',
    marginBottom: 12,
  },

  couponCardUnified: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 14,
    paddingVertical: 14,
  },

  couponLeftUnified: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },

  couponIconBadge: {
    width: 38,
    height: 38,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#EADFD8',
    backgroundColor: '#FAFAFA',
    justifyContent: 'center',
    alignItems: 'center',
  },
  couponIconBadgeApplied: {
    borderColor: '#BBF7D0',
    backgroundColor: '#ECFDF5',
  },
  couponTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  couponSavedPill: {
    backgroundColor: '#E6F4EA',
    borderRadius: 6,
    paddingHorizontal: 7,
    paddingVertical: 2.5,
  },
  couponSavedPillText: {
    fontFamily: 'Figtree',
    fontSize: 10,
    fontWeight: '600',
    color: '#15803D',
    letterSpacing: 0.3,
    includeFontPadding: false,
  },

  couponTitleText: {
    fontFamily: 'Figtree',
    fontSize: 14,
    color: COLORS.textPrimary,
    fontWeight: '600',
  },

  couponSubText: {
    fontFamily: 'Figtree',
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 2,
  },

  couponArrowCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: COLORS.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },

  couponCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: COLORS.white,
    borderRadius: 16,
    padding: 14,
    marginBottom: 12,
  },

  couponLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },

  iconCircle: {
    width: 36,
    height: 36,
    borderRadius: 8,
    backgroundColor: COLORS.surface,
    justifyContent: 'center',
    alignItems: 'center',
  },

  couponText: {
    fontFamily: 'Figtree',
    fontSize: 13.5,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },

  arrowCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: COLORS.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },

  insuranceCard: {
    flexDirection: 'row',
    backgroundColor: COLORS.white,
    borderRadius: 16,
    padding: 12,
    alignItems: 'center',
    gap: 14,
  },

  insuranceImgWrapper: {
    position: 'relative',
    width: 72,
    height: 72,
  },

  insuranceImg: {
    width: 72,
    height: 72,
    borderRadius: 8,
    backgroundColor: COLORS.surface,
  },

  insuranceLogo: {
    position: 'absolute',
    top: 4,
    left: 4,
    width: 18,
    height: 22,
    backgroundColor: COLORS.white,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: COLORS.gray200,
  },

  insuranceContent: {
    flex: 1,
  },

  insuranceTitle: {
    fontFamily: 'Figtree',
    fontSize: 12.5,
    fontWeight: '700',
    color: COLORS.textPrimary,
    letterSpacing: 0.3,
    marginBottom: 4,
  },

  insuranceDesc: {
    fontFamily: 'Figtree',
    fontSize: 11.5,
    color: COLORS.textSecondary,
    lineHeight: 16,
    marginBottom: 10,
  },

  insuranceFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },

  insurancePriceRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
  },

  insuranceStrike: {
    ...CART_TYPE.priceStrike,
  },

  insurancePrice: {
    fontFamily: 'Figtree',
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },

  insuranceAddBtn: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 18,
    paddingVertical: Platform.OS === 'ios' ? 8 : 7,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },

  insuranceAddText: {
    fontFamily: 'Figtree',
    color: COLORS.white,
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 0.6,
  },

  /* ================= NECTOR POINTS ================= */
  coinsCard: {
    borderRadius: 12,
    padding: 16,
    marginTop: 12,
    overflow: "hidden",
  },
  coinsTopRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 12,
  },
  coinsCardImg: {
    width: 22,
    height: 22,
  },
  coinsTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  coinsInfoCol: {
    flex: 1,
    minWidth: 0,
  },
  coinsHeading: {
    ...CART_TYPE.title,
    marginBottom: 4,
  },
  coinsSubtext: {
    ...CART_TYPE.body,
  },
  coinsBalancePill: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FDF6EC",
    borderWidth: 1,
    borderColor: "#F1E2CA",
    paddingHorizontal: 7,
    paddingVertical: 1.5,
    borderRadius: 999,
    flexShrink: 0,
  },
  coinsBalancePillText: {
    fontFamily: "Figtree",
    fontSize: 11,
    fontWeight: "600",
    color: "#7A5230",
  },
  coinsCompactBtnApply: {
    backgroundColor: CART_INK.link,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  coinsCompactBtnApplyText: {
    fontFamily: "Figtree",
    fontSize: 12,
    fontWeight: "600",
    color: "#FFFFFF",
    textTransform: "uppercase",
    letterSpacing: 0.4,
  },
  coinsCompactBtnRemove: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: CART_INK.link,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  coinsCompactBtnRemoveText: {
    fontFamily: "Figtree",
    fontSize: 12,
    fontWeight: "600",
    color: CART_INK.link,
    textTransform: "uppercase",
    letterSpacing: 0.4,
  },
  coinsApplyBtn: {
    width: "100%",
    backgroundColor: CART_INK.link,
    borderRadius: 12,
    minHeight: 44,
    marginTop: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  coinsApplyBtnText: {
    ...CART_TYPE.buttonCaps,
  },
  coinsApplyBtnRemove: {
    width: "100%",
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#EBE1D7",
    borderRadius: 12,
    minHeight: 44,
    marginTop: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  coinsApplyBtnRemoveText: {
    ...CART_TYPE.buttonCaps,
    color: CART_INK.brand,
  },
  coinsClaimable: {
    ...CART_TYPE.body,
    fontWeight: "500",
    color: CART_INK.success,
    marginTop: 8,
  },
  coinsGoldBadge: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: "#FACC15",
    borderWidth: 1.5,
    borderColor: "#CA8A04",
    alignItems: "center",
    justifyContent: "center",
  },
  coinsGoldLetter: {
    fontFamily: "Figtree",
    fontSize: fs(10.5),
    fontWeight: "600",
    color: "#854D0E",
    includeFontPadding: false,
  },
  coinsBalanceText: {
    fontFamily: "Figtree",
    fontSize: fs(13.5),
    fontWeight: "600",
    color: "#270F05",
    includeFontPadding: false,
  },
  coinsFullBtnApply: {
    marginTop: 14,
    width: "100%",
    height: 42,
    backgroundColor: "#594340",
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  coinsFullBtnApplyText: {
    fontFamily: "Figtree",
    fontSize: fs(13),
    fontWeight: "600",
    color: "#FFFFFF",
    includeFontPadding: false,
  },
  coinsFullBtnRemove: {
    marginTop: 14,
    width: "100%",
    height: 42,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#594340",
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  coinsFullBtnRemoveText: {
    fontFamily: "Figtree",
    fontSize: fs(13),
    fontWeight: "600",
    color: "#594340",
    includeFontPadding: false,
  },
  pointsActionBtnApply: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 18,
    paddingVertical: Platform.OS === 'ios' ? 8 : 7,
    borderRadius: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },

  pointsActionBtnRemove: {
    backgroundColor: COLORS.white,
    borderColor: COLORS.primary,
    borderWidth: 1,
    paddingHorizontal: 18,
    paddingVertical: Platform.OS === 'ios' ? 8 : 7,
    borderRadius: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },

  pointsActionBtnText: {
    fontFamily: 'Figtree',
    color: COLORS.white,
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 0.6,
  },

  pointsActionBtnTextRemove: {
    fontFamily: 'Figtree',
    color: COLORS.primary,
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 0.6,
  },

  /* ================= ORDER SUMMARY ================= */
  summaryCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 16,
  },

  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },

  summaryLabel: {
    ...CART_TYPE.label,
  },

  summaryValue: {
    ...CART_TYPE.value,
  },

  summaryLabelGreen: {
    ...CART_TYPE.label,
    color: CART_INK.success,
  },

  summaryValueGreen: {
    ...CART_TYPE.value,
    color: CART_INK.success,
  },

  summaryGiftLabel: {
    fontFamily: 'Figtree',
    fontSize: fs(12.5),
    color: '#3A312F',
    fontWeight: '400',
    includeFontPadding: false,
  },

  summaryGiftValue: {
    fontFamily: 'Figtree',
    fontSize: fs(12.5),
    fontWeight: '600',
    color: '#15803D',
    includeFontPadding: false,
  },

  divider: {
    height: 1,
    backgroundColor: '#EFE8E4',
    marginVertical: 12,
  },

  grandTotalLabel: {
    ...CART_TYPE.total,
  },

  grandTotalValue: {
    ...CART_TYPE.total,
  },

  /* ================= CONTACT & TRUST ================= */
  insuranceCompactRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    padding: 14,
    borderWidth: 1,
    borderColor: '#EAE7E2',
    shadowColor: "#2A1409",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
    shadowRadius: 2,
    elevation: 1,
  },
  insuranceCompactBody: {
    flex: 1,
  },
  insuranceCompactTitle: {
    fontFamily: 'Figtree',
    fontSize: 13.5,
    fontWeight: '600',
    color: '#270F05',
  },
  insuranceCompactDesc: {
    fontFamily: 'Figtree',
    fontSize: 11.5,
    color: '#3F3F46',
    marginTop: 3,
    lineHeight: 16,
  },
  insuranceCompactPriceWrap: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 5,
  },
  insuranceCheckbox: {
    width: 20,
    height: 20,
    borderRadius: 4,
    borderWidth: 1.5,
    borderColor: 'rgba(90, 65, 63, 0.5)',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
  },
  insuranceCheckboxChecked: {
    backgroundColor: '#5A413F',
    borderColor: '#5A413F',
  },
  contactCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    padding: 16,
    borderWidth: 1,
    borderColor: '#EAE7E2',
    shadowColor: "#2A1409",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
    shadowRadius: 2,
    elevation: 1,
    alignItems: 'center',
  },

  contactTitle: {
    fontFamily: 'Figtree',
    fontSize: 12.5,
    fontWeight: '600',
    color: '#3D2B28',
    letterSpacing: 0.7,
    marginBottom: 14,
  },

  contactActionRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    flexWrap: 'wrap',
    gap: 12,
    width: '100%',
  },

  contactPillBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 999,
    paddingRight: 14,
    gap: 7,
  },

  contactPillIcon: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },

  contactPillImg: {
    width: 14,
    height: 14,
  },

  contactBtnText: {
    fontFamily: 'Figtree',
    fontSize: 12.5,
    fontWeight: '600',
    color: '#3E3E3E',
  },

  trustSection: {
    paddingHorizontal: 16,
    paddingBottom: 24,
    marginTop: 4,
  },

  trustGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginBottom: 4,
  },

  trustItem: {
    width: '48.5%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#FAFAFA',
    borderRadius: 6,
    paddingHorizontal: 12,
    paddingVertical: 12,
    marginBottom: 10,
  },

  trustBadgeImg: {
    width: 30,
    height: 30,
  },

  trustText: {
    flex: 1,
    fontFamily: 'Figtree',
    fontSize: 11.5,
    fontWeight: '600',
    color: '#270F05',
    letterSpacing: 0.1,
  },

  securePaymentWrapper: {
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 14,
    paddingVertical: 14,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#EBEBEB',
    marginTop: 4,
  },

  securePaymentHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 12,
  },

  securePaymentTitle: {
    fontFamily: 'Figtree',
    fontSize: 11,
    fontWeight: '600',
    color: '#3D2B28',
    letterSpacing: 0.7,
  },

  paymentMethods: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 10,
  },

  paymentIconWrapper: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FAFAFA',
    borderWidth: 1,
    borderColor: '#EBEBEB',
    borderRadius: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    minWidth: 62,
    height: 36,
  },

  paymentLogoImg: {
    width: 44,
    height: 22,
  },

  /* ================= BOTTOM BAR (FIGMA / HTML SIDE-BY-SIDE) ================= */
  bottomBar: {
    paddingHorizontal: 16,
    paddingTop: 12,
    backgroundColor: "#FFFFFF",
    borderTopWidth: 1,
    borderTopColor: "#EEEEEE",
    gap: 12,
  },
  bottomSideBySideRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 16,
  },
  topAssuranceBanner: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: "#E8F6EE",
    paddingVertical: 9,
    paddingHorizontal: 16,
    marginBottom: 12,
  },
  topAssuranceBannerText: {
    fontFamily: "Figtree",
    fontSize: 12.5,
    fontWeight: "600",
    color: "#15803D",
  },
  summarySavingsBanner: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: "#E8F6EE",
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 12,
    marginTop: 4,
  },
  summarySavingsText: {
    fontFamily: "Figtree",
    fontSize: 12.5,
    fontWeight: "600",
    color: "#15803D",
    includeFontPadding: false,
  },
  bottomPriceRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  bottomPriceCol: {
    flex: 1,
    justifyContent: "center",
  },
  bottomTotal: {
    ...CART_TYPE.totalLarge,
  },
  viewSummaryText: {
    ...CART_TYPE.value,
    color: CART_INK.primary,
  },
  placeOrderBtn: {
    backgroundColor: "#594340",
    minHeight: 46,
    borderRadius: 12,
    paddingHorizontal: 18,
    justifyContent: "center",
    alignItems: "center",
    alignSelf: "stretch",
  },
  placeOrderText: {
    ...CART_TYPE.buttonCaps,
    letterSpacing: 0.6,
  },

  /* ================= NEW FIGMA / HTML COMPONENT STYLES ================= */
  secureHeaderPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.28)",
  },
  secureHeaderPillText: {
    fontFamily: "Figtree",
    fontSize: 12,
    fontWeight: "600",
    color: "#FFFFFF",
    includeFontPadding: false,
  },

  trustStripCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 12,
    marginHorizontal: 16,
    marginTop: 16,
    marginBottom: 12,
  },
  trustStripCol: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  trustStripColBorder: {},
  trustStripDivider: {
    width: 1,
    height: 20,
    backgroundColor: "#EFE8E4",
  },
  trustStripIcon: {
    width: 22,
    height: 22,
  },
  trustStripText: {
    ...CART_TYPE.heading,
    fontWeight: "600",
  },

  savingsUnifiedCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    overflow: "hidden",
  },
  savingsRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 12,
  },
  savingsDivider: {
    height: 1,
    backgroundColor: "#EFE8E4",
    marginHorizontal: 16,
  },
  savingsIconBadge: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: "#F5F5F5",
    justifyContent: "center",
    alignItems: "center",
    flexShrink: 0,
  },
  savingsIconBadgeCoupon: {
    backgroundColor: "#F5F5F5",
  },
  savingsIconBadgeInsurance: {
    backgroundColor: "#F5F5F5",
  },
  savingsIconBadgeApplied: {
    backgroundColor: "#E6F4EA",
  },
  couponAppliedRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 2,
  },
  couponAppliedCode: {
    ...CART_TYPE.heading,
    letterSpacing: 0.5,
    flexShrink: 1,
  },
  couponAppliedBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    backgroundColor: "#E6F4EA",
    borderRadius: 999,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  couponAppliedBadgeText: {
    ...CART_TYPE.badge,
    color: CART_INK.success,
  },
  couponSavedInline: {
    fontWeight: "600",
    color: "#15803D",
  },
  couponChevronBadge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: "#F5F5F5",
    justifyContent: "center",
    alignItems: "center",
    flexShrink: 0,
  },
  couponChevronBadgeApplied: {
    backgroundColor: "#E6F4EA",
  },
  savingsTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 6,
  },
  savingsRowTitle: {
    ...CART_TYPE.heading,
    marginBottom: 2,
    textTransform: "capitalize",
  },
  savingsRowSubtitle: {
    ...CART_TYPE.body,
    marginTop: 2,
  },
  coinsIconContainer: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: "#FFF9E6",
    justifyContent: "center",
    alignItems: "center",
    flexShrink: 0,
    overflow: "hidden",
  },
  coinsGoldImg: {
    width: 22,
    height: 22,
  },
  coinsClaimBtn: {
    minHeight: 34,
    paddingHorizontal: 16,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#E5E7EB",
    backgroundColor: "#FFFFFF",
    justifyContent: "center",
    alignItems: "center",
  },
  coinsClaimBtnText: {
    fontFamily: "Figtree",
    fontSize: 12.5,
    fontWeight: "600",
    color: "#594340",
    letterSpacing: 0.4,
    includeFontPadding: false,
  },
  coinsClaimBtnRemove: {
    minHeight: 34,
    paddingHorizontal: 14,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#8C5A4C",
    backgroundColor: "#FFFFFF",
    justifyContent: "center",
    alignItems: "center",
  },
  coinsClaimBtnRemoveText: {
    fontFamily: "Figtree",
    fontSize: 12,
    fontWeight: "600",
    color: "#8C5A4C",
    letterSpacing: 0.3,
    includeFontPadding: false,
  },
  insuranceSubRow: {
    flexDirection: "row",
    alignItems: "center",
    columnGap: 4,
  },
  insuranceSubLabel: {
    flexShrink: 1,
  },
  insuranceSubPrice: {
    flexShrink: 0,
  },
  insurancePriceBold: {
    ...CART_TYPE.bodyStrong,
  },

  summaryUnifiedCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    overflow: "hidden",
  },
  savedBanner: {
    backgroundColor: "#E6F4EA",
    paddingVertical: 10,
    paddingHorizontal: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  savedBannerText: {
    ...CART_TYPE.heading,
    color: CART_INK.success,
  },
  summaryBody: {
    padding: 16,
    gap: 11,
  },
  summaryHeading: {
    fontFamily: "Figtree",
    fontWeight: "600",
    fontSize: 17,
    lineHeight: 22,
    color: "#270F05",
  },
  summaryLine: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  summaryDashedLabelWrap: {},
  summaryDashedLabel: {
    ...CART_TYPE.label,
  },
  summaryValueMuted: {
    ...CART_TYPE.label,
    color: CART_INK.tertiary,
  },
  summaryValueGreenBold: {
    ...CART_TYPE.value,
    fontWeight: "600",
    color: CART_INK.success,
  },
  summaryApplyCouponLink: {
    ...CART_TYPE.value,
    fontWeight: "600",
    color: "#5A413F",
  },
  summaryShippingStrike: {
    ...CART_TYPE.label,
    color: "#9CA3AF",
    textDecorationLine: "line-through",
  },
  summaryRemoveLink: {
    ...CART_TYPE.link,
  },
  summaryDivider: {
    height: 1,
    backgroundColor: "#EFE8E4",
    marginVertical: 4,
  },
  summaryTotalLine: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingTop: 2,
  },

  questionsCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingTop: 24,
    paddingBottom: 24,
    alignItems: "center",
  },
  questionsTitle: {
    ...CART_TYPE.overline,
    textTransform: "uppercase",
    textAlign: "center",
    marginBottom: 16,
  },
  questionsActionRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    alignItems: "center",
    columnGap: 10,
    rowGap: 8,
  },
  contactPill: {
    flexDirection: "row",
    alignItems: "center",
    height: cs(49),
    borderRadius: cs(24.5),
    paddingRight: 14,
    gap: 8,
  },
  contactPillCircle: {
    width: cs(49),
    height: cs(49),
    borderRadius: cs(24.5),
    justifyContent: "center",
    alignItems: "center",
  },
  contactPillLabel: {
    ...CART_TYPE.heading,
    fontWeight: "500",
  },
  questionCircleBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "#F5F5F5",
    justifyContent: "center",
    alignItems: "center",
  },
  questionCircleBtnWhatsapp: {
    backgroundColor: "#EAF5EE",
  },
});

export default ShoppingBagScreen;
