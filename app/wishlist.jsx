import React, { useState, useCallback } from "react";
import { Platform, View, Text, StyleSheet, FlatList, ActivityIndicator, TouchableOpacity, RefreshControl } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import AccountHeader from "@/components/AccountHeader";
import { CART_TYPE, CART_INK } from "@/constants/cartType";
import { THEME, THEME_UI } from "@/constants/appTheme";
import { Ionicons } from "@expo/vector-icons";
import { fetchWishlistApi, toggleWishlistApi, addToCartApi, getCartSessionId } from "@/lib/api";
import { getOrderDispatchFields } from "@/lib/dispatch";
import ProductCard from "@/components/ProductCard";
import ProductGridSkeleton from "@/components/ProductGridSkeleton";
import { useSelector, useDispatch } from "react-redux";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { router, useFocusEffect } from "expo-router";
import { setCartData } from "@/store/slices/cartSlice";
import { removeFromWishlistLocal, setWishlistData } from "@/store/slices/wishlistSlice";
import QuickAddSheet from "@/components/QuickAddSheet";
import SimilarProductsSheet from "@/components/SimilarProductsSheet";
import { useRef, useEffect } from "react";
import {
  pushPageView,
  pushProductImpression,
  pushPromoClick,
  logAddToCart,
  getProductSku,
} from "@/lib/analytics";

const WishlistPage = () => {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const user = useSelector((state) => state.auth?.user);
  const dispatch = useDispatch();

  const quickAddSheetRef = useRef(null);
  const [quickAddProductHandle, setQuickAddProductHandle] = useState(null);
  const [quickAddSelectedColor, setQuickAddSelectedColor] = useState(null);

  const similarSheetRef = useRef(null);
  const [similarProduct, setSimilarProduct] = useState(null);

  const handleShowSimilar = useCallback((product) => {
    setSimilarProduct(product);
    similarSheetRef.current?.present();
  }, []);

  const handleQuickAdd = useCallback((product, color) => {
    setQuickAddProductHandle(product.handle);
    setQuickAddSelectedColor(color);
    setTimeout(() => quickAddSheetRef.current?.present(), 50);
  }, []);

  const loadWishlist = useCallback(async () => {
    try {
      const userId = user?.id || await AsyncStorage.getItem("userId");
      const sessionId = await AsyncStorage.getItem("sessionId");
      if (!userId && !sessionId) {
        setItems([]);
        return;
      }

      const data = await fetchWishlistApi({ userId, sessionId });
      const normalizedItems = (Array.isArray(data) ? data : []).map(item => {
        const hasProduct = item?.product && Object.keys(item.product).length > 0;
        return hasProduct ? item : {
          ...item,
          product: {
            id: item?.productId,
            shopifyId: item?.productId,
            handle: item?.metadata?.handle,
            title: item?.metadata?.title,
            image: item?.metadata?.image,
            price: item?.metadata?.price,
            compareAtPrice: item?.metadata?.compareAtPrice,
            sku: item?.metadata?.sku,
            inStock: item?.metadata?.inStock,
            selectedColor: item?.metadata?.color,
            selectedSize: item?.metadata?.size,
          },
        };
      });
      setItems(normalizedItems);
      dispatch(setWishlistData(normalizedItems));
    } catch (err) {
      console.log("Load wishlist error", err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [user?.id, dispatch]);

  useFocusEffect(
    useCallback(() => {
      loadWishlist();
    }, [loadWishlist])
  );

  useEffect(() => {
    pushPageView({
      page_name: "Wishlist",
      location_id: "wishlist",
      source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
    });
  }, []);

  useEffect(() => {
    if (items.length > 0) {
      pushProductImpression(
        items.slice(0, 20).map((it, idx) => ({
          item_id: String(it.productId || it.product?.shopifyId || it.product?.id || ""),
          sku: it.metadata?.sku || getProductSku(it.product),
          item_name: it.product?.title || it.metadata?.title || "",
          handle: it.product?.handle || it.metadata?.handle || "",
          category: it.product?.category || it.product?.productType || "Jewelry",
          price: Number(it.product?.price || it.metadata?.price || 0),
          index_position: idx + 1,
          source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
        }))
      );
    }
  }, [items]);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    loadWishlist();
  }, [loadWishlist]);

  const lastWishlistPressTime = useRef(0);

  const handleProductPress = (handle, color) => {
    const now = Date.now();
    if (now - lastWishlistPressTime.current < 800) return;
    lastWishlistPressTime.current = now;

    pushPromoClick({
      creative_name: "Wishlist Product Click",
      promo_id: String(handle),
      promo_name: String(handle),
      location_id: "wishlist",
      source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
    });
    router.push({
      pathname: `/products/${handle}`,
      params: { color }
    });
  };

  const handleRemove = async (productId) => {
    try {
      pushPromoClick({
        creative_name: "Wishlist Remove Item",
        promo_id: String(productId),
        promo_name: "Remove From Wishlist",
        location_id: "wishlist",
        source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
      });
      const userId = user?.id || await AsyncStorage.getItem("userId");
      const sessionId = await AsyncStorage.getItem("sessionId");
      
      await toggleWishlistApi({
        userId,
        sessionId,
        productId
      });
      // Optimized: remove from local state
      setItems(prev => prev.filter(item => item.productId !== productId));
      dispatch(removeFromWishlistLocal(productId));
    } catch (err) {
      console.log("Remove wishlist item error", err);
    }
  };

  const handleMoveToCart = async (item) => {
    try {
      const product = item.product;
      const variantId = item.variantId || item.product?.variants?.[0]?.id;
      if (!variantId) return;
      const metadata = item.metadata || {};
      const selectedVariant = product?.variants?.find(v => String(v.id) === String(variantId)) || product?.variants?.[0];
      const price = selectedVariant?.price ?? metadata.price ?? product?.price ?? 0;
      const compareAtPrice = selectedVariant?.compareAtPrice ?? selectedVariant?.compare_price ?? metadata.compareAtPrice ?? product?.compareAtPrice ?? 0;
      const stockValue = selectedVariant?.inStock ?? selectedVariant?.availableForSale ?? metadata.inStock ?? product?.inStock;
      const inStock = stockValue === true || stockValue === "true" || stockValue === 1 || stockValue === "1";
      const selectedColor = metadata.color || item.selectedColor || product?.selectedColor || selectedVariant?.color || "";
      const selectedSize = metadata.size || item.selectedSize || product?.selectedSize || selectedVariant?.size || "";

      const userId = user?.id || await AsyncStorage.getItem("userId");
      const sessionId = await getCartSessionId();

      const cart = await addToCartApi({
        userId,
        sessionId,
        product: {
          variantId,
          productId: item.productId || product?.shopifyId || product?.id,
          quantity: 1,
          price: Number(price),
          compareAtPrice: Number(compareAtPrice),
          title: product?.title || metadata.title || "",
          variantTitle: selectedVariant?.title || metadata.variantTitle || "",
          sku: selectedVariant?.sku || metadata.sku || "",
          inStock,
          ...getOrderDispatchFields({
            inStock,
            leadTime: product?.leadTime ?? product?.metafields?.lead_time ?? product?.productMetafields?.lead_time ?? metadata.leadTime,
          }),
          handle: product?.handle || metadata.handle || "",
          image: selectedVariant?.image?.url || selectedVariant?.image || product?.image || product?.images?.[0]?.url || metadata.image || "",
          color: selectedColor,
          size: selectedSize,
          goldPricePerGram: metadata.goldPricePerGram || "",
          goldWeight: metadata.goldWeight || "",
          goldPrice: metadata.goldPrice || "",
          makingCharges: metadata.makingCharges || "",
          diamondCharges: metadata.diamondCharges || "",
          diamondTotalPcs: metadata.diamondTotalPcs || "",
          gst: metadata.gst || "",
          finalPrice: Number(price),
          karat: metadata.karat || "",
          availableSizes: metadata.availableSizes?.length ? metadata.availableSizes : Array.from(new Set(product?.variants?.filter(v => {
            const colorOpt = v.selectedOptions?.find(o => o?.name?.toLowerCase() === "color")?.value || v.color;
            return colorOpt === selectedColor;
          }).map(v => String(v.size || v.selectedOptions?.find(o => o?.name?.toLowerCase() === "size")?.value)).filter(s => s && s !== "undefined"))).sort((a, b) => Number(a) - Number(b)),
          variantOptions: metadata.variantOptions?.length ? metadata.variantOptions : product?.variants?.filter(v => {
            const colorOpt = v.selectedOptions?.find(o => o?.name?.toLowerCase() === "color")?.value || v.color;
            return colorOpt === selectedColor;
          }).map(v => ({
            variantId: v.id,
            size: String(v.size || v.selectedOptions?.find(o => o?.name?.toLowerCase() === "size")?.value),
            price: v.price || 0,
            variantTitle: v.title || "",
            inStock: v.inStock === true || v.inStock === "true" || v.inventory?.quantity > 0 || v.availableForSale || false,
            sku: v.sku || ""
          })) || []
        }
      });
      dispatch(setCartData(cart));

      logAddToCart({
        shopifyId: product?.shopifyId,
        id: product?.shopifyId || item.productId || product?.id,
        variantId,
        sku: selectedVariant?.sku || metadata.sku || "",
        title: product?.title || metadata.title || "",
        price: Number(price),
        quantity: 1,
        category: product?.category || product?.productType || product?.type || "Jewelry",
        productType: product?.productType || product?.type || "",
        handle: product?.handle || metadata.handle || "",
        image: metadata.image || product?.featuredImage || "",
        comparePrice: Number(metadata.compareAtPrice || selectedVariant?.compare_price || selectedVariant?.compareAtPrice || 0),
        source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
      });

      // Remove from wishlist after moving to cart
      await handleRemove(item.productId);
      
      router.push("/checkout/cart");
    } catch (err) {
      console.log("Move to cart error", err);
    }
  };

  const renderItem = ({ item }) => {
    if (!item.product) return null;
    
    return (
      <View style={styles.cardWrapper}>
        <ProductCard
          item={item.product}
          onPress={handleProductPress}
          onQuickAdd={handleQuickAdd}
          onShowSimilar={handleShowSimilar}
        />
        <View style={styles.actionRow}>
          <TouchableOpacity
            style={styles.moveToCartBtn}
            activeOpacity={0.85}
            onPress={() => handleMoveToCart(item)}
            accessibilityRole="button"
          >
            <Ionicons name="bag-add-outline" size={14} color="#FFFFFF" />
            <Text style={styles.moveToCartText}>Move to Cart</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.removeBtn}
            activeOpacity={0.8}
            onPress={() => handleRemove(item.productId)}
            accessibilityRole="button"
            accessibilityLabel="Remove from wishlist"
          >
            <Ionicons name="trash-outline" size={16} color={CART_INK.secondary} />
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <AccountHeader
        isCart
        showCart
        title={
          <View style={styles.wishlistHeaderRow}>
            <Text style={styles.appHeaderTitle}>Wishlist</Text>
            {items.length > 0 && (
              <View style={styles.wishlistCountPill}>
                <Text style={styles.appHeaderSubtitle}>
                  {items.length} {items.length === 1 ? "item" : "items"}
                </Text>
              </View>
            )}
          </View>
        }
      />

      {loading ? (
        <ProductGridSkeleton count={4} wishlistActions />
      ) : items.length === 0 ? (
        <View style={styles.centered}>
          <View style={styles.emptyIcon}>
            <Ionicons name="heart-outline" size={30} color={THEME.brand} />
          </View>
          <Text style={styles.emptyTitle}>Your wishlist is empty</Text>
          <Text style={styles.emptyText}>Tap the heart on any piece you love to save it here.</Text>
          <TouchableOpacity
            style={[THEME_UI.primaryBtn, styles.shopNowBtn]}
            activeOpacity={0.85}
            onPress={() => {
              pushPromoClick({
                creative_name: "Empty Wishlist Shop Now CTA",
                promo_id: "empty_wishlist_shop_now",
                promo_name: "Shop Now CTA",
                location_id: "wishlist",
                source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
              });
              router.push("/");
            }}
          >
            <Text style={THEME_UI.primaryBtnText}>Shop Now</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          data={items}
          renderItem={renderItem}
          keyExtractor={(item, index) => String(item?.id ?? item?._id?.$oid ?? item?._id ?? `${item?.productId}-${index}`)}
          numColumns={2}
          columnWrapperStyle={styles.columnWrapper}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={THEME.brand} colors={[THEME.brand]} />
          }
          removeClippedSubviews={true}
          initialNumToRender={4}
          maxToRenderPerBatch={4}
          windowSize={3}
        />
      )}

      <SimilarProductsSheet
        ref={similarSheetRef}
        product={similarProduct}
        onClose={() => setSimilarProduct(null)}
        onProductPress={handleProductPress}
      />

      <QuickAddSheet
        ref={quickAddSheetRef}
        productHandle={quickAddProductHandle}
        initialColor={quickAddSelectedColor}
      />
    </SafeAreaView>
  );
};

// Matches the PLP grid: white page, 49% columns, no card borders; actions use the theme buttons.
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#FFFFFF" },
  wishlistHeaderRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  wishlistCountPill: {
    backgroundColor: "#F5F2F0",
    paddingHorizontal: 9,
    paddingVertical: 2.5,
    borderRadius: 999,
    justifyContent: "center",
    alignItems: "center",
  },
  appHeaderTitle: { ...CART_TYPE.pageTitle },
  appHeaderSubtitle: { ...CART_TYPE.badge, color: CART_INK.brand },

  centered: { flex: 1, justifyContent: "center", alignItems: "center", padding: 24, backgroundColor: THEME.pageBg },
  emptyIcon: {
    width: 68, height: 68, borderRadius: 34,
    backgroundColor: THEME.warmTint,
    justifyContent: "center", alignItems: "center",
    marginBottom: 16,
  },
  emptyTitle: { ...CART_TYPE.pageTitle, marginBottom: 4 },
  emptyText: { ...CART_TYPE.body, textAlign: "center", marginBottom: 20 },
  shopNowBtn: { minWidth: 200 },

  listContent: { paddingHorizontal: 10, paddingTop: 10, paddingBottom: 30 },
  columnWrapper: { justifyContent: "space-between" },
  cardWrapper: { width: "49%", marginBottom: 18 },
  actionRow: { flexDirection: "row", gap: 6, marginTop: 8 },
  moveToCartBtn: {
    flex: 1,
    flexDirection: "row",
    gap: 6,
    minHeight: 36,
    borderRadius: 10,
    backgroundColor: THEME.brand,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 8,
  },
  moveToCartText: { ...CART_TYPE.badge, color: "#FFFFFF", fontSize: CART_TYPE.caption.fontSize + 1 },
  removeBtn: {
    width: 36,
    minHeight: 36,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: THEME.inputBorder,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FFFFFF",
  },
});

export default WishlistPage;
