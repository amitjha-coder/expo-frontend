import AppHeader from "@/components/AppHeader";
import ProductCard, { resetCardNavigationLock } from "@/components/ProductCard";
import ProductCardSkeleton from "@/components/ProductCardSkeleton";
import FooterButton from "@/components/FooterButton";
import SimilarProductsSheet from "@/components/SimilarProductsSheet";
import SearchBottomSheet from "@/components/SearchBottomSheet";
import QuickAddSheet from "@/components/QuickAddSheet";
import ScrollBadge from "@/components/ScrollBadge";
import { COLORS } from "@/constants/colors";
import { TYPOGRAPHY } from "@/constants/typography";
import { FILTER_SHEET_STYLES } from "@/constants/filterSheetStyles";
import {
  DRAWER_CONTAINER_STYLE,
  DRAWER_BACKDROP_STYLE,
  DRAWER_WRAPPER_STYLE,
} from "@/constants/drawerStyles";
import { FILTER_CONFIG } from "@/utils/filterConfig";
import { trackProductSearchClick, fetchProduct, searchProducts } from "@/lib/api";
import { Ionicons } from "@expo/vector-icons";
import { pushPageView, pushProductImpression, pushPromoClick, logSearch, getProductSku } from "@/lib/analytics";

import {
  BottomSheetBackdrop,
  BottomSheetFlatList,
  BottomSheetModal,
  BottomSheetScrollView,
} from "@gorhom/bottom-sheet";
import { useInfiniteQuery, useQueryClient } from "@tanstack/react-query";
import { router, useLocalSearchParams, useFocusEffect } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Platform, ActivityIndicator,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
  DeviceEventEmitter,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";

const SORT_OPTIONS = [
  { label: "Relevance", value: "relevance" },
  { label: "Featured", value: "featured" },
  { label: "Best Selling", value: "best_selling" },
  { label: "Price, low to high", value: "price_low_high" },
  { label: "Price, high to low", value: "price_high_low" },
  { label: "Alphabetically, A-Z", value: "az" }
];

const decodeSearchQuery = (value) => {
  try {
    return decodeURIComponent(String(value || ""));
  } catch {
    return String(value || "");
  }
};

export default function SearchResults() {
  const insets = useSafeAreaInsets();
  const { query } = useLocalSearchParams();
  const searchQuery = decodeSearchQuery(query);
  const skeletonData = Array.from({ length: 6 });
  const queryClient = useQueryClient();
  const [totalProducts, setTotalProducts] = useState(0);
  const [activeSort, setActiveSort] = useState("relevance");
  const [selectedFilters, setSelectedFilters] = useState({});
  const [autoFilteredQuery, setAutoFilteredQuery] = useState("");

  useEffect(() => {
    if (!searchQuery || searchQuery === autoFilteredQuery) return;
    
    let detectedType = null;
    const lowerQ = searchQuery.toLowerCase();
    
    if (/\bring(s)?\b/i.test(lowerQ)) detectedType = "Rings";
    else if (/\bearring(s)?\b/i.test(lowerQ)) detectedType = "Earrings";
    else if (/\bnecklace(s)?\b/i.test(lowerQ)) detectedType = "Necklaces";
    else if (/\bbracelet(s)?\b/i.test(lowerQ)) detectedType = "Bracelets";
    else if (/\bpendant(s)?\b/i.test(lowerQ)) detectedType = "Pendants";
    else if (/\bbangle(s)?\b/i.test(lowerQ)) detectedType = "Bangles";
    else if (/\bmangalsutra(s)?\b/i.test(lowerQ)) detectedType = "Mangalsutras";
    else if (/\bnosering(s)?|nose pin(s)?|nose-pin(s)?\b/i.test(lowerQ)) detectedType = "Nose Pins";

    if (detectedType) {
       setSelectedFilters((prev) => {
          const currentTypes = prev["Product Type"] || [];
          const exists = currentTypes.some(t => typeof t === 'string' ? t === detectedType : t.label === detectedType);
          if (!exists) {
             return { ...prev, "Product Type": [...currentTypes, { label: detectedType }] };
          }
          return prev;
       });
    }
    
    setAutoFilteredQuery(searchQuery);
  }, [searchQuery, autoFilteredQuery]);

  const [activeFilterKey, setActiveFilterKey] = useState(null);
  const [similarProduct, setSimilarProduct] = useState(null);
  const [quickAddProductHandle, setQuickAddProductHandle] = useState(null);
  const sortSheetRef = useRef(null);
  const similarSheetRef = useRef(null);
  const filterSheetRef = useRef(null);
  const flatListRef = useRef(null);
  const searchSheetRef = useRef(null);
  const quickAddSheetRef = useRef(null);

  const handleShowSimilar = useCallback((product) => {
    setSimilarProduct(product);
    similarSheetRef.current?.present();
  }, []);

  const handleQuickAdd = useCallback((product) => {
    setQuickAddProductHandle(product.handle);
    setTimeout(() => quickAddSheetRef.current?.present(), 50);
  }, []);

  const scrollToTop = (animated = false) => {
    requestAnimationFrame(() => {
      flatListRef.current?.scrollToOffset({
        offset: 0,
        animated,
      });
    });
  };

  const {
    data,
    fetchNextPage,
    hasNextPage,
    isLoading,
    isFetching,
    isFetchingNextPage,
  } = useInfiniteQuery({
    queryKey: ["search-results", searchQuery, activeSort, selectedFilters],
    initialPageParam: 1,
    queryFn: ({ pageParam = 1 }) =>
      searchProducts({
        query: searchQuery,
        limit: 24,
        page: pageParam,
        sort: activeSort,
        collectionLimit: 5,
        filters: JSON.stringify(selectedFilters),
      }),
    enabled: searchQuery.length >= 2,
    getNextPageParam: (lastPage) =>
      lastPage.pagination?.page < lastPage.pagination?.totalPages
        ? lastPage.pagination.page + 1
        : undefined,
  });

  const products = useMemo(() => {
    if (!data?.pages) return [];

    let result = [];
    const seen = new Set();
    data.pages.forEach((page) => {
      (page.products || []).forEach((p) => {
        const id = p?.id?.toString() || p?.shopifyId;
        if (id && !seen.has(id)) {
          seen.add(id);
          result.push(p);
        }
      });
    });

    return result;
  }, [data?.pages]);

  const collections = useMemo(
    () => data?.pages?.[0]?.collections ?? [],
    [data?.pages]
  );

  const [persistedFilters, setPersistedFilters] = useState({});

  useEffect(() => {
    if (data?.pages?.[0]?.filters) {
      setPersistedFilters(data.pages[0].filters);
    }
  }, [data?.pages]);

  const filters = data?.pages?.[0]?.filters ?? persistedFilters;

  useEffect(() => {
    if (typeof data?.pages?.[0]?.pagination?.total === "number") {
      setTotalProducts(data.pages[0].pagination.total);
    }
  }, [data]);

  useEffect(() => {
    const keys = Object.keys(filters);
    if (keys.length && !activeFilterKey) {
      setActiveFilterKey(keys[0]);
    }
  }, [filters]);

  const lastTrackedSearchRef = useRef("");

  useEffect(() => {
    pushPageView({
      page_name: "PLP",
      screen_name: `search_${searchQuery}`,
      location_id: "search",
      query: searchQuery,
      source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
    });
  }, [searchQuery]);

  // Fire Searched Product after results load so Total Items reflects the real count (not 0).
  useEffect(() => {
    const term = String(searchQuery || "").trim();
    if (term.length < 2 || isLoading || !data?.pages?.[0]) return;
    if (lastTrackedSearchRef.current === term) return;
    lastTrackedSearchRef.current = term;

    const firstPage = data.pages[0];
    const resolvedTotal =
      typeof firstPage?.pagination?.total === "number"
        ? firstPage.pagination.total
        : typeof firstPage?.totalProducts === "number"
          ? firstPage.totalProducts
          : products.length;

    logSearch({
      search_term: term,
      totalItems: resolvedTotal,
      source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
    });
  }, [searchQuery, isLoading, data?.pages, products.length]);

  useEffect(() => {
    if (products.length > 0) {
      pushProductImpression(
        products.slice(0, 20).map((p, idx) => ({
          shopifyId: p.shopifyId,
          item_id: String(p.shopifyId || p.id || ""),
          variantId: p.variantId || p?.variants?.[0]?.id || "",
          sku: getProductSku(p),
          item_name: p.title || "",
          handle: p.handle || "",
          category: p.category || p.productType || "Jewelry",
          price: Number(p.price || 0),
          comparePrice: Number(p.compare_price || p.comparePrice || p.compareAtPrice || p.price || 0),
          index_position: idx + 1,
          source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
        }))
      );
    }
  }, [products]);

  const orderedFilterKeys = useMemo(
    () =>
      Object.keys(filters).sort((a, b) => {
        let orderA = FILTER_CONFIG[a]?.order ?? (a.toLowerCase().includes("size") ? 2 : 99);
        let orderB = FILTER_CONFIG[b]?.order ?? (b.toLowerCase().includes("size") ? 2 : 99);
        return orderA - orderB;
      }),
    [filters]
  );

  const totalAppliedCount = Object.values(selectedFilters).flat().length;

  const onViewableItemsChanged = useRef(({ viewableItems }) => {
    if (viewableItems && viewableItems.length > 0) {
      let maxProductCount = 0;
      viewableItems.forEach(v => {
        if (v.item && v.item.type === 'product_row') {
          const count = v.item.startIndex + (v.item.items?.length || 0);
          if (count > maxProductCount) maxProductCount = count;
        }
      });

      if (maxProductCount === 0) {
        const maxIndex = Math.max(...viewableItems.map(item => item.index));
        maxProductCount = (maxIndex + 1) * 2;
      }

      DeviceEventEmitter.emit("update_scroll_badge", maxProductCount);
    }
  }).current;

  const viewabilityConfig = useRef({
    itemVisiblePercentThreshold: 10,
  }).current;

  const handleSortSelect = (val) => {
    pushPromoClick({
      creative_name: "Plp Sort-by",
      promo_id: String(val || ""),
      promo_name: String(val || ""),
      location_id: "search",
      source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
    });
    setActiveSort(val);
    setSelectedFilters({});
    sortSheetRef.current?.close();
    scrollToTop();
  };

  const toggleFilter = (groupKey, option) => {
    pushPromoClick({
      creative_name: "Plp Filters",
      promo_id: `${groupKey}:${option?.label || option?.value || ""}`,
      promo_name: `${groupKey}: ${option?.label || option?.value || ""}`,
      location_id: "search",
      source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
    });
    const prev = selectedFilters[groupKey] || [];
    const exists = prev.some((item) => item.label === option.label);
    const updated = exists
      ? prev.filter((item) => item.label !== option.label)
      : [...prev, option];

    setSelectedFilters((current) => {
      const next = { ...current };

      if (updated.length) {
        next[groupKey] = updated;
      } else {
        delete next[groupKey];
      }

      return next;
    });
    scrollToTop();
  };

  const clearAll = () => {
    pushPromoClick({
      creative_name: "Plp Clear All Filters",
      promo_id: "clear_all_filters",
      promo_name: "Clear All Filters",
      location_id: "search",
      source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
    });
    setSelectedFilters({});
    scrollToTop();
  };

  const isNavigatingRef = useRef(false);
  const lastNavTimeRef = useRef(0);

  useFocusEffect(
    useCallback(() => {
      isNavigatingRef.current = false;
      lastNavTimeRef.current = 0;
      resetCardNavigationLock();
    }, [])
  );

  const handleProductPress = (handle, color) => {
    const now = Date.now();
    if (isNavigatingRef.current || now - lastNavTimeRef.current < 1000) {
      return;
    }
    isNavigatingRef.current = true;
    lastNavTimeRef.current = now;

    pushPromoClick({
      creative_name: "Plp Product Card",
      promo_id: String(handle || ""),
      promo_name: String(handle || ""),
      location_id: "search",
      source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
    });
    queryClient.prefetchQuery({
      queryKey: ["product", handle],
      queryFn: () => fetchProduct(handle),
    });
    router.push({
      pathname: `/products/${handle}`,
      params: { color }
    });

    setTimeout(() => {
      isNavigatingRef.current = false;
    }, 1000);
  };


  const loadMore = () => {
    if (hasNextPage && !isFetchingNextPage) fetchNextPage();
  };

  const listData = useMemo(() => {
    if (products.length === 0 && isLoading) {
      const skeletonRows = [];
      for (let i = 0; i < 6; i += 2) {
        skeletonRows.push({ id: `skeleton_${i}`, type: 'skeleton_row', index: i });
      }
      return skeletonRows;
    }

    const rows = [];
    for (let i = 0; i < products.length; i += 2) {
      rows.push({
        id: `row_${i}`,
        type: 'product_row',
        items: products.slice(i, i + 2),
        startIndex: i
      });
    }
    return rows;
  }, [products, isLoading]);

  const renderProductItem = useCallback(({ item }) => {
    if (item.type === 'skeleton_row') {
      return (
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 4, paddingHorizontal: 10, width: '100%' }}>
          <View style={{ width: "49%", marginTop: 10 }}>
            <ProductCardSkeleton index={item.index} />
          </View>
          <View style={{ width: "49%", marginTop: 10 }}>
            <ProductCardSkeleton index={item.index + 1} />
          </View>
        </View>
      );
    }

    if (item.type === 'product_row') {
      return (
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 4, paddingHorizontal: 10, width: '100%' }}>
          <View style={{ width: "49%", marginTop: 10 }}>
            <ProductCard
              item={item.items[0]}
              index={item.startIndex}
              onPress={(handle, color) => {
                trackProductSearchClick(item.items[0].shopifyId);
                handleProductPress(handle, color);
              }}
              onShowSimilar={handleShowSimilar}
              onQuickAdd={handleQuickAdd}
            />
          </View>
          {item.items[1] ? (
            <View style={{ width: "49%", marginTop: 10 }}>
              <ProductCard
                item={item.items[1]}
                index={item.startIndex + 1}
                onPress={(handle, color) => {
                  trackProductSearchClick(item.items[1].shopifyId);
                  handleProductPress(handle, color);
                }}
                onShowSimilar={handleShowSimilar}
                onQuickAdd={handleQuickAdd}
              />
            </View>
          ) : (
            <View style={{ width: "49%", marginTop: 10 }} />
          )}
        </View>
      );
    }
    return null;
  }, [handleProductPress, handleShowSimilar, handleQuickAdd]);

  const displayCount = totalProducts;
  const title = `SEARCH "${searchQuery}" (${displayCount})`;

  return (
    <SafeAreaView style={styles.container} edges={["top", "left", "right"]}>
      <AppHeader
        title={title}
        isListing
        showCart
        showWishlist
        showSearch
        onSearchPress={() => searchSheetRef.current?.present()}
      />

      {/* Full screen loader overlay while refetching to show click registered */}
      {isFetching && !isFetchingNextPage && !isLoading && (
        <View style={styles.loadingOverlay}>
          <ActivityIndicator size="large" color={COLORS.primary} />
        </View>
      )}

      <ScrollBadge totalProducts={displayCount} onPress={() => scrollToTop(true)} />

      <FlatList
        ref={flatListRef}
        style={{ flex: 1 }}
        data={listData}
        keyExtractor={(item) => item.id}
        maxToRenderPerBatch={12}
        windowSize={21}
        removeClippedSubviews={true}
        initialNumToRender={4}
        onViewableItemsChanged={onViewableItemsChanged}
        viewabilityConfig={viewabilityConfig}
        ListHeaderComponent={
          collections.length > 0 ? (
            <View style={styles.collectionsSection}>
              <Text style={styles.collectionsTitle}>MATCHING COLLECTIONS</Text>
              <FlatList
                horizontal
                showsHorizontalScrollIndicator={false}
                data={collections}
                keyExtractor={(item) => item.id}
                contentContainerStyle={styles.collectionsList}
                renderItem={({ item }) => (
                  <Pressable
                    style={styles.collectionCard}
                    onPress={() => router.push(`/category/${item.handle}`)}
                  >
                    <Text style={styles.collectionText}>{item.title}</Text>
                  </Pressable>
                )}
              />
            </View>
          ) : null
        }
        onEndReached={hasNextPage ? loadMore : null}
        onEndReachedThreshold={0.5}
        showsVerticalScrollIndicator={false}
        renderItem={renderProductItem}
        ListEmptyComponent={
          !isLoading ? (
            <View style={styles.emptyState}>
              <Text style={styles.emptyTitle}>No products found</Text>
              <Text style={styles.emptyText}>
                {totalAppliedCount
                  ? "Try clearing filters or choose different options."
                  : "Try a different search keyword."}
              </Text>
            </View>
          ) : null
        }
        ListFooterComponent={
          isFetchingNextPage ? (
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 16, paddingHorizontal: 10, paddingBottom: 20 }}>
              <View style={{ width: "49%", marginTop: 10 }}>
                <ProductCardSkeleton index={0} />
              </View>
              <View style={{ width: "49%", marginTop: 10 }}>
                <ProductCardSkeleton index={1} />
              </View>
            </View>
          ) : null
        }
      />

      <View style={[styles.footer, { height: 54 + insets.bottom, paddingBottom: insets.bottom }]}>
        <FooterButton
          icon="grid-outline"
          label="CATEGORIES"
          onPress={() => router.push("/category")}
        />
        <FooterButton
          icon="swap-vertical-outline"
          label="SORT"
          onPress={() => sortSheetRef.current?.present()}
        />
        <FooterButton
          icon="options-outline"
          label={`FILTER${totalAppliedCount ? ` (${totalAppliedCount})` : ""}`}
          onPress={() => filterSheetRef.current?.present()}
        />
      </View>

      <BottomSheetModal
        ref={sortSheetRef}
        snapPoints={["48%"]}
        enableDynamicSizing={false}
        handleComponent={null}
        containerStyle={DRAWER_CONTAINER_STYLE}
        backgroundStyle={styles.filterSheetBg}
        backdropComponent={renderBackdrop}
      >
        <View style={DRAWER_WRAPPER_STYLE}>
          <View style={styles.filterHeader}>
            <Text style={styles.filterTitle}>Sort By</Text>
            <Pressable
              hitSlop={8}
              style={styles.filterClose}
              accessibilityLabel="Close Drawer"
              onPress={() => sortSheetRef.current?.dismiss()}
            >
              <Ionicons name="close" size={20} color="#270F05" />
            </Pressable>
          </View>
          <BottomSheetScrollView
            contentContainerStyle={[styles.sheet, { paddingBottom: Math.max(24, insets.bottom + 12) }]}
            showsVerticalScrollIndicator={false}
          >
            {SORT_OPTIONS.map((option) => (
              <Pressable
                key={option.value}
                style={styles.sheetItem}
                onPress={() => handleSortSelect(option.value)}
              >
                <Text style={TYPOGRAPHY.body}>{option.label}</Text>
                {activeSort === option.value && <Ionicons name="checkmark" size={20} color={COLORS.primary} />}
              </Pressable>
            ))}
          </BottomSheetScrollView>
        </View>
      </BottomSheetModal>

      <BottomSheetModal
        ref={filterSheetRef}
        index={0}
        snapPoints={["91%"]}
        enableDynamicSizing={false}
        handleComponent={null}
        containerStyle={DRAWER_CONTAINER_STYLE}
        backgroundStyle={styles.filterSheetBg}
        backdropComponent={renderBackdrop}
      >
        <View style={DRAWER_WRAPPER_STYLE}>
          <View style={styles.filterHeader}>
            <Text style={styles.filterTitle}>Filters</Text>
            <Pressable
              hitSlop={8}
              style={styles.filterClose}
              accessibilityLabel="Close Drawer"
              onPress={() => filterSheetRef.current?.close()}
            >
              <Ionicons name="close" size={20} color="#270F05" />
            </Pressable>
          </View>

          <View style={styles.filterBody}>
            <View style={styles.leftPanel}>
              <BottomSheetFlatList
                data={orderedFilterKeys}
                keyExtractor={(key) => key}
                showsVerticalScrollIndicator={false}
                renderItem={({ item }) => (
                  <Pressable
                    style={[
                      styles.leftItem,
                      activeFilterKey === item && styles.leftItemActive,
                    ]}
                    onPress={() => setActiveFilterKey(item)}
                  >
                    {activeFilterKey === item && <View style={styles.leftItemIndicator} />}
                    <Text
                      numberOfLines={2}
                      style={[
                        styles.leftItemText,
                        activeFilterKey === item && styles.leftItemTextActive,
                      ]}
                    >
                      {item}
                    </Text>
                    {!!selectedFilters[item]?.length && (
                      <View style={styles.badge}>
                        <Text style={styles.badgeText}>
                          {selectedFilters[item].length}
                        </Text>
                      </View>
                    )}
                  </Pressable>
                )}
              />
            </View>

            <View style={styles.rightPanel}>
              {activeFilterKey && filters[activeFilterKey]?.length ? (
                <BottomSheetFlatList
                  data={
                    activeFilterKey.toLowerCase().includes("size")
                      ? [...filters[activeFilterKey]].sort((a, b) => {
                        const numA = Number(a.label);
                        const numB = Number(b.label);
                        if (!isNaN(numA) && !isNaN(numB)) return numA - numB;
                        return String(a.label).localeCompare(String(b.label));
                      })
                      : filters[activeFilterKey]
                  }
                  keyExtractor={(item) => item.label}
                  showsVerticalScrollIndicator={false}
                  renderItem={({ item }) => {
                    const checked = selectedFilters[activeFilterKey]?.some(
                      (selected) => selected.label === item.label
                    );

                    return (
                      <Pressable
                        style={styles.optionRow}
                        onPress={() => toggleFilter(activeFilterKey, item)}
                      >
                        <View style={[styles.checkbox, checked && styles.checkboxChecked]}>
                          {checked && <Ionicons name="checkmark" size={13} color={COLORS.white} />}
                        </View>
                        <Text
                          numberOfLines={2}
                          style={[styles.optionText, checked && styles.optionTextChecked]}
                        >
                          {item.label}
                        </Text>
                        <Text style={styles.count}>{item.count}</Text>
                      </Pressable>
                    );
                  }}
                />
              ) : (
                <View style={styles.filterEmpty}>
                  <Text style={styles.emptyText}>No filters available</Text>
                </View>
              )}
            </View>
          </View>

          <View style={[styles.filterFooter, { paddingBottom: Math.max(16, insets.bottom + 8) }]}>
            <Pressable
              style={({ pressed }) => [styles.clearBtn, pressed && styles.btnPressed]}
              onPress={clearAll}
            >
              <Text style={styles.clearBtnText}>CLEAR ALL</Text>
            </Pressable>

            <Pressable
              style={({ pressed }) => [styles.applyBtn, pressed && styles.btnPressed]}
              onPress={() => filterSheetRef.current?.close()}
            >
              <Text style={styles.applyBtnText}>APPLY</Text>
            </Pressable>
          </View>
        </View>
      </BottomSheetModal>

      <SimilarProductsSheet
        ref={similarSheetRef}
        product={similarProduct}
        locationId="search"
        onProductPress={handleProductPress}
      />
      <QuickAddSheet
        ref={quickAddSheetRef}
        productHandle={quickAddProductHandle}
        locationId="search"
      />

      <SearchBottomSheet ref={searchSheetRef} />
    </SafeAreaView>
  );
}



const renderBackdrop = (props) => (
  <BottomSheetBackdrop
    {...props}
    appearsOnIndex={0}
    disappearsOnIndex={-1}
    pressBehavior="close"
    style={[props.style, DRAWER_BACKDROP_STYLE]}
  />
);

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  loadingOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: "rgba(255, 255, 255, 0.4)",
    zIndex: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  listContent: {
    paddingBottom: 12,
  },
  collectionsSection: {
    paddingVertical: Platform.OS === 'ios' ? 20 : 16,
    paddingHorizontal: 0,
    backgroundColor: COLORS.white,
    marginBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: "#eee",
  },
  collectionsTitle: {
    ...TYPOGRAPHY.overline,
    color: COLORS.textMuted,
    paddingHorizontal: 16,
    marginBottom: 10,
  },
  collectionsList: {
    paddingHorizontal: 12,
    gap: 8,
  },
  collectionCard: {
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: "#e5e5e5",
    paddingHorizontal: 16,
    paddingVertical: Platform.OS === 'ios' ? 14 : 10,
    borderRadius: 8,
    marginHorizontal: 4,
  },
  collectionText: {
    ...TYPOGRAPHY.label,
    color: COLORS.textPrimary,
  },
  columnWrapper: {
    justifyContent: "space-between",
    gap: 16,
    paddingHorizontal: 10,
  },
  cardSlot: {
    width: "48%",
    marginTop: 10,
  },
  emptyState: {
    alignItems: "center",
    paddingHorizontal: 24,
    paddingVertical: 48,
  },
  emptyTitle: {
    ...TYPOGRAPHY.label,
    color: COLORS.textPrimary,
    fontWeight: "600",
  },
  emptyText: {
    ...TYPOGRAPHY.bodySmall,
    color: COLORS.textMuted,
    marginTop: 6,
    textAlign: "center",
  },
  footer: {
    flexDirection: "row",
    height: 54,
    backgroundColor: COLORS.primary,
  },
  footerBtn: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  footerText: {
    color: COLORS.white,
    ...TYPOGRAPHY.overline,
  },
  sheet: { paddingHorizontal: 16, paddingTop: 4 },
  sheetItem: {
    paddingVertical: Platform.OS === 'ios' ? 18 : 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  filterBody: {
    flex: 1,
    flexDirection: "row",
  },
  filterEmpty: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  ...FILTER_SHEET_STYLES,
});
