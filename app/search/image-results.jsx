import React, { useCallback, useRef, useState } from 'react';
import { Platform, StyleSheet, View, Text, FlatList, ActivityIndicator, TouchableOpacity, Pressable, Alert, DeviceEventEmitter } from "react-native";
import { Image } from "expo-image";
import { useLocalSearchParams, router, Stack } from 'expo-router';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useInfiniteQuery, useQueryClient } from '@tanstack/react-query';
import { BottomSheetModal, BottomSheetScrollView, BottomSheetFlatList, BottomSheetBackdrop } from "@gorhom/bottom-sheet";
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from "@expo/vector-icons";
import { imageSearchProducts } from '@/lib/api';
import AppHeader from '@/components/AppHeader';
import ProductCard from '@/components/ProductCard';
import ProductCardSkeleton from '@/components/ProductCardSkeleton';
import { pushPageView, pushProductImpression, pushPromoClick, logSearch, getProductSku } from "@/lib/analytics";

import { COLORS } from '@/constants/colors';
import { TYPOGRAPHY } from '@/constants/typography';
import { FILTER_SHEET_STYLES } from '@/constants/filterSheetStyles';
import {
  DRAWER_CONTAINER_STYLE,
  DRAWER_BACKDROP_STYLE,
  DRAWER_WRAPPER_STYLE,
} from '@/constants/drawerStyles';
import SimilarProductsSheet from '@/components/SimilarProductsSheet';
import QuickAddSheet from '@/components/QuickAddSheet';
import SearchBottomSheet from '@/components/SearchBottomSheet';
import FooterButton from '@/components/FooterButton';
import ScrollBadge from '@/components/ScrollBadge';

const SORT_OPTIONS = [
  { label: "Relevance", value: "relevance" },
  { label: "Featured", value: "featured" },
  { label: "Best Selling", value: "best_selling" },
  { label: "Price, low to high", value: "price_low_high" },
  { label: "Price, high to low", value: "price_high_low" },
  { label: "Alphabetically, A-Z", value: "az" }
];

export default function ImageSearchResults() {
  const insets = useSafeAreaInsets();
  const { imageUri } = useLocalSearchParams();
  const [activeSort, setActiveSort] = useState("relevance");
  const [selectedFilters, setSelectedFilters] = useState({});
  const [activeFilterKey, setActiveFilterKey] = useState(null);
  const [isMounted, setIsMounted] = useState(false);
  React.useEffect(() => {
    setIsMounted(true);
  }, []);

  const similarSheetRef = useRef(null);
  const quickAddSheetRef = useRef(null);
  const searchSheetRef = useRef(null);
  const sortSheetRef = useRef(null);
  const filterSheetRef = useRef(null);

  const {
    data,
    isLoading,
    isError,
    error,
    refetch,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage
  } = useInfiniteQuery({
    queryKey: ['image-search', imageUri, activeSort, selectedFilters],
    queryFn: ({ pageParam = 1 }) => imageSearchProducts(imageUri, pageParam, 12, selectedFilters, activeSort),
    getNextPageParam: (lastPage, allPages) => {
      const loadedSoFar = allPages.reduce((acc, page) => acc + (page.products?.length || 0), 0);
      if (loadedSoFar < (lastPage.pagination?.total || 0)) {
        return allPages.length + 1;
      }
      return undefined;
    },
    enabled: !!imageUri && isMounted,
    retry: 2,                    // Retry twice — gives CLIP model time to warm up
    retryDelay: 3000,            // Wait 3s between retries
    staleTime: 1000 * 60 * 5,   // Keep result fresh for 5 min (don't refetch on focus)
  });

  const products = data?.pages.flatMap(page => page.products) || [];
  const [persistedFilters, setPersistedFilters] = React.useState({});

  React.useEffect(() => {
    if (data?.pages?.[0]?.filters) {
      setPersistedFilters(data.pages[0].filters);
    }
  }, [data?.pages]);

  const filters = data?.pages?.[0]?.filters ?? persistedFilters;

  React.useEffect(() => {
    const keys = Object.keys(filters);
    if (keys.length && !activeFilterKey) {
      setActiveFilterKey(keys[0]);
    }
  }, [filters, activeFilterKey]);

  React.useEffect(() => {
    const source = Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web";
    pushPageView({
      page_name: "PLP",
      screen_name: "image_search_results",
      location_id: "image_search",
      source,
    });
    logSearch({
      search_term: "visual_search",
      source,
    });
  }, [imageUri]);

  React.useEffect(() => {
    if (products.length > 0) {
      pushProductImpression(
        products.slice(0, 20).map((p, idx) => ({
          item_id: String(p.shopifyId || p.id || ""),
          sku: getProductSku(p),
          item_name: p.title || "",
          handle: p.handle || "",
          category: p.category || p.productType || "Jewelry",
          price: Number(p.price || 0),
          offer_price: Number(p.compare_price || p.comparePrice || p.compareAtPrice || p.price || 0),
          index_position: idx + 1,
          source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
        }))
      );
    }
  }, [products]);

  const orderedFilterKeys = React.useMemo(() => Object.keys(filters), [filters]);
  const totalAppliedCount = Object.values(selectedFilters).flat().length;

  const handleSortSelect = (val) => {
    pushPromoClick({
      creative_name: "Plp Sort-by",
      promo_id: String(val || ""),
      promo_name: String(val || ""),
      location_id: "image_search",
      source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
    });
    setActiveSort(val);
    setSelectedFilters({});
    sortSheetRef.current?.close();
  };

  const toggleFilter = (groupKey, option) => {
    pushPromoClick({
      creative_name: "Plp Filters",
      promo_id: `${groupKey}:${option?.label || option?.value || ""}`,
      promo_name: `${groupKey}: ${option?.label || option?.value || ""}`,
      location_id: "image_search",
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
  };

  const clearAll = () => {
    pushPromoClick({
      creative_name: "Plp Clear All Filters",
      promo_id: "clear_all_filters",
      promo_name: "Clear All Filters",
      location_id: "image_search",
      source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
    });
    setSelectedFilters({});
  };


  const renderBackdrop = React.useCallback(
    (props) => (
      <BottomSheetBackdrop
        {...props}
        disappearsOnIndex={-1}
        appearsOnIndex={0}
        opacity={0.5}
        style={[props.style, DRAWER_BACKDROP_STYLE]}
      />
    ),
    []
  );

  const [similarProduct, setSimilarProduct] = useState(null);
  const [quickAddProductHandle, setQuickAddProductHandle] = useState(null);

  const handleShowSimilar = useCallback((product) => {
    setSimilarProduct(product);
    similarSheetRef.current?.present();
  }, []);

  const handleQuickAdd = useCallback((handle) => {
    setQuickAddProductHandle(handle);
    quickAddSheetRef.current?.present();
  }, []);

  const openPicker = async (type) => {
    try {
      if (type === 'camera') {
        const { status } = await ImagePicker.requestCameraPermissionsAsync();
        if (status !== 'granted') {
          Alert.alert("Permission needed", "We need camera permissions to take a picture.");
          return;
        }
      } else {
        const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (status !== 'granted') {
          Alert.alert("Permission needed", "We need gallery permissions to select a picture.");
          return;
        }
      }

      const options = {
        mediaTypes: 'images',
        allowsEditing: true,
        quality: 0.1, // Heavily compress image to avoid NGINX 1MB Payload limit
      };
      
      const result = type === 'camera' 
        ? await ImagePicker.launchCameraAsync(options)
        : await ImagePicker.launchImageLibraryAsync(options);

      if (!result.canceled && result.assets && result.assets.length > 0) {
        router.replace(`/search/image-results?imageUri=${encodeURIComponent(result.assets[0].uri)}`);
      }
    } catch (error) {
      console.log("Image picker error", error);
    }
  };

  const handleCameraScan = () => {
    Alert.alert(
      "Visual Search",
      "Choose a photo to search with",
      [
        { text: "Camera", onPress: () => openPicker('camera') },
        { text: "Gallery", onPress: () => openPicker('gallery') },
        { text: "Cancel", style: "cancel" }
      ]
    );
  };

  const flatListRef = useRef(null);

  const scrollToTop = (animated = false) => {
    requestAnimationFrame(() => {
      flatListRef.current?.scrollToOffset({
        offset: 0,
        animated,
      });
    });
  };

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

  const listData = React.useMemo(() => {
    if (products.length === 0 && isLoading) {
      const skeletonRows = [];
      for (let i = 0; i < 6; i += 2) {
        skeletonRows.push({ id: `skeleton_${i}`, type: 'skeleton_row', index: i });
      }
      return skeletonRows;
    }

    if (products.length === 0 && !isLoading && !isError) {
      return [{ id: 'empty', type: 'empty' }];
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
              onShowSimilar={() => handleShowSimilar(item.items[0])}
              onQuickAdd={() => handleQuickAdd(item.items[0].handle)}
              onPress={() => router.push(`/products/${item.items[0].handle}`)}
            />
          </View>
          {item.items[1] ? (
            <View style={{ width: "49%", marginTop: 10 }}>
              <ProductCard
                item={item.items[1]}
                index={item.startIndex + 1}
                onShowSimilar={() => handleShowSimilar(item.items[1])}
                onQuickAdd={() => handleQuickAdd(item.items[1].handle)}
                onPress={() => router.push(`/products/${item.items[1].handle}`)}
              />
            </View>
          ) : (
            <View style={{ width: "49%", marginTop: 10 }} />
          )}
        </View>
      );
    }
    return null;
  }, [handleShowSimilar, handleQuickAdd]);

  const renderFooter = () => {
    if (isFetchingNextPage) {
      return (
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 16, paddingHorizontal: 10, paddingBottom: 20 }}>
          <View style={{ width: "49%", marginTop: 10 }}>
            <ProductCardSkeleton index={0} />
          </View>
          <View style={{ width: "49%", marginTop: 10 }}>
            <ProductCardSkeleton index={1} />
          </View>
        </View>
      );
    }
    if (!hasNextPage && products.length > 0) {
      return (
        <View style={styles.footerLoader}>
          <Text style={styles.noMoreText}>No more matches</Text>
        </View>
      );
    }
    return null;
  };

  if (!isMounted) return null;

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <Stack.Screen options={{ headerShown: false }} />
      <AppHeader 
        title={`Visual Matches (${data?.pages?.[0]?.pagination?.total || products.length})`} 
        isListing={true} 
        centerTitle={true} 
        onSearchPress={() => searchSheetRef.current?.present()} 
      />
      
      <View style={styles.imagePreviewContainer}>
        <Image source={{ uri: imageUri }} style={styles.previewImage} />
        <View style={styles.previewTextContainer}>
          <Text style={styles.previewText}>Showing matches for your photo</Text>
        </View>
        <TouchableOpacity onPress={handleCameraScan} style={styles.scanButton}>
          <Ionicons name="camera-outline" size={24} color={COLORS.textPrimary} />
        </TouchableOpacity>
      </View>

      {isLoading && (
        <View style={{ alignItems: 'center', paddingVertical: Platform.OS === 'ios' ? 14 : 10, backgroundColor: COLORS.surface }}>
          <Text style={{ ...TYPOGRAPHY.bodySmall, color: COLORS.textMuted }}>
            🔍 Analyzing your photo with AI...
          </Text>
        </View>
      )}

      {isError ? (
        <View style={styles.centerContainer}>
          <Text style={styles.errorText}>
            {error?.message || "Could not find matching products."}
          </Text>
          <Text style={[TYPOGRAPHY.bodySmall, { color: COLORS.textMuted, textAlign: 'center', marginTop: 6, marginBottom: 16 }]}>
            The AI is still loading, or there was a server issue. Please try again.
          </Text>
          <TouchableOpacity
            onPress={() => refetch()}
            style={{ backgroundColor: COLORS.primary, paddingHorizontal: 24, paddingVertical: Platform.OS === 'ios' ? 16 : 12, borderRadius: 8 }}
          >
            <Text style={{ color: '#fff', fontFamily: 'Inter-SemiBold' }}>Try Again</Text>
          </TouchableOpacity>
        </View>
      ) : products.length === 0 && !isLoading ? (
        <View style={styles.centerContainer}>
          <Text style={styles.emptyText}>No similar products found.</Text>
        </View>
      ) : (
        <>
          <ScrollBadge totalProducts={data?.pages?.[0]?.totalCount || products.length} onPress={() => scrollToTop(true)} />
          <FlatList
            ref={flatListRef}
            data={listData}
            keyExtractor={(item) => item.id}
            renderItem={renderProductItem}
            showsVerticalScrollIndicator={false}
            onViewableItemsChanged={onViewableItemsChanged}
            viewabilityConfig={viewabilityConfig}
            removeClippedSubviews={true}
            initialNumToRender={4}
            maxToRenderPerBatch={4}
            windowSize={3}
            onEndReached={() => {
              if (hasNextPage) fetchNextPage();
            }}
            onEndReachedThreshold={0.5}
            ListFooterComponent={renderFooter}
          />
        </>
      )}

      {/* ================= FOOTER ================= */}
      <View style={[styles.footer, { paddingBottom: 0, height: Platform.OS === 'ios' ? 76 : 66 }]}>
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
            contentContainerStyle={[styles.sheet, { paddingBottom: Math.max(40, insets.bottom + 12) }]}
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
                <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
                  <Text style={{ color: COLORS.textMuted }}>Select a category</Text>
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

      <SimilarProductsSheet ref={similarSheetRef} product={similarProduct} locationId="image_search" />
      <QuickAddSheet ref={quickAddSheetRef} productHandle={quickAddProductHandle} locationId="image_search" />

      <SearchBottomSheet ref={searchSheetRef} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  footer: {
    flexDirection: "row",
    height: 66,
    paddingBottom: 0,
    backgroundColor: COLORS.primary,
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
  },
  footerBtn: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  footerBtnText: {
    color: COLORS.white,
    ...TYPOGRAPHY.overline,
  },
  sheet: {
    padding: 16,
    paddingBottom: 40,
  },
  sheetItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: Platform.OS === 'ios' ? 20 : 16,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  filterBody: {
    flex: 1,
    flexDirection: "row",
  },
  ...FILTER_SHEET_STYLES,
  container: { flex: 1, backgroundColor: COLORS.background },
  centerContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 20 },
  errorText: { ...TYPOGRAPHY.body, color: 'red', textAlign: 'center' },
  emptyText: { ...TYPOGRAPHY.body, color: COLORS.textMuted, textAlign: 'center' },
  listContainer: { padding: 8, paddingBottom: 100 },
  gridItem: { flex: 1, padding: 8, maxWidth: '50%' },
  imagePreviewContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border
  },
  previewImage: {
    width: 40,
    height: 40,
    borderRadius: 8,
    marginRight: 12,
  },
  previewTextContainer: {
    flex: 1,
  },
  previewText: {
    ...TYPOGRAPHY.bodyMedium,
    color: COLORS.textPrimary,
  },
  scanButton: {
    padding: 8,
  },
  footerLoader: {
    padding: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  noMoreText: {
    ...TYPOGRAPHY.bodyMedium,
    color: COLORS.textMuted,
  }
});
