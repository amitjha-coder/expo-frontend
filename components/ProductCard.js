import React, { useState, useEffect, useMemo, useCallback, memo, useRef } from "react";
import { View, Text, Pressable, StyleSheet, Dimensions, ActivityIndicator, Modal, Platform, Image as RNImage } from "react-native";
import { VideoView, useVideoPlayer } from 'expo-video';
import { Image } from "expo-image";
import { COLORS } from "@/constants/colors";
import { TYPOGRAPHY } from "@/constants/typography";
import Ionicons from "@expo/vector-icons/Ionicons";
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { toggleWishlistApi, checkWishlistApi, fetchProductMedia, getSessionId } from "@/lib/api";
import { useSelector, useDispatch } from "react-redux";
import { useQueryClient } from "@tanstack/react-query";
import { addToWishlistLocal, removeFromWishlistLocal } from "@/store/slices/wishlistSlice";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { globalLoginSheetRef } from "@/utils/globalRefs";
import Shimmer from "./Shimmer";
import { productImageZoomStyle, PRODUCT_TILE_TONE } from "@/lib/productImageZoom";
import { pushPromoClick, pushProductClick, pushAddToWishlist, getProductSku, trackQuickAddClicked, trackViewSimilarClicked, trackProductVideoViewed } from "@/lib/analytics";
import { ViewSimilarIcon, PlayOutlineIcon, DiscountBadgeIcon, ShoppingBagIcon, PlusIcon } from "./HeaderIcons";
import { usePathname } from "expo-router";

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const CARD_WIDTH = (SCREEN_WIDTH - 24) / 2; // Exact width based on column layout (padding 10*2 + gap 4)

const colorMap = {
  yellow: "#F2C94C",
  rose: "#F2A1A1",
  white: "#E5E5E5",
};

const getOptimizedUrl = (url, width = 400) => {
  if (!url) return null;
  const encoded = encodeURI(url);
  if (encoded.includes('cdn.shopify.com')) {
    return encoded.includes('?') ? `${encoded}&width=${width}` : `${encoded}?width=${width}`;
  }
  return encoded;
};

const getBaseColor = (color = "") => {
  if (!color) return null;
  const c = String(color).toLowerCase();

  if (c.includes("yellow")) return "yellow";
  if (c.includes("rose")) return "rose";
  if (c.includes("white")) return "white";

  return null;
};

const getUniqueBaseColors = (colors = []) => {
  const seen = new Set();
  const result = [];

  for (const c of colors) {
    const base = getBaseColor(c);
    if (!base || seen.has(base)) continue;

    seen.add(base);
    result.push(base);
  }

  const order = ["yellow", "rose", "white"];
  return order.filter(c => result.includes(c));
};

const isVideoMedia = (media) =>
  media?.type === "VIDEO" ||
  media?.type === "EXTERNAL_VIDEO" ||
  media?.mediaContentType === "VIDEO" ||
  media?.mediaContentType === "EXTERNAL_VIDEO";

const getVideoUrl = (media) =>
  media?.sources?.find(s => s.format === "mp4")?.url ||
  media?.sources?.find(s => s.mimeType === "video/mp4")?.url ||
  media?.sources?.[0]?.url ||
  media?.url ||
  null;

const ColorDot = ({ baseColor, active, onPress }) => (
  <Pressable
    onPress={onPress}
    style={[
      styles.colorDotWrapper,
      active && styles.colorDotWrapperActive
    ]}
  >
    <View
      style={[
        styles.colorDot,
        { backgroundColor: colorMap[baseColor] || "#ccc" },
      ]}
    />
  </Pressable>
);

const CardVideoPlayer = ({ videoMediaUrl, styles }) => {
  const player = useVideoPlayer(videoMediaUrl, (player) => {
    player.loop = true;
    player.muted = true;
    player.play();
  });

  return (
    <VideoView
      player={player}
      style={styles.videoPlayer}
      contentFit="contain"
      nativeControls={false}
    />
  );
};

// Module-level timestamps to prevent rapid multiple taps from opening multiple PDP screens or modals
let lastGlobalCardNavigationTime = 0;
let lastQuickAddTime = 0;
const CARD_NAVIGATION_DEBOUNCE_MS = 1000;
const QUICK_ADD_DEBOUNCE_MS = 600;

function ProductCard({
  item = {},
  index,
  onPress,
  onShowSimilar,
  onQuickAdd,
  isSimple = false,
  containerStyle,
  hideQuickView = false,
  homeVariant = false,
}) {
  const pathname = usePathname() || "";
  const isHome = pathname === "/" || pathname === "/(tabs)" || pathname === "/(tabs)/index" || !pathname;
  const shouldHideQuickView = hideQuickView || isHome;
  const isHomeCard = homeVariant || isHome;
  const baseColors = getUniqueBaseColors(item.colors);
  const [loaded, setLoaded] = useState(false);
  const [userSelectedColor, setUserSelectedColor] = useState(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [wishlistLoading, setWishlistLoading] = useState(false);
  const [showVideoModal, setShowVideoModal] = useState(false);
  const [videoMediaUrl, setVideoMediaUrl] = useState(null);
  const [videoLoading, setVideoLoading] = useState(false);

  const allMedia = [...(item.media || []), ...(item.images || [])];
  const videoMediaRaw = allMedia.find(isVideoMedia);
  const initialVideoMediaUrl = getVideoUrl(videoMediaRaw) || item.video;
  const hasVideo = Boolean(item.hasVideo || item.mediaType === "VIDEO" || item.mediaType === "EXTERNAL_VIDEO" || initialVideoMediaUrl);

  const user = useSelector((state) => state.auth?.user);
  const token = useSelector((state) => state.auth?.accessToken);
  const authRef = useRef({ user, token });
  useEffect(() => {
    authRef.current = { user, token };
  }, [user, token]);

  const dispatch = useDispatch();
  const queryClient = useQueryClient();

  const rawProductId = item.shopifyId || item.id || item.productId;
  const productId = rawProductId
    ? (String(rawProductId).startsWith("gid://") ? rawProductId : `gid://shopify/Product/${rawProductId}`)
    : null;

  const isWishlisted = useSelector((state) => {
    if (!productId) return false;
    const items = state.wishlist.items || [];
    return items.some(w =>
      (w.productId === productId) || (w === productId) || (w.id === productId)
    );
  });

  // Sync state when FlatList recycles the component for a new item
  useEffect(() => {
    setUserSelectedColor(null);
    setShowVideoModal(false);
    setVideoMediaUrl(null);
  }, [item.id]);

  const handleVideoPress = async () => {
    if (videoMediaUrl) {
      setShowVideoModal(true);
      return;
    }

    if (initialVideoMediaUrl) {
      setVideoMediaUrl(initialVideoMediaUrl);
      setShowVideoModal(true);
      return;
    }

    if (!item.handle || videoLoading) return;

    setShowVideoModal(true);
    setVideoLoading(true);
    try {
      const data = await fetchProductMedia(item.handle);
      const media = data?.media?.find(isVideoMedia);
      const url = getVideoUrl(media);
      if (url) {
        setVideoMediaUrl(url);
      } else {
        setShowVideoModal(false);
      }
    } catch (err) {
      console.log("Product video fetch error", err);
      setShowVideoModal(false);
    } finally {
      setVideoLoading(false);
    }
  };

  const handleToggleWishlist = async () => {
    if (!productId) {
      console.log("Wishlist error: Missing product ID", item);
      return;
    }

    if (wishlistLoading) return;
    setWishlistLoading(true);
    try {
      const userId = authRef.current.user?.id || await AsyncStorage.getItem("userId");
      const sessionId = await getSessionId();

      const res = await toggleWishlistApi({
        userId,
        sessionId,
        productId,
        variantId: activeVariant?.id,
        metadata: {
          handle: item.handle,
          title: item.title,
          image: item.image
        }
      });
      const added = res.action === "added";

      if (added) {
        pushAddToWishlist({
          shopifyId: item.shopifyId,
          item_id: String(item.shopifyId || productId || item.id || ""),
          sku: activeVariant?.sku || getProductSku(item),
          item_name: item.title || "",
          category: item.productType || item.type || "",
          productType: item.productType || item.type || "",
          price: currentPrice,
          comparePrice: currentComparePrice || currentPrice,
          variantId: activeVariant?.id || item.variantId || item.variants?.[0]?.id,
          handle: item.handle,
          image: item.image,
          source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
        });
        dispatch(addToWishlistLocal({
          productId,
          variantId: activeVariant?.id,
          product: item
        }));
      } else {
        dispatch(removeFromWishlistLocal(productId));
      }
    } catch (err) {
      console.log("Toggle wishlist error", err);
    } finally {
      setWishlistLoading(false);
    }
  };


  const getIsVariantInStock = (v) => v?.inStock === true || v?.inStock === "true" || (v?.inventory !== undefined && v?.inventory > 0) || (v?.inventory_quantity !== undefined && v?.inventory_quantity > 0) || (v?.inventoryQuantity !== undefined && v?.inventoryQuantity > 0) || v?.availableForSale === true;
  const inStockVariant = item.variants?.find(getIsVariantInStock);
  const inStockColor = inStockVariant?.color || item.defaultInStockColor || null;


  const selectedColor = userSelectedColor || item.selectedColor || inStockColor || (item.colors && item.colors.length > 0 ? item.colors[0] : null) || (item.variants && item.variants.length > 0 ? item.variants[0].color : null);

  // Dynamic labels logic matching web project exactly
  const displayLabels = useMemo(() => {
    const labels = [];
    if (item.label) labels.push(item.label);
    const tags = Array.isArray(item.tags) ? item.tags : [];
    const lowerTags = tags.map(t => String(t).toLowerCase());
    const bestsellerMeta = String(item.productMetafields?.bestsellers || "").toLowerCase();

    if (lowerTags.some(t => t.includes("fast shipping") || t.includes("fastshipping"))) labels.push("Faster Delivery");
    if (lowerTags.some(t => t.includes("best seller") || t.includes("bestseller")) || bestsellerMeta === "bestseller") labels.push("Best Seller");
    if (lowerTags.some(t => t.includes("new arrival") || t === "new")) labels.push("New Arrival");
    if (lowerTags.some(t => t.includes("trending"))) labels.push("Trending");

    return [...new Set(labels)].slice(0, 2);
  }, [item.label, item.tags, item.productMetafields?.bestsellers]);



  // Carousel images based on selected color
  const carouselImages = useMemo(() => {
    // 1. Check if this is a marquee position (4th, 7th, 12th, 15th, 20th...)
    const isCiPosition = index !== undefined && (index % 8 === 3 || index % 8 === 6);

    if (isCiPosition && item.images && item.images.length > 0) {
      const ciImage = item.images.find(img => (img.altText || img.alt || "").toUpperCase().includes("CI"));
      if (ciImage) {
        return [{ url: ciImage.url }];
      }
    }

    const baseCol = getBaseColor(selectedColor);
    const colorKey = baseCol || (selectedColor || "").toLowerCase();

    // 1. Try to get images from full gallery where altText matches the color
    if (item.images && item.images.length > 0) {
      const altMatched = item.images.filter(img =>
        (img.altText || img.alt || "").toLowerCase().includes(colorKey)
      );
      if (altMatched.length > 0) {
        return altMatched.map(img => ({ url: img.url }));
      }
    }

    // 2. Fallback: Get images from variants matching the color
    if (item.variants && item.variants.length > 0) {
      const variantMatched = item.variants
        .filter(v => (v.color || "").toLowerCase().includes(colorKey) && v.image)
        .map(v => v.image)
        .filter((img, index, self) => self.indexOf(img) === index); // unique

      if (variantMatched.length > 0) {
        return variantMatched.map(url => ({ url }));
      }
    }

    // 4. Ultimate fallback
    const fallbackUrl =
      (typeof item.image === "string" ? item.image : item.image?.url) ||
      (typeof item.images?.[0] === "string" ? item.images[0] : item.images?.[0]?.url) ||
      (typeof item.img === "string" ? item.img : item.img?.url) ||
      "";
    return [{ url: fallbackUrl }];
  }, [selectedColor, item.images, item.variants, item.image, index]);

  const [activeVariant, setActiveVariant] = useState(() => {
    if (!selectedColor || !item.variants) return null;
    const lowerSelectedColor = String(selectedColor || "").toLowerCase();
    return item.variants.find(v => (v.color || "").toLowerCase().includes(lowerSelectedColor)) || null;
  });

  useEffect(() => {
    if (!selectedColor || !item.variants) return;

    const lowerSelectedColor = String(selectedColor || "").toLowerCase();
    const matchedVariant = item.variants.find(v =>
      (v.color || "").toLowerCase().includes(lowerSelectedColor)
    );

    setActiveVariant(matchedVariant);
    setActiveIndex(0); // Reset carousel on color change

  }, [selectedColor, item.variants]);

  const currentVariant = activeVariant;
  const isInStock = currentVariant?.inStock === true ||
    currentVariant?.inStock === "true" ||
    (currentVariant?.inventory_quantity !== undefined && currentVariant?.inventory_quantity > 0) ||
    (currentVariant?.inventoryQuantity !== undefined && currentVariant?.inventoryQuantity > 0) ||
    item.inStock === true ||
    item.inStock === "true" ||
    (item.inventory_quantity !== undefined && item.inventory_quantity > 0) ||
    (item.inventoryQuantity !== undefined && item.inventoryQuantity > 0);

  const currentPrice = activeVariant?.price || item.price || 0;
  const currentComparePrice = activeVariant?.compare_price || activeVariant?.comparePrice || item.compare_price || item.comparePrice;

  const reviews = item.reviewStats || item.reviews;
  const discount = currentComparePrice > currentPrice
    ? Math.round(((currentComparePrice - currentPrice) / currentComparePrice) * 100)
    : 0;

  // Product deal and offer badges matching website exactly
  const productOffers = useMemo(() => {
    const offers = [];

    // 1. Direct fields
    if (item.diamondDiscount > 0) offers.push(`${item.diamondDiscount}% OFF On Diamonds`);
    if (item.makingDiscount > 0) offers.push(`${item.makingDiscount}% OFF On Making Charges`);

    // 2. Variants (common in collection API)
    if (item.variants?.length > 0) {
      const v = item.variants[0];
      if (v?.diamondDiscount > 0) offers.push(`${v.diamondDiscount}% OFF On Diamonds`);
      if (v?.makingDiscount > 0) offers.push(`${v.makingDiscount}% OFF On Making Charges`);
    }

    // 3. Price breakup
    const breakup = activeVariant?.price_breakup || item.price_breakup;
    if (breakup) {
      if (breakup.diamond?.discount_percent > 0) offers.push(`${breakup.diamond.discount_percent}% OFF On Diamonds`);
      if (breakup.making_charges?.discount_percent > 0) offers.push(`${breakup.making_charges.discount_percent}% OFF On Making Charges`);
    }

    // 4. Tags
    const tags = Array.isArray(item.tags)
      ? item.tags
      : (typeof item.tags === "string" ? item.tags.split(",").map(t => t.trim()) : []);
    tags.forEach(tag => {
      if (!tag || typeof tag !== "string") return;
      const lowerTag = tag.toLowerCase();
      if (lowerTag.includes("off on making charges") || lowerTag.includes("off on diamonds")) {
        const cleaned = tag
          .replace(/\b(\d+%\s*)off\b/i, "$1OFF")
          .replace(/\bon\b/i, "On")
          .replace(/\bmaking charges\b/i, "Making Charges")
          .replace(/\bdiamonds\b/i, "Diamonds");
        offers.push(cleaned);
      }
    });

    return [...new Set(offers)];
  }, [item.diamondDiscount, item.makingDiscount, item.variants, activeVariant?.price_breakup, item.price_breakup, item.tags]);

  const dealLabels = useMemo(() => {
    if (productOffers.length > 0) return productOffers;
    return discount > 0 ? [`${discount}% OFF On Product`] : [];
  }, [productOffers, discount]);

  const [currentDealIndex, setCurrentDealIndex] = useState(0);

  useEffect(() => {
    if (dealLabels.length <= 1) {
      setCurrentDealIndex(0);
      return;
    }
    const interval = setInterval(() => {
      setCurrentDealIndex((prev) => (prev + 1) % dealLabels.length);
    }, 4500);
    return () => clearInterval(interval);
  }, [dealLabels.length]);

  // Dynamic metadata from metafields
  const metalWeight = activeVariant?.metafields?.metal_weight || item.metalWeight || item.productMetafields?.metal_weight || null;
  const isActive = (baseColor) => getBaseColor(activeVariant?.color || selectedColor || item.colors?.[0]) === baseColor;
  const activeColor = String(activeVariant?.color || selectedColor || item.colors?.[0] || "").toUpperCase();
  const karatMatch = activeColor.match(/(9KT|9K|14KT|14K|18KT|18K|22KT|22K|24KT|24K)/);
  const rawPurity = String(activeVariant?.metafields?.metal_purity || item.karat || "").toUpperCase();
  const karat = karatMatch
    ? karatMatch[0].replace("KT", "K")
    : /\b(999|995)\b/.test(activeColor)
      ? "24K"
      : rawPurity
        ? rawPurity.replace("KT", "K")
        : null;

  const weightInfo = (karat && metalWeight) ? `${karat} - ${metalWeight}g` : null;

  // Check if product actually has genuine customer reviews
  const hasReviews = useMemo(() => {
    const count = Number(item.reviewStats?.count ?? item.reviewsCount ?? item.reviews_count ?? (Array.isArray(item.reviews) ? item.reviews.length : 0));
    const avg = Number(item.reviewStats?.average ?? item.rating ?? item.avg_rating ?? 0);
    return count > 0 && avg > 0;
  }, [item.reviewStats?.count, item.reviewStats?.average, item.reviewsCount, item.reviews_count, item.reviews, item.rating, item.avg_rating]);

  const ratingValue = useMemo(() => {
    if (!hasReviews) return null;
    const avg = Number(item.reviewStats?.average ?? item.rating ?? item.avg_rating ?? 0);
    return avg > 0 ? avg.toFixed(1) : null;
  }, [hasReviews, item.reviewStats?.average, item.rating, item.avg_rating]);

  const reviewsCount = useMemo(() => {
    if (!hasReviews) return 0;
    return Number(item.reviewStats?.count ?? item.reviewsCount ?? item.reviews_count ?? (Array.isArray(item.reviews) ? item.reviews.length : 0));
  }, [hasReviews, item.reviewStats?.count, item.reviewsCount, item.reviews_count, item.reviews]);

  const availableStoresList = useMemo(() => {
    // 0. Highest priority: Precomputed store list from Server API (always dynamic)
    if (item.instockList && Array.isArray(item.instockList) && item.instockList.length > 0) {
      return item.instockList;
    }

    // 1. Next priority: Actual inventory levels with available > 0 (Shopify location names)
    let foundStores = new Set();
    const invLevels = activeVariant?.inventoryLevels || item.inventoryLevels;

    if (invLevels && Array.isArray(invLevels)) {
      invLevels.forEach(inv => {
        if (inv.available > 0 && inv.locationName) {
          const locName = String(inv.locationName).trim();
          const lower = locName.toLowerCase();
          if (lower.includes("divinecarat") || lower.includes("malad") || lower.includes("goregaon")) foundStores.add("Malad");
          else if (lower.includes("chembur") || lower === "cs1") foundStores.add("Chembur");
          else if (lower.includes("pune") || lower === "ps1") foundStores.add("Pune");
          else if (lower.includes("borivali") || lower === "bo1") foundStores.add("Borivali");
          else if (lower.includes("noida") || lower === "nos18") foundStores.add("Noida");
          else if (lower.includes("paschim vihar")) foundStores.add("Paschim Vihar");
          else foundStores.add(locName); // Directly use whatever location name Shopify provides!
        }
      });
    }

    if (foundStores.size > 0) {
      return Array.from(foundStores);
    }

    // 2. Fallback: Parse in_store_available tags and metafields dynamically without hardcoded store names
    let rawTags = [];

    if (activeVariant?.metafields?.in_store_available) {
      let vTags = activeVariant.metafields.in_store_available;
      if (typeof vTags === 'string') {
        try { vTags = JSON.parse(vTags); } catch (e) { vTags = [vTags]; }
      }
      if (Array.isArray(vTags)) rawTags = [...rawTags, ...vTags];
    }

    if (item.metafields?.in_store_available) {
      let iTags = item.metafields.in_store_available;
      if (typeof iTags === 'string') {
        try { iTags = JSON.parse(iTags); } catch (e) { iTags = [iTags]; }
      }
      if (Array.isArray(iTags)) rawTags = [...rawTags, ...iTags];
    }

    if (Array.isArray(item.tags)) {
      rawTags = [...rawTags, ...item.tags];
    }

    if (rawTags.length === 0) return [];

    // Dynamically extract store names from tags/metafields (e.g. "store-malleshwaram", "malleshwaram-store")
    rawTags.forEach(tag => {
      if (!tag || typeof tag !== 'string') return;
      const t = tag.trim();
      // Skip raw GIDs or pure numeric IDs if they aren't resolved
      if (t.startsWith("gid://") || /^\d+$/.test(t)) return;

      const lower = t.toLowerCase();
      // Legacy code shorthands
      if (lower === "cs1") { foundStores.add("Chembur"); return; }
      if (lower === "bo1") { foundStores.add("Borivali"); return; }
      if (lower === "ps1") { foundStores.add("Pune"); return; }
      if (lower === "nos18") { foundStores.add("Noida"); return; }
      if (lower.includes("divinecarat")) { foundStores.add("Malad"); return; }

      // Dynamic clean-up of tags like "store-xyz" or "xyz-store"
      if (lower.includes("store") || lower.includes("available")) {
        const cleaned = t
          .replace(/^(store[-_:\s]+|available[-_:\s]+)/i, "")
          .replace(/([-_:\s]+store|[-_:\s]+available)$/i, "")
          .trim();
        if (cleaned && cleaned.length >= 3 && !cleaned.toLowerCase().includes("online")) {
          const formatted = cleaned
            .split(/[\s-_]+/)
            .map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
            .join(" ");
          foundStores.add(formatted);
        }
      }
    });

    return Array.from(foundStores);
  }, [item.instockList, activeVariant?.inventoryLevels, item.inventoryLevels, activeVariant?.metafields?.in_store_available, item.metafields?.in_store_available, item.tags]);


  // Image scaling condition removed. Images are now always 100% scale.

  const handleCardPress = () => {
    const now = Date.now();
    if (now - lastGlobalCardNavigationTime < CARD_NAVIGATION_DEBOUNCE_MS) {
      return;
    }
    lastGlobalCardNavigationTime = now;

    pushProductClick({
      item_id: String(item.shopifyId || item.id || productId || ""),
      sku: activeVariant?.sku || getProductSku(item),
      item_name: item.title || "",
      index_position: typeof index === "number" ? index + 1 : undefined,
      category: item.productType || item.type || "Jewelry",
      productType: item.productType || item.type || "",
      price: currentPrice,
      offer_price: currentComparePrice || currentPrice,
      source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
    });
    pushPromoClick({
      creative_name: "Product Card",
      promo_id: String(activeVariant?.sku || item.handle || item.id || ""),
      promo_name: item.title || "",
      location_id: "plp",
      product_id: String(item.shopifyId || item.id || ""),
      variant_id: String(activeVariant?.id || ""),
      price: currentPrice,
      offer_price: currentComparePrice || currentPrice,
      source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
    });
    queryClient.setQueryData(["product_snippet", item.handle], item);
    if (typeof onPress === "function") {
      onPress(item.handle, activeVariant?.color || selectedColor);
    }
  };

  return (
    <Pressable
      style={({ pressed }) => [
        styles.card,
        isHomeCard && styles.homeCard,
        { opacity: pressed ? 0.92 : 1 },
        containerStyle,
      ]}
      onPress={handleCardPress}
    >
      <View style={[styles.imageWrapper, isHomeCard && styles.homeImageWrapper]}>
        <View style={[styles.topBadges, isHomeCard && styles.homeTopBadges]}>
          <View style={{ flex: 1 }}>
            {displayLabels.length > 0 && (() => {
              const primaryLabel = displayLabels[0] || "";
              const isAccent = primaryLabel === "Best Seller" || primaryLabel === "Extra 3% OFF" || primaryLabel === "Eterna";
              return (
                <View
                  style={[
                    styles.fastShippingBadge,
                    isAccent && styles.accentBadge,
                    isHomeCard && styles.homeBadgePill,
                    isHomeCard && isAccent && styles.homeAccentBadgePill,
                  ]}
                >
                  <Text
                    style={[
                      styles.fastShippingText,
                      isAccent && styles.accentBadgeText,
                      isHomeCard && styles.homeBadgeText,
                      isHomeCard && isAccent && styles.homeAccentBadgeText,
                    ]}
                  >
                    {primaryLabel}
                  </Text>
                </View>
              );
            })()}
          </View>
          <Pressable style={[styles.wishlistBtn, isHomeCard && styles.homeWishlistBtn]} onPress={handleToggleWishlist}>
            {wishlistLoading ? (
              <ActivityIndicator size="small" color="#000" />
            ) : (
              <Ionicons
                name={isWishlisted ? "heart" : "heart-outline"}
                size={isHomeCard ? 18 : 20}
                color={isWishlisted ? "#F43F5E" : "#3A312F"}
              />
            )}
          </Pressable>
        </View>

        <View style={[styles.imageInnerWrap, isHomeCard && styles.homeImageInnerWrap]}>
          {!loaded && (
            <View style={[StyleSheet.absoluteFill, { zIndex: 1 }]}>
              <Shimmer width="100%" height="100%" radius={0} />
            </View>
          )}
          <Image
            source={{ uri: getOptimizedUrl(carouselImages[0]?.url, 400) }}
            style={[styles.productImage, productImageZoomStyle(item.handle)]}
            contentFit="contain"
            cachePolicy="memory-disk"
            transition={200}
            onLoad={() => setLoaded(true)}
          />
          {/* Tile tone: white tile + this layer = #FAFAFA, and the photo's white backdrop
              turns #FAFAFA too (same result as the website's multiply blend, but a plain
              view, so it renders the same on iOS, Android and web). */}
          <View pointerEvents="none" style={styles.toneLayer} />
        </View>

        {!isHomeCard && onShowSimilar && shouldHideQuickView && (
          <Pressable
            style={styles.reelIconWrapper}
            hitSlop={8}
            onPress={(e) => {
              if (e && e.stopPropagation) e.stopPropagation();
              pushPromoClick({
                creative_name: "View Similar Button",
                promo_id: String(item.handle || item.id || ""),
                promo_name: item.title || "",
                location_id: "plp",
                source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
              });
              trackViewSimilarClicked();
              onShowSimilar(item);
            }}
          >
            <ViewSimilarIcon width={22} height={17} color="#3A312F" />
          </Pressable>
        )}

        {!isHomeCard && hasVideo && (
          <Pressable
            style={styles.videoIconWrapper}
            hitSlop={8}
            onPress={() => {
              pushPromoClick({
                creative_name: "Product Card Video Preview",
                promo_id: String(item.handle || item.id || ""),
                promo_name: item.title || "",
                location_id: "plp",
                source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
              });
              trackProductVideoViewed({
                sectionName: "Product Listing",
                productName: item.title || "",
                productId: String(item.shopifyId || item.id || item.handle || ""),
                categoryName: item.productType || item.category || "",
                categoryId: String(item.collectionId || item.categoryId || item.productType || ""),
              });
              handleVideoPress();
            }}
          >
            <PlayOutlineIcon width={18} height={18} color="#3A312F" />
          </Pressable>
        )}

        {!isHomeCard && hasReviews && ratingValue && (
          <View style={styles.imageRatingBadge}>
            <Ionicons name="star" size={10} color="#E5A93C" />
            <Text style={styles.imageRatingText}>{ratingValue}</Text>
            {reviewsCount > 0 && (
              <Text style={styles.imageReviewCountText}>({reviewsCount})</Text>
            )}
          </View>
        )}
      </View>

      {isHomeCard ? (
        <View style={styles.homeInfoContainer}>
          {/* TITLE */}
          <Text style={styles.homeTitle} numberOfLines={1}>
            {item.title}
          </Text>

          {/* PRICE & CUT PRICE */}
          <View style={styles.homePriceRow}>
            <Text style={styles.homePrice}>
              ₹{currentPrice.toLocaleString("en-IN")}
            </Text>
            {!!currentComparePrice && (
              <Text style={styles.homeCompare}>
                ₹{currentComparePrice.toLocaleString("en-IN")}
              </Text>
            )}
          </View>
        </View>
      ) : (
        <View style={styles.infoContainer}>
          <View style={styles.infoTopContent}>
            {/* PRICE */}
            <View style={styles.priceRow}>
              <Text style={styles.price}>
                ₹{currentPrice.toLocaleString("en-IN")}
              </Text>

              {!!currentComparePrice && (
                <Text style={styles.compare}>
                  ₹{currentComparePrice.toLocaleString("en-IN")}
                </Text>
              )}
            </View>

            {/* TITLE */}
            <Text style={styles.title} numberOfLines={1}>
              {item.title}
            </Text>

            {/* DEALS PILL */}
            {dealLabels.length > 0 && (
              <View style={styles.dealRow}>
                <View style={styles.dealPill}>
                  <DiscountBadgeIcon
                    width={Platform.OS === "ios" ? 12 : 10}
                    height={Platform.OS === "ios" ? 12 : 10}
                    color="#108548"
                  />
                  <Text style={styles.dealText} numberOfLines={1}>
                    {dealLabels[currentDealIndex % dealLabels.length]}
                  </Text>
                </View>
              </View>
            )}
          </View>

          {/* ADD TO CART & SIMILAR CTA ROW */}
          {!shouldHideQuickView && (
          <View style={styles.ctaRow}>
            <Pressable
              style={({ pressed }) => [
                isSimple ? styles.viewDetailsBtn : styles.addToBagBtn,
                pressed && { opacity: 0.85 },
              ]}
              onPress={() => {
                if (onQuickAdd && !isSimple) {
                  const now = Date.now();
                  if (now - lastQuickAddTime < QUICK_ADD_DEBOUNCE_MS) {
                    return;
                  }
                  lastQuickAddTime = now;

                  pushPromoClick({
                    creative_name: "Quick Add Button",
                    promo_id: String(item.handle || item.id || ""),
                    promo_name: item.title || "",
                    location_id: "plp",
                    source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
                  });
                  trackQuickAddClicked({
                    productName: item.title || "",
                    productId: String(item.shopifyId || item.id || item.handle || ""),
                    categoryName: item.productType || item.category || "",
                    categoryId: String(item.collectionId || item.categoryId || item.productType || ""),
                    price: currentPrice,
                    comparePrice: currentComparePrice || currentPrice,
                  });
                  onQuickAdd(item, activeVariant?.color || selectedColor);
                } else {
                  handleCardPress();
                }
              }}
            >
              {!isSimple && (
                <PlusIcon width={11} height={11} color="#270F05" strokeWidth={1.8} />
              )}
              <Text style={isSimple ? styles.viewDetailsText : styles.addToBagText}>
                {isSimple ? "View Details" : "Quick Add"}
              </Text>
            </Pressable>

            {!isSimple && onShowSimilar && (
              <Pressable
                style={({ pressed }) => [
                  styles.similarBtn,
                  pressed && { opacity: 0.85 },
                ]}
                hitSlop={8}
                onPress={(e) => {
                  if (e && e.stopPropagation) e.stopPropagation();
                  pushPromoClick({
                    creative_name: "View Similar Button",
                    promo_id: String(item.handle || item.id || ""),
                    promo_name: item.title || "",
                    location_id: "plp",
                    source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
                  });
                  trackViewSimilarClicked();
                  onShowSimilar(item);
                }}
              >
                <ViewSimilarIcon width={17} height={13} color="#270F05" strokeWidth={1.25} />
              </Pressable>
            )}
          </View>
        )}
      </View>
    )}

      <Modal
        visible={showVideoModal}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setShowVideoModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.videoModalContent}>
            <Pressable
              style={styles.closeVideoBtn}
              onPress={() => setShowVideoModal(false)}
            >
              <Ionicons name="close" size={24} color="#fff" />
            </Pressable>
            {videoLoading && !videoMediaUrl ? (
              <ActivityIndicator size="large" color="#fff" style={styles.videoLoader} />
            ) : videoMediaUrl ? (
              <CardVideoPlayer videoMediaUrl={videoMediaUrl} styles={styles} />
            ) : null}
          </View>
        </View>
      </Modal>
    </Pressable>
  );
}

export const resetCardNavigationLock = () => {
  lastGlobalCardNavigationTime = 0;
};

export default memo(ProductCard);

const styles = StyleSheet.create({
  card: {
    flex: 1,
    marginBottom: 10,
    backgroundColor: 'transparent',
  },

  // Website-style card: no box or border; a #FAFAFA image tile with details below it.
  homeCard: {
    backgroundColor: "transparent",
    padding: 0,
    marginBottom: 0,
    position: "relative",
  },

  homeImageWrapper: {
    width: "100%",
    aspectRatio: 1,
    backgroundColor: "#FAFAFA",
    borderRadius: 12,
    overflow: "hidden",
    position: "relative",
    marginBottom: 0,
  },

  homeImageInnerWrap: {
    width: "100%",
    height: "100%",
    backgroundColor: "#FFFFFF", // + tone layer = #FAFAFA
    position: "relative",
    overflow: "hidden",
  },

  homeTopBadges: {
    top: 0,
    left: 0,
    right: 0,
    position: "absolute",
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    zIndex: 10,
  },

  homeBadgePill: {
    backgroundColor: "#F1E4D1",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderTopLeftRadius: 12, // matches the image tile's corner
    borderBottomRightRadius: 8,
    borderTopRightRadius: 0,
    borderBottomLeftRadius: 0,
    alignSelf: "flex-start",
    height: "auto",
  },

  homeAccentBadgePill: {
    backgroundColor: "#B77767",
  },

  homeBadgeText: {
    fontFamily: "Figtree",
    fontSize: 10.5,
    fontWeight: "500",
    color: "#270F05",
    letterSpacing: 0.1,
    includeFontPadding: false,
  },

  homeAccentBadgeText: {
    color: "#FFFFFF",
  },

  homeWishlistBtn: {
    width: 32,
    height: 32,
    marginTop: 6,
    marginRight: 6,
    alignItems: "center",
    justifyContent: "center",
  },

  homeInfoContainer: {
    width: "100%",
    alignItems: "flex-start",
    paddingHorizontal: 2, // text lines up with the image tile's edge
    paddingTop: 10,
    paddingBottom: 4,
    backgroundColor: "transparent",
    gap: 4,
  },

  homeTitle: {
    fontFamily: "Figtree",
    fontSize: 12,
    fontWeight: "400",
    color: "#270F05",
    textAlign: "left",
    width: "100%",
  },

  homePriceRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    justifyContent: "flex-start",
  },

  homePrice: {
    fontFamily: "Figtree",
    fontSize: 13.5,
    fontWeight: "600",
    color: "#5A413F",
    textAlign: "left",
  },

  homeCompare: {
    fontFamily: "Figtree",
    fontSize: 11.5,
    fontWeight: "400",
    color: "#8D8D8D",
    textDecorationLine: "line-through",
    textDecorationColor: "#8D8D8D",
    ...(Platform.OS === "web" ? { textDecorationThickness: "0.8px" } : {}),
  },

  imageWrapper: {
    width: "100%",
    aspectRatio: 1,
    borderRadius: 6,
    backgroundColor: "#FAFAFA",
    overflow: "hidden",
    position: 'relative',
  },

  // White under the tone layer, which brings the whole tile to #FAFAFA.
  imageInnerWrap: {
    flex: 1,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FFFFFF",
  },

  productImage: {
    position: "absolute",
    top: 0,
    left: 0,
    width: "100%",
    height: "100%",
    zIndex: 2,
  },

  // Explicit fill: RN 0.88 native no longer exports StyleSheet.absoluteFillObject
  // (spreading it gives nothing on iOS/Android, so the layer had no size there).
  toneLayer: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 3,
    backgroundColor: PRODUCT_TILE_TONE,
  },

  topBadges: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 6,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    zIndex: 10,
  },

  fastShippingBadge: {
    backgroundColor: '#F1E4D1',
    paddingHorizontal: 10,
    borderTopLeftRadius: 0,
    borderBottomLeftRadius: 0,
    borderTopRightRadius: 0,
    borderBottomRightRadius: 6,
    height: 24,
    overflow: 'hidden',
    justifyContent: 'center',
    alignItems: 'center',
    alignSelf: 'flex-start',
  },

  accentBadge: {
    backgroundColor: '#B77767',
  },

  fastShippingText: {
    fontFamily: "Figtree",
    fontSize: 11,
    fontWeight: '500',
    color: '#270F05',
    letterSpacing: 0.1,
    textAlign: 'center',
    includeFontPadding: false,
  },

  accentBadgeText: {
    color: '#FFFFFF',
  },

  wishlistBtn: {
    width: 30,
    height: 30,
    marginTop: 4,
    justifyContent: 'center',
    alignItems: 'center',
  },

  imagePlaceholder: {
    ...StyleSheet.absoluteFill,
    backgroundColor: "#FAFAFA",
  },

  image: {
    width: "100%",
    height: "100%",
  },

  reelIconWrapper: {
    position: 'absolute',
    bottom: 8,
    right: 8,
    width: 30,
    height: 30,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 10,
  },

  videoIconWrapper: {
    position: 'absolute',
    bottom: 8,
    left: 8,
    width: 30,
    height: 30,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 10,
  },

  carouselProgressContainer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 2,
    backgroundColor: 'rgba(0,0,0,0.05)',
  },

  carouselProgressBar: {
    width: '40%', // Mocking the first item selected
    height: '100%',
    backgroundColor: '#5D4037',
  },

  infoContainer: {
    paddingHorizontal: 4,
    paddingTop: 10,
    paddingBottom: 6,
    flex: 1,
    justifyContent: 'space-between',
    gap: 10,
  },

  infoTopContent: {
    gap: 4,
  },

  dealRow: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 2,
    minHeight: 0,
  },

  dealPill: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "transparent",
    padding: 0,
    gap: Platform.OS === "ios" ? 4 : 3,
    alignSelf: "flex-start",
  },

  dealText: {
    fontFamily: "Figtree",
    color: "#108548",
    fontSize: Platform.OS === "ios" ? 11.5 : 9.5,
    ...(Platform.OS === "ios" ? { lineHeight: 15 } : {}),
    fontWeight: "500",
    letterSpacing: 0.1,
    includeFontPadding: false,
  },

  metaRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 12,
    alignItems: "center",
  },

  colorRow: {
    flexDirection: "row",
    gap: 10,
    alignItems: 'center',
  },

  colorDotWrapper: {
    padding: 2,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'transparent',
  },

  colorDotWrapperActive: {
    borderColor: '#270F05',
  },

  colorDot: {
    width: 16,
    height: 16,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "rgba(0,0,0,0.1)",
  },

  imageRatingBadge: {
    position: 'absolute',
    bottom: 8,
    right: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: 'rgba(255, 255, 255, 0.92)',
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderRadius: 12,
    zIndex: 10,
  },

  imageRatingText: {
    fontFamily: "Figtree",
    fontSize: 10.5,
    fontWeight: '600',
    color: '#270F05',
    includeFontPadding: false,
  },

  imageReviewCountText: {
    fontFamily: "Figtree",
    fontSize: 9.5,
    fontWeight: '400',
    color: '#71717A',
    includeFontPadding: false,
  },

  priceRow: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: 6,
  },

  price: {
    fontFamily: "Figtree",
    fontWeight: "600",
    fontSize: 15,
    color: '#270F05',
    letterSpacing: -0.2,
  },

  compare: {
    fontFamily: "Figtree",
    fontSize: 12,
    fontWeight: "400",
    color: '#8D8D8D',
    textDecorationLine: "line-through",
    textDecorationColor: '#8D8D8D',
    ...(Platform.OS === 'web' ? { textDecorationThickness: '0.6px' } : {}),
  },

  title: {
    fontFamily: "Figtree",
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '400',
    color: '#3A312F',
  },

  weightRatingRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },

  weightText: {
    fontFamily: "Figtree",
    fontSize: 11,
    fontWeight: '400',
    color: '#71717A',
  },

  stockInfoContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },

  stockTextRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: 4,
  },

  stockDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#0E755F',
    marginRight: 5,
  },

  inStockText: {
    fontFamily: "Figtree",
    fontSize: 11,
    color: '#0E755F',
    fontWeight: '500',
  },

  extraStoreBadge: {
    backgroundColor: '#F0FAF5',
    paddingHorizontal: 5,
    paddingVertical: 2,
    borderRadius: 4,
    justifyContent: 'center',
    alignItems: 'center',
  },

  extraStoreText: {
    fontFamily: "Figtree",
    fontSize: 9,
    color: '#0E755F',
    fontWeight: '600',
  },

  ctaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 0,
    width: '100%',
  },

  addToBagBtn: {
    flex: 1,
    height: 32,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingHorizontal: 8,
    borderWidth: 1,
    borderColor: '#3A312F',
    backgroundColor: '#FFFFFF',
    borderRadius: 9999,
  },

  addToBagText: {
    fontFamily: "Figtree",
    fontSize: 11.5,
    fontWeight: '500',
    color: '#270F05',
    textTransform: 'capitalize',
    includeFontPadding: false,
  },

  similarBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#3A312F',
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  viewDetailsBtn: {
    alignSelf: 'flex-start',
    marginTop: 8,
    paddingVertical: Platform.OS === 'ios' ? 8 : 4,
  },
  viewDetailsText: {
    fontFamily: "Figtree",
    fontSize: 12,
    fontWeight: '500',
    color: COLORS.primary,
    textDecorationLine: 'underline',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.85)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  videoModalContent: {
    width: '95%',
    aspectRatio: 1,
    backgroundColor: '#000',
    borderRadius: 24,
    overflow: 'hidden',
    position: 'relative',
    elevation: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
  },
  closeVideoBtn: {
    position: 'absolute',
    top: 12,
    right: 12,
    zIndex: 10,
    padding: 6,
    backgroundColor: 'rgba(0,0,0,0.5)',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
  },
  videoPlayer: {
    width: '100%',
    height: '100%',
  },
  videoLoader: {
    flex: 1,
  },
});
