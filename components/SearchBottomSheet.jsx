import React, {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  Platform,
  ActivityIndicator,
  Animated,
  Easing,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  Keyboard,
  TouchableOpacity,
  ScrollView as RNScrollView,
} from "react-native";
import { ScrollView as RNGHScrollView } from "react-native-gesture-handler";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Image as ExpoImage } from "expo-image";
import {
  BottomSheetBackdrop,
  BottomSheetFlatList,
  BottomSheetScrollView,
  BottomSheetModal,
} from "@gorhom/bottom-sheet";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import {
  trackProductSearchClick,
  searchProducts,
  fetchHomeComponent,
  fetchAnalyticsSearch,
  API_BASE_URL,
} from "../lib/api";
import { pushPromoClick, logSearch } from "@/lib/analytics";
import { SearchIcon, VoiceMicIcon } from "@/components/HeaderIcons";
import { useVoiceSearch } from "@/hooks/useVoiceSearch";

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

const DEFAULT_CATEGORIES = [
  {
    id: "1784474948155",
    href: "category/bestsellers",
    name: "Bestsellers",
    image:
      "https://luciraonline.myshopify.com/cdn/shop/files/Best_Seller_jpg_719fedc1-d9a7-44f1-9605-3bbdece90a40_120x120_crop_center.jpg",
  },
  {
    id: "1784474972099",
    href: "category/9kt-collection",
    name: "9KT Collection",
    image:
      "https://luciraonline.myshopify.com/cdn/shop/files/9KT_jpg_120x120_crop_center.jpg",
  },
  {
    id: "1784476454866",
    href: "category/rings",
    name: "Rings",
    image:
      "https://luciraonline.myshopify.com/cdn/shop/files/Ring_jpg_e12c9c88-3cf4-46b4-bd74-e1bc2dc6bee2_120x120_crop_center.jpg",
  },
  {
    id: "1784474972596",
    href: "category/earrings",
    name: "Earrings",
    image:
      "https://luciraonline.myshopify.com/cdn/shop/files/Earring_jpg_4c2fc527-d8d4-430b-aa55-7af74e1de77b_120x120_crop_center.jpg",
  },
  {
    id: "1784474972980",
    href: "category/bracelets",
    name: "Bracelets",
    image:
      "https://luciraonline.myshopify.com/cdn/shop/files/Bracelet_jpg_120x120_crop_center.jpg",
  },
  {
    id: "1784474973299",
    href: "category/necklace",
    name: "Necklace",
    image:
      "https://luciraonline.myshopify.com/cdn/shop/files/Pendant_jpg_5f30e325-3874-4403-b865-9206d541e1d5_120x120_crop_center.jpg",
  },
];



const DEFAULT_TRENDING = [
  "Solitaire Rings",
  "Diamond Mangalsutra",
  "Daily Wear Earrings",
  "Gold Necklaces",
  "9KT Gold Rings",
  "Tennis Bracelets",
];

const formatCategoryName = (name) => {
  if (!name) return "";
  const str = String(name).trim();
  return str.replace(/\b([A-Za-z]+)\b/g, (match) => {
    if (match.toUpperCase() === "KT") return "KT";
    return match.charAt(0).toUpperCase() + match.slice(1).toLowerCase();
  });
};

const ScrollComponent = Platform.OS === "web" ? RNScrollView : RNGHScrollView;

const HorizontalSlider = ({ children, style, contentContainerStyle }) => {
  const scrollRef = useRef(null);

  useEffect(() => {
    if (Platform.OS !== "web" || !scrollRef.current) return;
    const node = scrollRef.current?.getScrollableNode?.() || scrollRef.current;
    if (!node || typeof node.addEventListener !== "function") return;

    let isDown = false;
    let startX = 0;
    let scrollLeft = 0;
    let hasDragged = false;

    const onMouseDown = (e) => {
      if (e.button !== 0) return;
      isDown = true;
      hasDragged = false;
      startX = e.pageX;
      scrollLeft = node.scrollLeft || 0;
    };

    const onMouseMove = (e) => {
      if (!isDown) return;
      const walk = e.pageX - startX;
      if (Math.abs(walk) > 4) {
        hasDragged = true;
        // Stop bubbling to parent bottom sheet pan gesture handler!
        if (e.stopPropagation) e.stopPropagation();
      }
      node.scrollLeft = scrollLeft - walk;
    };

    const onMouseUp = (e) => {
      if (hasDragged && e.stopPropagation) {
        e.stopPropagation();
      }
      isDown = false;
    };

    const onMouseLeave = () => {
      isDown = false;
    };

    const onClickCapture = (e) => {
      if (hasDragged) {
        e.stopPropagation();
        e.preventDefault();
        hasDragged = false;
      }
    };

    node.addEventListener("mousedown", onMouseDown);
    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("mouseup", onMouseUp);
    node.addEventListener("mouseleave", onMouseLeave);
    node.addEventListener("click", onClickCapture, true);

    return () => {
      node.removeEventListener("mousedown", onMouseDown);
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mouseup", onMouseUp);
      node.removeEventListener("mouseleave", onMouseLeave);
      node.removeEventListener("click", onClickCapture, true);
    };
  }, []);

  return (
    <ScrollComponent
      ref={scrollRef}
      horizontal={true}
      showsHorizontalScrollIndicator={false}
      nestedScrollEnabled={true}
      directionalLockEnabled={true}
      keyboardShouldPersistTaps="handled"
      style={[
        style,
        Platform.OS === "web" && {
          touchAction: "pan-x",
          overflowX: "auto",
          overflowY: "hidden",
        },
      ]}
      contentContainerStyle={contentContainerStyle}
    >
      {children}
    </ScrollComponent>
  );
};

const SearchBottomSheet = forwardRef((props, ref) => {
  const [searchTerm, setSearchTerm] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const searchInputRef = useRef(null);
  const modalRef = useRef(null);
  const voiceStartTimerRef = useRef(null);
  const [micPulseAnim] = useState(() => new Animated.Value(1));

  const handleVoiceTranscript = useCallback((transcript) => {
    setSearchTerm(transcript);
  }, []);

  const handleVoiceFinalResult = useCallback((finalText) => {
    const trimmed = String(finalText || "").trim();
    if (!trimmed) return;
    setSearchTerm(trimmed);
    setDebouncedSearch(trimmed);
  }, []);

  const {
    isListening,
    voiceError,
    startVoiceSearch,
    stopVoiceSearch,
    abortVoiceSearch,
    toggleVoiceSearch,
    clearVoiceError,
  } = useVoiceSearch({
    onTranscript: handleVoiceTranscript,
    onFinalResult: handleVoiceFinalResult,
  });

  useEffect(() => {
    return () => {
      if (voiceStartTimerRef.current) {
        clearTimeout(voiceStartTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!isListening) {
      micPulseAnim.stopAnimation();
      micPulseAnim.setValue(1);
      return;
    }
    const pulseLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(micPulseAnim, {
          toValue: 1.16,
          duration: 550,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(micPulseAnim, {
          toValue: 1,
          duration: 550,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ])
    );
    pulseLoop.start();
    return () => {
      pulseLoop.stop();
    };
  }, [isListening, micPulseAnim]);

  useImperativeHandle(
    ref,
    () => ({
      present: (...args) => modalRef.current?.present(...args),
      dismiss: (...args) => modalRef.current?.dismiss(...args),
      close: (...args) => modalRef.current?.close(...args),
      expand: (...args) => modalRef.current?.expand(...args),
      collapse: (...args) => modalRef.current?.collapse(...args),
      snapToIndex: (...args) => modalRef.current?.snapToIndex(...args),
      snapToPosition: (...args) => modalRef.current?.snapToPosition(...args),
      forceClose: (...args) => modalRef.current?.forceClose(...args),
      presentWithVoice: () => {
        modalRef.current?.present();
        if (voiceStartTimerRef.current) {
          clearTimeout(voiceStartTimerRef.current);
        }
        voiceStartTimerRef.current = setTimeout(() => {
          voiceStartTimerRef.current = null;
          Keyboard.dismiss();
          startVoiceSearch();
        }, 220);
      },
    }),
    [startVoiceSearch]
  );

  const handleSheetDismiss = useCallback(() => {
    if (voiceStartTimerRef.current) {
      clearTimeout(voiceStartTimerRef.current);
      voiceStartTimerRef.current = null;
    }
    abortVoiceSearch();
  }, [abortVoiceSearch]);

  const handleMicPress = useCallback(() => {
    if (!isListening) {
      Keyboard.dismiss();
    }
    toggleVoiceSearch();
  }, [isListening, toggleVoiceSearch]);

  // Exactly like DeliveryLocationSheet: smooth floating modal (88%) that does not touch the top of screen
  const snapPoints = useMemo(() => ["88%"], []);
  const [recentSearches, setRecentSearches] = useState([]);

  // Animated cycling hint matching outside header
  const [hintIndex, setHintIndex] = useState(0);
  const fadeAnim = useRef(new Animated.Value(1)).current;
  const slideAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    let isMounted = true;
    let timer;

    const runTransition = () => {
      timer = setTimeout(() => {
        if (!isMounted) return;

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

          setHintIndex((current) => (current + 1) % SEARCH_HINTS.length);

          slideAnim.setValue(8);
          fadeAnim.setValue(0);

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

  useEffect(() => {
    loadRecentSearches();
  }, []);

  const loadRecentSearches = async () => {
    try {
      const stored = await AsyncStorage.getItem("@recent_searches");
      if (stored) {
        setRecentSearches(JSON.parse(stored));
      }
    } catch (e) {
      console.log("Failed to load recent searches", e);
    }
  };

  const saveRecentSearch = async (term) => {
    if (!term || term.length < 2) return;
    try {
      let searches = [...recentSearches];
      searches = searches.filter((s) => s.toLowerCase() !== term.toLowerCase());
      searches.unshift(term);
      if (searches.length > 6) searches = searches.slice(0, 6);
      setRecentSearches(searches);
      await AsyncStorage.setItem("@recent_searches", JSON.stringify(searches));
    } catch (e) {
      console.log("Failed to save recent search", e);
    }
  };

  const removeRecentSearch = async (termToRemove) => {
    try {
      const updated = recentSearches.filter((t) => t !== termToRemove);
      setRecentSearches(updated);
      await AsyncStorage.setItem("@recent_searches", JSON.stringify(updated));
    } catch (e) {
      console.log("Failed to remove recent search", e);
    }
  };

  const clearRecentSearches = async () => {
    try {
      setRecentSearches([]);
      await AsyncStorage.removeItem("@recent_searches");
    } catch (e) {
      console.log("Failed to clear recent searches", e);
    }
  };

  useEffect(() => {
    const timeout = setTimeout(() => {
      setDebouncedSearch(searchTerm.trim());
    }, 400);
    return () => clearTimeout(timeout);
  }, [searchTerm]);

  const {
    data: searchData,
    isFetching: isSearching,
    isError: isSearchError,
  } = useQuery({
    queryKey: ["global-search", debouncedSearch],
    queryFn: () =>
      searchProducts({
        query: debouncedSearch,
        limit: 8,
        collectionLimit: 4,
        lite: true,
      }),
    enabled: debouncedSearch.length >= 2,
    staleTime: 1000 * 60 * 5,
  });

  const { data: rawCategories = [] } = useQuery({
    queryKey: ["home-component", "categories", API_BASE_URL],
    queryFn: () => fetchHomeComponent("categories"),
    staleTime: 1000 * 60 * 5,
    gcTime: 1000 * 60 * 60 * 24,
  });

  const categories =
    Array.isArray(rawCategories) && rawCategories.length > 0
      ? rawCategories
      : DEFAULT_CATEGORIES;

  const { data: analyticalData, isLoading: isLoadingTrending } = useQuery({
    queryKey: ["home-component", "analytical-section", API_BASE_URL],
    queryFn: () => fetchHomeComponent("analytical-section"),
    enabled: debouncedSearch.length < 2,
    staleTime: __DEV__ ? 0 : 1000 * 60 * 60,
  });

  const { data: ga4SearchesData } = useQuery({
    queryKey: ["home-component", "ga4-search-queries", API_BASE_URL],
    queryFn: () => fetchHomeComponent("ga4-search-queries"),
    enabled: debouncedSearch.length < 2,
    staleTime: __DEV__ ? 0 : 1000 * 60 * 60,
  });

  const mostSearchedGA4 = Array.isArray(ga4SearchesData) ? ga4SearchesData : [];
  const trendingQueries =
    mostSearchedGA4.length > 0
      ? mostSearchedGA4.map((q) => q.term || q)
      : DEFAULT_TRENDING;

  const trendingProducts = analyticalData?.trending?.products || [];
  const searchResults = searchData?.products || [];
  const searchCollections = searchData?.collections || [];

  const lastSheetNavTime = useRef(0);

  const closeSheet = useCallback(() => {
    modalRef.current?.dismiss();
  }, []);

  const handleSearchCollectionPress = (handle, title) => {
    const now = Date.now();
    if (now - lastSheetNavTime.current < 800) return;
    lastSheetNavTime.current = now;
    pushPromoClick({
      creative_name: "Search Result Collection",
      promo_id: String(handle || ""),
      promo_name: title || handle || "Search Collection",
      location_id: "homepage",
      source:
        Platform.OS === "ios"
          ? "iOS"
          : Platform.OS === "android"
          ? "Android"
          : "Web",
    });
    saveRecentSearch(title || handle);
    closeSheet();
    router.push(`/category/${handle}`);
  };

  const handleSelectQuery = (term) => {
    const now = Date.now();
    if (now - lastSheetNavTime.current < 800) return;
    lastSheetNavTime.current = now;
    pushPromoClick({
      creative_name: "Search Bar Term",
      promo_id: term,
      promo_name: term,
      location_id: "homepage",
      source:
        Platform.OS === "ios"
          ? "iOS"
          : Platform.OS === "android"
          ? "Android"
          : "Web",
    });
    saveRecentSearch(term);
    closeSheet();
    router.push({ pathname: `/search/[query]`, params: { query: term } });
  };

  const handleViewAllSearch = () => {
    const now = Date.now();
    if (now - lastSheetNavTime.current < 800) return;
    lastSheetNavTime.current = now;
    const q = debouncedSearch.trim() || searchTerm.trim();
    if (!q) return;

    pushPromoClick({
      creative_name: "Search Bar Term",
      promo_id: q,
      promo_name: q,
      location_id: "homepage",
      source:
        Platform.OS === "ios"
          ? "iOS"
          : Platform.OS === "android"
          ? "Android"
          : "Web",
    });

    saveRecentSearch(q);
    closeSheet();
    const queryLower = q.toLowerCase();

    const categoryMap = {
      rings: "rings",
      ring: "rings",
      necklaces: "necklaces",
      necklace: "necklaces",
      earrings: "earrings",
      earring: "earrings",
      bracelets: "bracelets",
      bracelet: "bracelets",
      bangles: "bangles",
      bangle: "bangles",
      chains: "chains",
      chain: "chains",
      pendants: "pendants",
      pendant: "pendants",
      mangalsutra: "mangalsutras",
      mangalsutras: "mangalsutras",
      solitaires: "solitaires",
      solitaire: "solitaires",
    };

    if (categoryMap[queryLower]) {
      // The /search results screen logs view_search_results itself; a category
      // redirect skips that screen, so log it here instead.
      logSearch({ search_term: q });
      router.push(`/category/${categoryMap[queryLower]}`);
    } else {
      router.push(`/search/${encodeURIComponent(q)}`);
    }
  };

  const renderBackdrop = useCallback(
    (props) => (
      <BottomSheetBackdrop
        {...props}
        appearsOnIndex={0}
        disappearsOnIndex={-1}
        pressBehavior="close"
        opacity={0.45}
      />
    ),
    []
  );

  const renderSearchResult = ({ item }) => (
    <Pressable
      style={({ pressed }) => [
        styles.searchResult,
        pressed && styles.searchResultPressed,
      ]}
      onPress={() => {
        pushPromoClick({
          creative_name: "Search Result Product",
          promo_id: String(item.shopifyId || item.id || item.handle || ""),
          promo_name: item.title || "Search Product",
          location_id: "homepage",
          product_id: String(item.shopifyId || item.id || ""),
          price: item.price,
          source:
            Platform.OS === "ios"
              ? "iOS"
              : Platform.OS === "android"
              ? "Android"
              : "Web",
        });
        trackProductSearchClick(item.shopifyId);
        if (item.title) saveRecentSearch(item.title);
        closeSheet();
        router.push(`/products/${item.handle}`);
      }}
    >
      <View style={styles.searchResultImageWrap}>
        {item.image ? (
          <ExpoImage
            source={{ uri: item.image }}
            style={styles.searchResultImage}
            contentFit="cover"
            transition={150}
          />
        ) : (
          <View style={[styles.searchResultImage, styles.placeholderImage]} />
        )}
      </View>
      <View style={styles.searchResultInfo}>
        <Text style={styles.searchResultTitle} numberOfLines={2}>
          {item.title}
        </Text>
        <View style={styles.searchResultMeta}>
          <Text style={styles.searchResultPrice}>
            ₹{Number(item.price || 0).toLocaleString("en-IN")}
          </Text>
          {item.reviews?.count > 0 && (
            <View style={styles.ratingBadge}>
              <Text style={styles.searchResultRating}>
                ★ {item.reviews.average}
              </Text>
            </View>
          )}
        </View>
      </View>
      <Ionicons name="chevron-forward" size={15} color="#D1C4C2" />
    </Pressable>
  );

  const renderSearchListHeader = () => (
    <View style={styles.resultsHeaderContainer}>
      {searchCollections.length > 0 && (
        <View style={styles.collectionSection}>
          <Text style={styles.sectionHeader}>COLLECTIONS</Text>
          {searchCollections.map((item) => (
            <Pressable
              key={item.id || item.handle}
              style={({ pressed }) => [
                styles.collectionResult,
                pressed && styles.collectionResultPressed,
              ]}
              onPress={() =>
                handleSearchCollectionPress(item.handle, item.title)
              }
            >
              <View style={styles.collectionResultImageWrap}>
                {item.image ? (
                  <ExpoImage
                    source={{ uri: item.image }}
                    style={styles.collectionResultImage}
                    contentFit="cover"
                  />
                ) : (
                  <View
                    style={[
                      styles.collectionResultImage,
                      styles.placeholderImage,
                    ]}
                  />
                )}
              </View>
              <Text style={styles.collectionResultTitle} numberOfLines={1}>
                {item.title}
              </Text>
              <Ionicons name="chevron-forward" size={15} color="#D1C4C2" />
            </Pressable>
          ))}
        </View>
      )}

      {searchResults.length > 0 && (
        <Text
          style={[styles.sectionHeader, { marginTop: 14, marginBottom: 8 }]}
        >
          PRODUCTS
        </Text>
      )}
    </View>
  );

  const renderSearchListFooter = () =>
    debouncedSearch.length >= 2 && !isSearchError ? (
      <Pressable
        style={({ pressed }) => [
          styles.viewAllSearch,
          pressed && { opacity: 0.9, transform: [{ scale: 0.99 }] },
        ]}
        onPress={handleViewAllSearch}
      >
        <Text style={styles.viewAllSearchText} numberOfLines={1}>
          View All Results for "{debouncedSearch}"
        </Text>
        <Ionicons name="arrow-forward" size={17} color="#FFFFFF" />
      </Pressable>
    ) : null;

  return (
    <BottomSheetModal
      ref={modalRef}
      index={0}
      snapPoints={snapPoints}
      enableDynamicSizing={false}
      enablePanDownToClose
      onDismiss={handleSheetDismiss}
      backdropComponent={renderBackdrop}
      containerStyle={styles.sheetModalContainer}
      keyboardBehavior={Platform.OS === "web" ? "none" : "interactive"}
      keyboardBlurBehavior="restore"
      android_keyboardInputMode="adjustResize"
      backgroundStyle={styles.sheetBackground}
      handleComponent={null}
      enableContentPanningGesture={false}
      activeOffsetY={[-15, 15]}
      failOffsetX={[-10, 10]}
    >
      <View style={styles.searchSheet}>
        {/* TOP SEARCH BAR HEADER */}
        <View style={styles.searchSheetHeader}>
          {/* SEARCH PILL (EXACT SAME AS OUTSIDE HEADER PILL: RADIUS 14, HEIGHT 46, SEARCHICON, CHANGING ANIMATION) */}
          <View style={styles.searchSheetInputBox}>
            <SearchIcon width={18} height={18} color="#5A413F" />

            <View style={styles.inputAndHintWrap}>
              <TextInput
                ref={searchInputRef}
                value={searchTerm}
                onChangeText={(text) => {
                  clearVoiceError();
                  if (isListening) abortVoiceSearch();
                  setSearchTerm(text);
                }}
                placeholder=""
                returnKeyType="search"
                onSubmitEditing={handleViewAllSearch}
                autoCorrect={false}
                autoCapitalize="none"
                style={styles.searchSheetInput}
              />

              {!searchTerm && (
                <View pointerEvents="none" style={styles.animatedHintContainer}>
                  {isListening ? (
                    <Text style={styles.listeningHintText} numberOfLines={1}>
                      Listening...
                    </Text>
                  ) : (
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
                  )}
                </View>
              )}
            </View>

            <View style={styles.searchInputActions}>
              {!!searchTerm && (
                <Pressable
                  hitSlop={10}
                  onPress={() => {
                    clearVoiceError();
                    setSearchTerm("");
                    searchInputRef.current?.clear();
                  }}
                >
                  <Ionicons name="close-circle" size={18} color="#A89895" />
                </Pressable>
              )}

              <Pressable
                hitSlop={8}
                onPress={handleMicPress}
                style={({ pressed }) => [
                  styles.micBtn,
                  isListening && styles.micBtnActive,
                  pressed && { opacity: 0.78 },
                ]}
                accessibilityRole="button"
                accessibilityLabel={isListening ? "Stop voice search" : "Start voice search"}
              >
                <Animated.View style={isListening ? { transform: [{ scale: micPulseAnim }] } : undefined}>
                  <VoiceMicIcon
                    width={17}
                    height={17}
                    color={isListening ? "#FFFFFF" : "#5A413F"}
                  />
                </Animated.View>
              </Pressable>
            </View>
          </View>
          <Pressable
            onPress={closeSheet}
            hitSlop={8}
            style={styles.searchCancel}
          >
            <Text style={styles.searchCancelText}>Cancel</Text>
          </Pressable>
        </View>

        {(isListening || !!voiceError) && (
          <View
            style={[
              styles.voiceStatusBanner,
              voiceError && !isListening && styles.voiceErrorBanner,
            ]}
          >
            <View style={styles.voiceStatusLeft}>
              <View
                style={[
                  styles.voiceDot,
                  isListening ? styles.voiceDotActive : styles.voiceDotError,
                ]}
              />
              <Text
                style={[
                  styles.voiceStatusText,
                  voiceError && !isListening && styles.voiceErrorText,
                ]}
                numberOfLines={2}
              >
                {isListening
                  ? 'Listening... Try "9KT bracelet" or "solitaire ring"'
                  : voiceError}
              </Text>
            </View>
            <Pressable
              onPress={isListening ? stopVoiceSearch : startVoiceSearch}
              hitSlop={8}
              style={styles.voiceActionPill}
            >
              <Text style={styles.voiceActionPillText}>
                {isListening ? "Done" : "Retry"}
              </Text>
            </Pressable>
          </View>
        )}

        {/* LOADING INDICATOR */}
        {isSearching && (
          <View style={styles.loaderWrap}>
            <ActivityIndicator size="small" color="#5A413F" />
            <Text style={styles.loaderText}>Searching catalog...</Text>
          </View>
        )}

        {/* DISCOVERY CONTENT (INSPIRATION MATCHED) */}
        {!isSearching && debouncedSearch.length < 2 && (
          <View style={styles.searchEmptyContainer}>
            <BottomSheetScrollView
              keyboardDismissMode="on-drag"
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.scrollContent}
            >
              {/* 1. RECENT SEARCHES (HORIZONTAL SLIDER) */}
              {recentSearches.length > 0 && (
                <>
                  <View style={styles.sectionBlock}>
                    <View style={styles.sectionHeaderRow}>
                      <Text style={styles.sectionHeader}>RECENT SEARCHES</Text>
                      <Pressable hitSlop={10} onPress={clearRecentSearches}>
                        <Text style={styles.clearAllText}>Clear All</Text>
                      </Pressable>
                    </View>
                    <HorizontalSlider
                      contentContainerStyle={styles.recentChipsSlider}
                    >
                      {recentSearches.map((term, index) => (
                        <View key={index} style={styles.recentChip}>
                          <Pressable
                            style={styles.recentChipPressable}
                            onPress={() => {
                              pushPromoClick({
                                creative_name: "Search Recent Term",
                                promo_id: term,
                                promo_name: term,
                                location_id: "homepage",
                                source:
                                  Platform.OS === "ios"
                                    ? "iOS"
                                    : Platform.OS === "android"
                                    ? "Android"
                                    : "Web",
                              });
                              setSearchTerm(term);
                            }}
                          >
                            <Ionicons
                              name="time-outline"
                              size={13}
                              color="#8E7B78"
                              style={{ marginRight: 6 }}
                            />
                            <Text
                              style={styles.recentChipText}
                              numberOfLines={1}
                            >
                              {term}
                            </Text>
                          </Pressable>
                          <Pressable
                            hitSlop={8}
                            onPress={() => removeRecentSearch(term)}
                            style={styles.recentChipRemove}
                          >
                            <Ionicons name="close" size={13} color="#8E7B78" />
                          </Pressable>
                        </View>
                      ))}
                    </HorizontalSlider>
                  </View>
                  <View style={styles.sectionDividerBand} />
                </>
              )}

              {/* 2. TRENDING SEARCHES (CLEAN UNBOXED LIST - NOT IN PILLS, 6 ITEMS ONLY) */}
              <View style={styles.sectionBlock}>
                <View style={styles.sectionTitleRow}>
                  <Text style={styles.sectionHeader}>TRENDING SEARCHES</Text>
                </View>
                <View style={styles.trendingListWrap}>
                  {trendingQueries.slice(0, 6).map((term, index) => (
                    <TouchableOpacity
                      key={index}
                      activeOpacity={0.7}
                      style={[
                        styles.trendingSearchRow,
                        index === Math.min(trendingQueries.length, 6) - 1 && { borderBottomWidth: 0 },
                      ]}
                      onPress={() => handleSelectQuery(term)}
                    >
                      <View style={styles.trendingLeft}>
                        <Ionicons
                          name="trending-up"
                          size={15}
                          color="#7C5E5B"
                        />
                        <Text style={styles.trendingSearchText} numberOfLines={1}>
                          {term}
                        </Text>
                      </View>
                      <Ionicons
                        name="arrow-back"
                        size={14}
                        color="#C4B5B2"
                        style={{ transform: [{ rotate: "45deg" }] }}
                      />
                    </TouchableOpacity>
                  ))}
                </View>
              </View>

              {/* SECTION DIVIDER */}
              <View style={styles.sectionDividerBand} />

              {/* 3. POPULAR ON LUCIRA (CIRCLE CATEGORIES WITH PHOTOS) */}
              <View style={styles.sectionBlock}>
                <View style={styles.sectionTitleRow}>
                  <Text style={styles.brandSectionTitle}>
                    Popular on{" "}
                    <Text style={styles.brandTitleHighlight}>Lucira</Text>
                  </Text>
                </View>
                <HorizontalSlider
                  contentContainerStyle={styles.circleCategoriesRow}
                >
                  {categories.map((cat, index) => (
                    <TouchableOpacity
                      key={cat.id || index}
                      activeOpacity={0.75}
                      style={styles.circleCatItem}
                      onPress={() => {
                        pushPromoClick({
                          creative_name: "Search Drawer Category Circle",
                          promo_id: String(
                            cat.id || cat.href || cat.name || ""
                          ),
                          promo_name: cat.name || "Category",
                          location_id: "search_drawer",
                          source:
                            Platform.OS === "ios"
                              ? "iOS"
                              : Platform.OS === "android"
                              ? "Android"
                              : "Web",
                        });
                        closeSheet();
                        router.push(`/${cat.href || cat.url || ""}`);
                      }}
                    >
                      <View style={styles.circleImageOuter}>
                        <ExpoImage
                          source={{ uri: cat.image || cat.img }}
                          style={styles.circleImage}
                          contentFit="cover"
                          transition={200}
                        />
                      </View>
                      <Text style={styles.circleCatLabel} numberOfLines={1}>
                        {formatCategoryName(cat.name)}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </HorizontalSlider>
              </View>



              {/* SECTION DIVIDER & 4. TRENDING PIECES (PREMIUM LUXURY PRODUCT SLIDER) */}
              {trendingProducts.length > 0 && (
                <>
                  <View style={styles.sectionDividerBand} />
                  <View style={[styles.sectionBlock, { borderBottomWidth: 0 }]}>
                    <View style={styles.sectionTitleRow}>
                      <Text style={styles.sectionHeader}>TRENDING PIECES</Text>
                    </View>
                    <HorizontalSlider
                      contentContainerStyle={styles.trendingCardsSlider}
                    >
                      {trendingProducts
                        .filter((item) => item.image)
                        .slice(0, 8)
                        .map((item, index) => (
                          <TouchableOpacity
                            key={`${
                              item.shopifyId || item.id || item._id || "trending"
                            }-${index}`}
                            activeOpacity={0.85}
                            style={styles.trendingCard}
                            onPress={() => {
                              pushPromoClick({
                                creative_name: "Search Trending Product",
                                promo_id: String(
                                  item.shopifyId || item.id || item.handle || ""
                                ),
                                promo_name: item.title,
                                location_id: "homepage",
                                product_id: String(
                                  item.shopifyId || item.id || ""
                                ),
                                price: item.price,
                                source:
                                  Platform.OS === "ios"
                                    ? "iOS"
                                    : Platform.OS === "android"
                                    ? "Android"
                                    : "Web",
                              });
                              if (item.title) saveRecentSearch(item.title);
                              closeSheet();
                              router.push(`/products/${item.handle}`);
                            }}
                          >
                            <View style={styles.trendingCardImageContainer}>
                              <ExpoImage
                                source={{ uri: item.image }}
                                style={styles.trendingCardImage}
                                contentFit="cover"
                                transition={150}
                              />
                            </View>
                            <Text
                              style={styles.trendingCardTitle}
                              numberOfLines={1}
                            >
                              {item.title}
                            </Text>
                            <Text style={styles.trendingCardPrice}>
                              ₹{Number(item.price || 0).toLocaleString("en-IN")}
                            </Text>
                          </TouchableOpacity>
                        ))}
                    </HorizontalSlider>
                  </View>
                </>
              )}
            </BottomSheetScrollView>
          </View>
        )}

        {/* 0 RESULTS EMPTY STATE */}
        {!isSearching &&
          !isSearchError &&
          debouncedSearch.length >= 2 &&
          searchResults.length === 0 &&
          searchCollections.length === 0 && (
            <Pressable
              style={styles.searchEmpty}
              onPress={() => Keyboard.dismiss()}
            >
              <Text style={styles.searchEmptyTitle}>
                No matches for "{debouncedSearch}"
              </Text>
              <Text style={styles.searchEmptyText}>
                We couldn't find any fine jewelry matching your search. Check
                spelling or explore our popular categories below:
              </Text>

              <View style={styles.emptySuggestionRow}>
                {DEFAULT_TRENDING.map((tag, idx) => (
                  <TouchableOpacity
                    key={idx}
                    activeOpacity={0.7}
                    style={styles.trendingChip}
                    onPress={() => {
                      setSearchTerm(tag);
                    }}
                  >
                    <Text style={styles.trendingChipText}>{tag}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </Pressable>
          )}

        {/* ERROR STATE */}
        {isSearchError && (
          <Pressable
            style={styles.searchEmpty}
            onPress={() => Keyboard.dismiss()}
          >
            <Text style={styles.searchEmptyTitle}>Search unavailable</Text>
            <Text style={styles.searchEmptyText}>
              Please check your connection and try again in a moment.
            </Text>
          </Pressable>
        )}

        {/* ACTIVE SEARCH RESULTS LIST */}
        {debouncedSearch.length >= 2 && (
          <BottomSheetFlatList
            data={searchResults}
            keyExtractor={(item, index) =>
              `${
                item.shopifyId?.toString() ||
                item.id?.toString() ||
                item._id?.toString() ||
                "search"
              }-${index}`
            }
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.searchResultsList}
            ListHeaderComponent={renderSearchListHeader}
            ListFooterComponent={renderSearchListFooter}
            renderItem={renderSearchResult}
          />
        )}
      </View>
    </BottomSheetModal>
  );
});

const styles = StyleSheet.create({
  sheetModalContainer: {
    zIndex: 99999,
    elevation: 99999,
  },
  backdrop: {
    zIndex: 99990,
    elevation: 99990,
  },
  sheetBackground: {
    backgroundColor: "#FFFFFF",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    ...Platform.select({
      web: {
        maxWidth: 480,
        marginHorizontal: "auto",
        boxShadow: "0 -8px 32px rgba(0, 0, 0, 0.15)",
        borderTopLeftRadius: 24,
        borderTopRightRadius: 24,
      },
    }),
  },
  searchSheet: {
    flex: 1,
    backgroundColor: "#FFFFFF",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    overflow: "hidden",
  },

  /* HEADER & INPUT (MATCHING HOME SCREEN OUTSIDE PILL) */
  searchSheetHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(89, 67, 64, 0.06)",
  },
  searchSheetInputBox: {
    flex: 1,
    height: 46,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingLeft: 14,
    paddingRight: 10,
    borderRadius: 14,
    backgroundColor: "#FAFAFA",
    borderWidth: 1,
    borderColor: "#FAFAFA",
  },
  inputAndHintWrap: {
    flex: 1,
    height: "100%",
    justifyContent: "center",
    position: "relative",
  },
  searchSheetInput: {
    fontFamily: "Figtree",
    fontSize: 14,
    lineHeight: undefined,
    color: "#111111",
    width: "100%",
    height: "100%",
    paddingVertical: 0,
    includeFontPadding: false,
    backgroundColor: "transparent",
    zIndex: 2,
    ...Platform.select({
      web: {
        outlineStyle: "none",
        outlineWidth: 0,
        outlineColor: "transparent",
      },
    }),
  },
  animatedHintContainer: {
    position: "absolute",
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    justifyContent: "center",
    zIndex: 1,
    pointerEvents: "none",
  },
  searchHintWord: {
    fontFamily: "Figtree",
    fontSize: 14,
    color: "#71717A",
    includeFontPadding: false,
  },
  listeningHintText: {
    fontFamily: "Figtree",
    fontSize: 14,
    fontWeight: "500",
    color: "#5A413F",
    includeFontPadding: false,
  },
  searchInputActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  micBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(90, 65, 63, 0.08)",
  },
  micBtnActive: {
    backgroundColor: "#5A413F",
  },
  voiceStatusBanner: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: "#FAF6F4",
    borderBottomWidth: 1,
    borderBottomColor: "rgba(89, 67, 64, 0.08)",
  },
  voiceErrorBanner: {
    backgroundColor: "#FEF2F2",
  },
  voiceStatusLeft: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  voiceDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  voiceDotActive: {
    backgroundColor: "#B77767",
  },
  voiceDotError: {
    backgroundColor: "#DC2626",
  },
  voiceStatusText: {
    flex: 1,
    fontFamily: "Figtree",
    fontSize: 12.5,
    fontWeight: "500",
    color: "#5A413F",
  },
  voiceErrorText: {
    color: "#991B1B",
  },
  voiceActionPill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "rgba(90, 65, 63, 0.18)",
  },
  voiceActionPillText: {
    fontFamily: "Figtree",
    fontSize: 12,
    fontWeight: "600",
    color: "#5A413F",
  },
  searchCancel: {
    height: Platform.OS === "ios" ? 48 : 46,
    justifyContent: "center",
    paddingHorizontal: 4,
  },
  searchCancelText: {
    fontFamily: "Figtree",
    fontSize: 14.5,
    fontWeight: "600",
    color: "#5A413F",
  },

  /* LOADER */
  loaderWrap: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 32,
    gap: 10,
  },
  loaderText: {
    fontFamily: "Figtree",
    fontSize: 13,
    color: "#8E7B78",
  },

  /* SCROLL CONTENT */
  searchEmptyContainer: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 40,
  },

  /* SECTION DIVIDER BAND (SWIGGY/INSTAMART STYLE) */
  sectionDividerBand: {
    height: 1,
    backgroundColor: "rgba(89, 67, 64, 0.08)",
  },

  /* SECTION HEADERS */
  sectionBlock: {
    paddingVertical: 16,
  },
  sectionHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    marginBottom: 12,
  },
  sectionTitleRow: {
    paddingHorizontal: 20,
    marginBottom: 14,
  },
  sectionHeader: {
    fontFamily: "Figtree",
    fontSize: 12,
    fontWeight: "700",
    color: "#7C5E5B",
    letterSpacing: 1.1,
    textTransform: "uppercase",
  },
  brandSectionTitle: {
    fontFamily: "Figtree",
    fontSize: 16,
    fontWeight: "600",
    color: "#270F05",
  },
  brandTitleHighlight: {
    fontFamily: "Figtree",
    fontSize: 16,
    fontWeight: "700",
    color: "#5A413F",
    textTransform: "capitalize",
  },
  clearAllText: {
    fontFamily: "Figtree",
    fontSize: 12,
    fontWeight: "600",
    color: "#A89895",
  },

  /* RECENT SEARCH CHIPS (HORIZONTAL SLIDER) */
  recentChipsSlider: {
    paddingHorizontal: 20,
    gap: 8,
    flexDirection: "row",
    alignItems: "center",
  },
  recentChip: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FAF7F5",
    borderRadius: 9999,
    borderWidth: 1,
    borderColor: "rgba(89, 67, 64, 0.08)",
    paddingLeft: 12,
    paddingRight: 8,
    paddingVertical: 7,
  },
  recentChipPressable: {
    flexDirection: "row",
    alignItems: "center",
  },
  recentChipText: {
    fontFamily: "Figtree",
    fontSize: 13,
    fontWeight: "500",
    color: "#270F05",
    ...Platform.select({
      web: {
        whiteSpace: "nowrap",
      },
    }),
  },
  recentChipRemove: {
    padding: 3,
    marginLeft: 4,
  },

  /* TRENDING SEARCHES (CLEAN UNBOXED LIST - NOT IN PILLS, 6 ITEMS ONLY) */
  trendingListWrap: {
    paddingHorizontal: 20,
  },
  trendingSearchRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 13,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(89, 67, 64, 0.05)",
  },
  trendingLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    flex: 1,
    paddingRight: 12,
  },
  trendingSearchText: {
    fontFamily: "Figtree",
    fontSize: 14,
    fontWeight: "500",
    color: "#270F05",
    flex: 1,
  },

  /* CIRCULAR CATEGORY CAROUSEL (MATCHING INSPIRATION) */
  circleCategoriesRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    gap: 14,
  },
  circleCatItem: {
    width: 68,
    alignItems: "center",
    gap: 7,
  },
  circleImageOuter: {
    width: 64,
    height: 64,
    borderRadius: 32,
    overflow: "hidden",
    backgroundColor: "#FAF6F4",
    borderWidth: 1,
    borderColor: "rgba(89, 67, 64, 0.10)",
  },
  circleImage: {
    width: "100%",
    height: "100%",
  },
  circleCatLabel: {
    fontFamily: "Figtree",
    fontSize: 11.5,
    fontWeight: "600",
    color: "#270F05",
    textAlign: "center",
  },

  /* TRENDING PIECES (PREMIUM LUXURY PRODUCT SLIDER) */
  trendingCardsSlider: {
    flexDirection: "row",
    alignItems: "flex-start",
    paddingHorizontal: 20,
    gap: 12,
    paddingBottom: 4,
  },
  trendingCard: {
    width: 140,
  },
  trendingCardImageContainer: {
    width: 140,
    height: 140,
    borderRadius: 14,
    backgroundColor: "#FAF7F5",
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "rgba(89, 67, 64, 0.06)",
    marginBottom: 8,
  },
  trendingCardImage: {
    width: "100%",
    height: "100%",
  },
  trendingCardTitle: {
    fontFamily: "Figtree",
    fontSize: 13,
    fontWeight: "500",
    color: "#270F05",
    marginBottom: 3,
  },
  trendingCardPrice: {
    fontFamily: "Figtree",
    fontSize: 14,
    fontWeight: "700",
    color: "#5A413F",
  },

  /* SEARCH RESULTS LIST */
  searchResultsList: {
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 36,
  },
  resultsHeaderContainer: {
    marginBottom: 4,
  },

  /* COLLECTIONS */
  collectionSection: {
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(89, 67, 64, 0.06)",
  },
  collectionResult: {
    minHeight: 52,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 8,
    paddingHorizontal: 6,
    borderRadius: 10,
  },
  collectionResultPressed: {
    backgroundColor: "#FAF7F5",
  },
  collectionResultImageWrap: {
    width: 42,
    height: 42,
    borderRadius: 10,
    overflow: "hidden",
    backgroundColor: "#FAF6F4",
    borderWidth: 1,
    borderColor: "rgba(89, 67, 64, 0.08)",
  },
  collectionResultImage: {
    width: "100%",
    height: "100%",
  },
  collectionResultTitle: {
    fontFamily: "Figtree",
    fontSize: 14,
    fontWeight: "600",
    flex: 1,
    color: "#270F05",
  },

  /* PRODUCT RESULT ROW */
  searchResult: {
    minHeight: 74,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: "#F5EEEB",
  },
  searchResultPressed: {
    opacity: 0.7,
  },
  searchResultImageWrap: {
    width: 58,
    height: 58,
    borderRadius: 10,
    overflow: "hidden",
    backgroundColor: "#FAF6F4",
    borderWidth: 1,
    borderColor: "rgba(89, 67, 64, 0.08)",
  },
  searchResultImage: {
    width: "100%",
    height: "100%",
  },
  placeholderImage: {
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FAF6F4",
  },
  searchResultInfo: {
    flex: 1,
    minWidth: 0,
    justifyContent: "center",
  },
  searchResultTitle: {
    fontFamily: "Figtree",
    fontSize: 13.5,
    fontWeight: "500",
    color: "#270F05",
    lineHeight: 18,
  },
  searchResultMeta: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 3,
  },
  searchResultPrice: {
    fontFamily: "Figtree",
    fontSize: 14,
    fontWeight: "700",
    color: "#270F05",
  },
  ratingBadge: {
    backgroundColor: "#FAF6F4",
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: 6,
  },
  searchResultRating: {
    fontFamily: "Figtree",
    fontSize: 11,
    fontWeight: "600",
    color: "#7C5E5B",
  },

  /* FOOTER VIEW ALL */
  viewAllSearch: {
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    marginTop: 18,
    marginBottom: 10,
    paddingHorizontal: 16,
    borderRadius: 12,
    backgroundColor: "#5A413F",
    shadowColor: "#5A413F",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.16,
    shadowRadius: 6,
    elevation: 3,
  },
  viewAllSearchText: {
    fontFamily: "Figtree",
    fontSize: 13.5,
    fontWeight: "600",
    maxWidth: "84%",
    color: "#FFFFFF",
  },

  /* EMPTY STATE */
  searchEmpty: {
    alignItems: "center",
    paddingHorizontal: 24,
    paddingVertical: 40,
  },
  searchEmptyTitle: {
    fontFamily: "Figtree",
    fontSize: 16.5,
    fontWeight: "700",
    color: "#270F05",
    textAlign: "center",
  },
  searchEmptyText: {
    fontFamily: "Figtree",
    fontSize: 13,
    lineHeight: 18,
    color: "#8E7B78",
    marginTop: 8,
    textAlign: "center",
    maxWidth: 320,
  },
  emptySuggestionRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    gap: 8,
    marginTop: 22,
    paddingHorizontal: 10,
  },
});

export default SearchBottomSheet;
