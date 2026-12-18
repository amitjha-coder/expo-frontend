import AppHeader from "@/components/AppHeader";
import SearchBottomSheet from "@/components/SearchBottomSheet";
import CuratedJewellery from "@/components/Curated";
import HeroSlider from "@/components/HeroSlider";
import SimilarProductsSheet from "@/components/SimilarProductsSheet";
import QuickAddSheet from "@/components/QuickAddSheet";
import ExploreOurRange from "@/components/exploreOurRange";
import ShopBestsellers from "@/components/ShopBestsellers";
import SignatureCollections from "@/components/SignatureCollections";
import ToiEtMoiBanner from "@/components/ToiEtMoiBanner";
import VideoReelRow from "@/components/VideoReelRow";
import LuxuryMarquee from "@/components/LuxuryMarquee";
import ShopByOccasion from "@/components/ShopByOccasion";
import WaysToExplore from "@/components/WaysToExplore";
import GemstoneSection from "@/components/GemstoneSection";
import EveryoneYouLove from "@/components/EveryoneYouLove";
import StoreLocatorSection from "@/components/StoreLocator";
import CustomerReviews from "@/components/CustomerReviews";
import HomeFAQSection from "@/components/HomeFAQSection";
import HomeFooterInfo from "@/components/HomeFooterInfo";
import TrendingNowSection from "@/components/TrendingNowSection";
import EarringsByStyle from "@/components/EarringsByStyle";
import Shimmer from "@/components/Shimmer";
import { Ionicons } from "@expo/vector-icons";
import { COLORS } from "@/constants/colors";
import { TYPOGRAPHY } from "@/constants/typography";
import { pushPromoClick, pushPageView } from "@/lib/analytics";
import { updateFloatingScroll, removeFloatingScroll } from "@/utils/stickyCtaHeight";
// import { fetchTrendingSearches } from "@/lib/api";
import { router, useIsFocused } from "expo-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useRef, useState } from "react";
import { Platform, Animated, FlatList, Pressable, StyleSheet, Text, View, TouchableOpacity, RefreshControl, Easing } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Image } from "expo-image";
import * as ImagePicker from "expo-image-picker";
import { LinearGradient } from "expo-linear-gradient";
import { StatusBar } from "expo-status-bar";
import { useFocusStatusBar } from "@/hooks/useFocusStatusBar";
import {
  SearchIcon,
  StoresFrontIcon,
  VoiceMicIcon,
  CameraPhotoIcon,
} from "@/components/HeaderIcons";


const TOP_ROW_HEIGHT = 56;
const SEARCH_BAR_HEIGHT = 64;
const TOTAL_HEADER_HEIGHT = TOP_ROW_HEIGHT + SEARCH_BAR_HEIGHT;

const HOME_SECTIONS = [
  { key: "search" },
  { key: "categories" },
  { key: "hero" },
  { key: "exploreRange" },
  { key: "bestsellers" },
  { key: "signatureCollections" },
  { key: "purchases" },
  { key: "TrendingNowSection" },
  // { key: "toiEtMoi" }, // Toi et Moi story banner: hidden for now; uncomment to show it again
  { key: "shopByOccasion" },
  { key: "gemstone" },
  { key: "everyoneYouLove" },
  { key: "earringsByStyle" },
  { key: "reels" },
  { key: "store" },
  { key: "reviews" },
];
const SEARCH_HINTS = [
  "Festive earrings",
  "Solitaire rings",
  "Diamond earrings",
  "Gold necklaces",
  "Diamond rings",
  "Gold bangles",
  "9KT Bracelets",
  "Diamond mangalsutras",
  "Gold chains",
  "Daily wear jewellery",
  "Gifting jewellery",
];
import { fetchHomeComponent, API_BASE_URL } from "@/lib/api";

const DEFAULT_CATEGORIES = [
  {
    id: "1784474948155",
    href: "category/bestsellers",
    name: "Bestsellers",
    image: "https://luciraonline.myshopify.com/cdn/shop/files/Best_Seller_jpg_719fedc1-d9a7-44f1-9605-3bbdece90a40_120x120_crop_center.jpg",
  },
  {
    id: "1784474972099",
    href: "category/9kt-collection",
    name: "9KT Collection",
    image: "https://luciraonline.myshopify.com/cdn/shop/files/9KT_jpg_120x120_crop_center.jpg",
  },
  {
    id: "1784476454866",
    href: "category/rings",
    name: "Rings",
    image: "https://luciraonline.myshopify.com/cdn/shop/files/Ring_jpg_e12c9c88-3cf4-46b4-bd74-e1bc2dc6bee2_120x120_crop_center.jpg",
  },
  {
    id: "1784474972596",
    href: "category/earrings",
    name: "Earrings",
    image: "https://luciraonline.myshopify.com/cdn/shop/files/Earring_jpg_4c2fc527-d8d4-430b-aa55-7af74e1de77b_120x120_crop_center.jpg",
  },
  {
    id: "1784474972980",
    href: "category/bracelets",
    name: "Bracelets",
    image: "https://luciraonline.myshopify.com/cdn/shop/files/Bracelet_jpg_120x120_crop_center.jpg",
  },
  {
    id: "1784474973299",
    href: "category/necklace",
    name: "Necklace",
    image: "https://luciraonline.myshopify.com/cdn/shop/files/Pendant_jpg_5f30e325-3874-4403-b865-9206d541e1d5_120x120_crop_center.jpg",
  },
];

const CategoryCollection = () => {
  const { data: rawCategories = [], isLoading } = useQuery({
    queryKey: ["home-component", "categories", API_BASE_URL],
    queryFn: () => fetchHomeComponent("categories"),
    staleTime: 1000 * 60 * 5,
    gcTime: 1000 * 60 * 60 * 24,
  });

  const categories = Array.isArray(rawCategories) && rawCategories.length > 0
    ? rawCategories
    : DEFAULT_CATEGORIES;

  const lastCategoryPressTime = useRef(0);

  const onPressCategory = (item, index) => {
    const now = Date.now();
    if (now - lastCategoryPressTime.current < 800) return;
    lastCategoryPressTime.current = now;

    pushPromoClick({
      creative_name: "Home Category Carousel",
      promo_id: String(item.id || item.href || item.url || item.name || ""),
      promo_name: item.name || "Category",
      promo_position: `Position ${(index ?? 0) + 1}`,
      location_id: "homepage",
      source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
    });
    // Navigate using item.href or item.url
    router.push(`/${item.href || item.url || ""}`);
  };

  const formatCategoryName = (name) => {
    if (!name) return "";
    const str = String(name).trim();
    return str.replace(/\b([A-Za-z]+)\b/g, (match) => {
      if (match.toUpperCase() === "KT") return "KT";
      return match.charAt(0).toUpperCase() + match.slice(1).toLowerCase();
    });
  };

  const renderItem = ({ item, index }) => (
    <Pressable
      onPress={() => onPressCategory(item, index)}
      style={styles.catItemWrap}
    >
      <View style={styles.roundImageOuter}>
        <View style={styles.roundImageInner}>
          <Image
            source={{ uri: item.image || item.img }}
            style={styles.image}
            cachePolicy="memory-disk"
            transition={300}
            contentFit="cover"
          />
        </View>
      </View>
      <Text
        style={styles.catTitle}
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.78}
        maxFontSizeMultiplier={1.08}
        textBreakStrategy="simple"
      >
        {formatCategoryName(item.name)}
      </Text>
    </Pressable>
  );

  if (isLoading && (!categories || categories.length === 0)) {
    return (
      <View style={styles.categoryCurveWrapper}>
        <View style={styles.curveEspressoBackdrop} />
        <View style={styles.sliderContainer}>
          <View style={{ flexDirection: 'row', gap: 12, paddingHorizontal: 16 }}>
            {[1, 2, 3, 4, 5].map((key) => (
              // styles.catItemWrap: 84 wide, 80px round image, 7 gap, 15px title line
              <View key={key} style={{ alignItems: 'center', gap: 7, width: 84 }}>
                <Shimmer width={80} height={80} radius={40} />
                <View style={{ height: 15, justifyContent: 'center' }}>
                  <Shimmer width={60} height={11} radius={5} />
                </View>
              </View>
            ))}
          </View>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.categoryCurveWrapper}>
      <View style={styles.curveEspressoBackdrop} />
      <View style={styles.sliderContainer}>
        <FlatList
          data={categories}
          renderItem={renderItem}
          keyExtractor={(item) => item.id || item.name}
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.listContainer}
        />
      </View>
    </View>
  );
};

const StickySearchBar = ({
  scrollY,
  onPress,
  onVoicePress,
  onPhotoPress,
  onStoresPress,
}) => {
  const fadeAnim = useRef(new Animated.Value(1)).current;
  const slideAnim = useRef(new Animated.Value(0)).current;
  const [hintIndex, setHintIndex] = useState(0);

  useEffect(() => {
    let isMounted = true;
    let timer = null;

    const runTransition = () => {
      // 3 second delay before initiating next transition
      timer = setTimeout(() => {
        if (!isMounted) return;

        // Smooth glide upward & fade out
        Animated.parallel([
          Animated.timing(fadeAnim, {
            toValue: 0,
            duration: 350,
            easing: Easing.bezier(0.4, 0, 0.6, 1),
            useNativeDriver: true,
          }),
          Animated.timing(slideAnim, {
            toValue: -8,
            duration: 350,
            easing: Easing.bezier(0.4, 0, 0.6, 1),
            useNativeDriver: true,
          }),
        ]).start(({ finished }) => {
          if (!finished || !isMounted) return;

          // Switch to the next search hint
          setHintIndex((current) => (current + 1) % SEARCH_HINTS.length);

          // Position below for entrance
          slideAnim.setValue(8);
          fadeAnim.setValue(0);

          // Silky smooth glide upward into place & fade in
          Animated.parallel([
            Animated.timing(fadeAnim, {
              toValue: 1,
              duration: 480,
              easing: Easing.bezier(0.16, 1, 0.3, 1),
              useNativeDriver: true,
            }),
            Animated.timing(slideAnim, {
              toValue: 0,
              duration: 480,
              easing: Easing.bezier(0.16, 1, 0.3, 1),
              useNativeDriver: true,
            }),
          ]).start(({ finished: inFinished }) => {
            if (inFinished && isMounted) {
              runTransition();
            }
          });
        });
      }, 3000);
    };

    runTransition();

    return () => {
      isMounted = false;
      if (timer) clearTimeout(timer);
    };
  }, [fadeAnim, slideAnim]);

  const pillScale = scrollY
    ? scrollY.interpolate({
        inputRange: [0, TOP_ROW_HEIGHT],
        outputRange: [1, 0.985],
        extrapolate: "clamp",
      })
    : 1;

  return (
    <View style={styles.searchStickyContainer}>
      <View style={styles.searchGradientWrap}>
        <Animated.View
          style={[
            styles.searchRow,
            { transform: [{ scale: pillScale }] },
          ]}
        >
          {/* Main Search Pill */}
          <View style={styles.searchPill}>
            <TouchableOpacity
              style={styles.searchPillMain}
              onPress={onPress}
              activeOpacity={0.85}
              accessibilityRole="search"
              accessibilityLabel="Search Lucira Jewelry"
            >
              <SearchIcon width={18} height={18} color="#5A413F" />

              <View style={styles.searchHintWrap}>
                <Animated.Text
                  style={[
                    styles.searchHintWord,
                    {
                      opacity: fadeAnim,
                      transform: [{ translateY: slideAnim }],
                    },
                  ]}
                  numberOfLines={1}
                >
                  Search “{SEARCH_HINTS[hintIndex]}”
                </Animated.Text>
              </View>
            </TouchableOpacity>

            <View style={styles.searchPillDivider} />

            <TouchableOpacity
              style={styles.searchIconBtn}
              onPress={onVoicePress}
              activeOpacity={0.7}
              hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
              accessibilityRole="button"
              accessibilityLabel="Voice search"
            >
              <VoiceMicIcon width={18} height={18} color="#5A413F" />
            </TouchableOpacity>
          </View>
        </Animated.View>
      </View>
    </View>
  );
};

export default function HomeScreen() {
  // Tabs stay mounted, so only the focused tab may own the status bar style
  const isFocused = useIsFocused();
  useFocusStatusBar("light");
  const insets = useSafeAreaInsets();
  const [refreshing, setRefreshing] = useState(false);
  const [similarProduct, setSimilarProduct] = useState(null);
  const queryClient = useQueryClient();
  const similarSheetRef = useRef(null);
  const scrollY = useRef(new Animated.Value(0)).current;
  const searchSheetRef = useRef(null);
  const quickAddSheetRef = useRef(null);
  const [quickAddProductHandle, setQuickAddProductHandle] = useState(null);

  // Silky smooth, hardware-accelerated collapsible header animation (Zero Flicker)
  const headerTranslateY = scrollY.interpolate({
    inputRange: [0, TOP_ROW_HEIGHT],
    outputRange: [0, -TOP_ROW_HEIGHT],
    extrapolate: "clamp",
  });

  useEffect(() => {
    if (!isFocused) {
      removeFloatingScroll("home");
      return;
    }
    const valNow = typeof scrollY.__getValue === "function" ? scrollY.__getValue() : 0;
    updateFloatingScroll("home", valNow > 220);
    const id = scrollY.addListener(({ value }) => {
      updateFloatingScroll("home", value > 220);
    });
    return () => {
      scrollY.removeListener(id);
      removeFloatingScroll("home");
    };
  }, [isFocused, scrollY]);

  useEffect(() => {
    pushPageView({
      page_name: "Homepage",
      screen_name: "HomeScreen",
      location_id: "homepage",
      source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
    });
  }, []);

  const handleShowSimilar = useCallback((product) => {
    setSimilarProduct(product);
    similarSheetRef.current?.present();
  }, []);

  const handleQuickAdd = useCallback((product) => {
    setQuickAddProductHandle(product.handle);
    setTimeout(() => quickAddSheetRef.current?.present(), 50);
  }, []);

  const openSearchSheet = useCallback(() => {
    pushPromoClick({
      creative_name: "Sticky Search Bar",
      promo_id: "search_bar",
      promo_name: "Search Jewelry",
      location_id: "homepage",
      source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
    });
    searchSheetRef.current?.present();
  }, []);

  const openVoiceSearch = useCallback(() => {
    pushPromoClick({
      creative_name: "Sticky Search Bar Voice",
      promo_id: "voice_search_bar",
      promo_name: "Voice Search Jewelry",
      location_id: "homepage",
      source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
    });
    if (typeof searchSheetRef.current?.presentWithVoice === "function") {
      searchSheetRef.current.presentWithVoice();
    } else {
      searchSheetRef.current?.present();
    }
  }, []);

  const lastStoresPressTime = useRef(0);

  const handleStoresPress = useCallback(() => {
    const now = Date.now();
    if (now - lastStoresPressTime.current < 800) return;
    lastStoresPressTime.current = now;

    pushPromoClick({
      creative_name: "Header Stores Tile",
      promo_id: "header_stores_tile",
      promo_name: "Stores Header CTA",
      location_id: "homepage",
      source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
    });
    router.push("/(tabs)/store");
  }, []);

  const handlePhotoSearch = useCallback(async () => {
    try {
      pushPromoClick({
        creative_name: "Header Visual Search",
        promo_id: "header_camera_search",
        promo_name: "Camera Search CTA",
        location_id: "homepage",
        source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
      });

      const { status } = await ImagePicker.requestCameraPermissionsAsync();
      if (status === "granted") {
        const result = await ImagePicker.launchCameraAsync({
          allowsEditing: true,
          quality: 0.8,
        });
        if (!result.canceled && result.assets?.[0]?.uri) {
          router.push({
            pathname: "/search/image-results",
            params: { imageUri: result.assets[0].uri },
          });
          return;
        }
      } else {
        const { status: libStatus } = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (libStatus === "granted") {
          const result = await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ImagePicker.MediaTypeOptions.Images,
            allowsEditing: true,
            quality: 0.8,
          });
          if (!result.canceled && result.assets?.[0]?.uri) {
            router.push({
              pathname: "/search/image-results",
              params: { imageUri: result.assets[0].uri },
            });
            return;
          }
        }
      }
    } catch (err) {
      console.log("Photo search error:", err);
    }
    openSearchSheet();
  }, [openSearchSheet]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["home-content"] }),
        queryClient.invalidateQueries({ queryKey: ["home-component"] }),
        queryClient.invalidateQueries({ queryKey: ["category-products"] }),
      ]);
    } catch (e) {
      console.log("Error during home refresh:", e);
    } finally {
      setRefreshing(false);
    }
  }, [queryClient]);

  const renderHomeSection = useCallback(({ item }) => {
    switch (item.key) {
      case "search":
        return (
          <StickySearchBar
            scrollY={scrollY}
            onPress={openSearchSheet}
            onVoicePress={openVoiceSearch}
            onPhotoPress={handlePhotoSearch}
            onStoresPress={handleStoresPress}
          />
        );
      case "categories":
        return <CategoryCollection />;
      case "hero":
        return <HeroSlider />;
      case "exploreRange":
        return <ExploreOurRange />;
      case "bestsellers":
        return <ShopBestsellers onShowSimilar={handleShowSimilar} onQuickAdd={handleQuickAdd} />;
      case "toiEtMoi":
        return <ToiEtMoiBanner />;
      case "signatureCollections":
        return <SignatureCollections />;
      case "curated":
        return <CuratedJewellery />;
      case "TrendingNowSection":
        return <TrendingNowSection scrollY={scrollY} />;
      case "store":
        return <StoreLocatorSection />;
      case "reviews":
        return <CustomerReviews />;
      case "faq":
        return <HomeFAQSection />;
      case "footerInfo":
        return <HomeFooterInfo />;
      case "reels":
        return <VideoReelRow />;
      case "marquee":
        return <LuxuryMarquee />;
      case "shopByOccasion":
        return <ShopByOccasion />;
      case "waysToExplore":
        return <WaysToExplore />;
      case "gemstone":
        return <GemstoneSection onShowSimilar={handleShowSimilar} onQuickAdd={handleQuickAdd} />;
      case "everyoneYouLove":
        return <EveryoneYouLove />;
      case "earringsByStyle":
        return <EarringsByStyle />;
      default:
        return null;
    }
  }, [scrollY, openSearchSheet, openVoiceSearch, handlePhotoSearch, handleStoresPress, handleShowSimilar, handleQuickAdd]);

  return (
    <View style={{ flex: 1, backgroundColor: "#270F05", overflow: "hidden" }}>
      {isFocused && <StatusBar style="light" backgroundColor="#270F05" />}
      {/* 1. Status Bar Safe Area Top (Solid #270F05) */}
      <View style={{ height: insets.top, backgroundColor: "#270F05", zIndex: 100 }} />

      {/* 2. Main FlatList (Top-down RefreshControl on iOS & Android + Sticky Search Bar) */}
      <Animated.FlatList
        data={HOME_SECTIONS}
        keyExtractor={(item) => item.key}
        style={{ flex: 1, backgroundColor: "#270F05" }}
        contentContainerStyle={{
          paddingBottom: Math.max(insets.bottom, 16) + (Platform.OS === "ios" ? 116 : 108),
          backgroundColor: "#fff",
        }}
        renderItem={renderHomeSection}
        ListHeaderComponent={
          <View style={styles.headerTopRowWrap}>
            <AppHeader
              home
              showWishlist
              showCart
              showHomeSearch={false}
              scrollY={scrollY}
            />
          </View>
        }
        stickyHeaderIndices={[1]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        scrollEventThrottle={16}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={[COLORS.primary]}
            tintColor="#E8C48A"
            progressBackgroundColor="#FFFFFF"
          />
        }
        removeClippedSubviews={Platform.OS === 'android' ? false : true}
        initialNumToRender={8}
        maxToRenderPerBatch={4}
        windowSize={11}
        onScroll={Animated.event(
          [{ nativeEvent: { contentOffset: { y: scrollY } } }],
          { useNativeDriver: true }
        )}
      />

      <SearchBottomSheet ref={searchSheetRef} />

      <SimilarProductsSheet
        ref={similarSheetRef}
        product={similarProduct}
      />

      <QuickAddSheet
        ref={quickAddSheetRef}
        productHandle={quickAddProductHandle}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  categorySection: {
    alignItems: 'center',
    marginBottom: 24
  },
  categoryCurveWrapper: {
    backgroundColor: "#FFFFFF",
    width: "100%",
    position: "relative",
    borderWidth: 0,
    borderBottomWidth: 0,
  },
  curveEspressoBackdrop: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: 32,
    backgroundColor: "#270F05",
  },
  sliderContainer: {
    paddingTop: 18,
    paddingBottom: 4,
    backgroundColor: "#FFFFFF",
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderWidth: 0,
    borderBottomWidth: 0,
    overflow: "hidden",
  },
  floatingHeaderContainer: {
    position: "absolute",
    left: 0,
    right: 0,
    zIndex: 50,
    backgroundColor: "transparent",
  },
  headerTopRowWrap: {
    minHeight: TOP_ROW_HEIGHT,
    backgroundColor: "#270F05",
  },
  searchStickyContainer: {
    backgroundColor: "#270F05",
    overflow: "hidden",
    zIndex: 500,
    ...Platform.select({
      ios: {
        shadowOpacity: 0,
      },
      android: {
        elevation: 0,
      },
      web: {
        boxShadow: "none",
      },
    }),
  },
  searchGradientWrap: {
    paddingTop: 4,
    paddingBottom: 14,
    width: "100%",
    backgroundColor: "#270F05",
  },
  searchRow: {
    paddingHorizontal: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  searchPill: {
    flex: 1,
    height: 46,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.9)",
    borderRadius: 14,
    flexDirection: "row",
    alignItems: "center",
    paddingLeft: 14,
    paddingRight: 6,
    gap: 8,
    ...Platform.select({
      ios: {
        shadowColor: "rgba(39, 15, 5, 0.22)",
        shadowOffset: { width: 0, height: 6 },
        shadowOpacity: 1,
        shadowRadius: 18,
      },
      android: {
        elevation: 4,
      },
      web: {
        boxShadow: "0 6px 18px rgba(39, 15, 5, 0.22)",
      },
    }),
  },
  searchHintWrap: {
    flex: 1,
    minWidth: 0,
    flexDirection: "row",
    alignItems: "center",
    overflow: "hidden",
  },
  searchPillMain: {
    flex: 1,
    height: "100%",
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  searchPillDivider: {
    width: 1,
    height: 18,
    backgroundColor: "rgba(90, 65, 63, 0.14)",
  },
  searchHintPrefix: {
    fontFamily: "Figtree",
    fontSize: 14,
    color: "#71717A",
    fontWeight: "400",
    includeFontPadding: false,
  },
  searchHintWord: {
    fontFamily: "Figtree",
    fontSize: 14,
    color: "#111111",
    fontWeight: "400",
    flex: 1,
    includeFontPadding: false,
  },
  searchActionsRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  searchIconBtn: {
    width: 34,
    height: 34,
    alignItems: "center",
    justifyContent: "center",
  },
  storesBtn: {
    width: 58,
    height: 46,
    borderRadius: 14,
    overflow: "hidden",
    ...Platform.select({
      ios: {
        shadowColor: "rgba(175, 124, 62, 0.35)",
        shadowOffset: { width: 0, height: 3 },
        shadowOpacity: 1,
        shadowRadius: 10,
      },
      android: {
        elevation: 3,
      },
      web: {
        boxShadow: "0 3px 10px rgba(175, 124, 62, 0.35)",
      },
    }),
  },
  storesPill: {
    width: 58,
    height: 46,
    borderRadius: 14,
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    gap: 2,
  },
  storesText: {
    fontFamily: "Figtree",
    fontSize: 11,
    fontWeight: "700",
    color: "#270F05",
    includeFontPadding: false,
    lineHeight: 13,
  },
  searchSheet: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  searchSheetHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  searchSheetInputBox: {
    flex: 1,
    height: 44,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 12,
    borderRadius: 10,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  searchSheetInput: {
    ...TYPOGRAPHY.body,
    flex: 1,
    color: COLORS.textPrimary,
    paddingVertical: 0,
  },
  searchCancel: {
    height: 44,
    justifyContent: "center",
  },
  searchCancelText: {
    ...TYPOGRAPHY.label,
    color: COLORS.primary,
  },
  searchLoader: {
    marginTop: 24,
  },
  searchResultsList: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 28,
  },
  searchSection: {
    paddingTop: 8,
  },
  searchSectionTitle: {
    ...TYPOGRAPHY.overline,
    color: COLORS.textMuted,
    marginTop: 12,
    marginBottom: 6,
  },
  collectionResult: {
    minHeight: 58,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: Platform.OS === 'ios' ? 12 : 8,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  collectionResultImage: {
    width: 40,
    height: 40,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.surface,
  },
  collectionResultTitle: {
    ...TYPOGRAPHY.body,
    flex: 1,
    color: COLORS.textPrimary,
  },
  searchResult: {
    minHeight: 88,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: Platform.OS === 'ios' ? 14 : 10,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  searchResultImage: {
    width: 64,
    height: 64,
    borderRadius: 8,
    backgroundColor: COLORS.surface,
  },
  searchResultInfo: {
    flex: 1,
    minWidth: 0,
  },
  searchResultTitle: {
    ...TYPOGRAPHY.body,
    color: COLORS.textPrimary,
  },
  searchResultPrice: {
    ...TYPOGRAPHY.label,
    color: COLORS.textPrimary,
    marginTop: 4,
    fontWeight: "700",
  },
  searchEmpty: {
    alignItems: "center",
    paddingHorizontal: 24,
    paddingVertical: 32,
  },
  searchEmptyTitle: {
    ...TYPOGRAPHY.label,
    color: COLORS.textPrimary,
    fontWeight: "600",
  },
  searchEmptyText: {
    ...TYPOGRAPHY.bodySmall,
    color: COLORS.textMuted,
    marginTop: 6,
    textAlign: "center",
  },
  viewAllSearch: {
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    marginTop: 14,
    marginBottom: 8,
    paddingHorizontal: 14,
    borderRadius: 8,
    backgroundColor: COLORS.primary,
  },
  viewAllSearchText: {
    ...TYPOGRAPHY.label,
    maxWidth: "84%",
    color: COLORS.white,
    fontWeight: "600",
  },
  listContainer: {
    paddingHorizontal: 16,
    gap: 12,
  },
  catItemWrap: {
    width: 84,
    alignItems: "center",
    gap: 7,
  },
  roundImageOuter: {
    width: 80,
    height: 80,
    borderRadius: 40,
    borderWidth: 1.2,
    borderColor: "#D9BC90",
    padding: 1.5,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FFFFFF",
  },
  roundImageInner: {
    width: "100%",
    height: "100%",
    borderRadius: 38,
    overflow: "hidden",
    backgroundColor: "#FBEFDD",
  },
  image: {
    width: "100%",
    height: "100%",
    contentFit: "cover",
  },
  catTitle: {
    fontFamily: "Figtree",
    fontSize: 12,
    fontWeight: "500",
    color: "#111111",
    width: "100%",
    paddingHorizontal: 2,
    textAlign: "center",
    lineHeight: 15,
    includeFontPadding: false,
    textTransform: "capitalize",
  },
  trendingContainer: {
    marginTop: 32,
  },
  trendingList: {
    paddingHorizontal: 16,
    paddingTop: 16,
    gap: 12,
  },
  trendingCardSlot: {
    width: 160,
  },
});
