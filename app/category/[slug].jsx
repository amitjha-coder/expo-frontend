import AppHeader from "@/components/AppHeader";
import { StatusBar } from "expo-status-bar";
import SearchBottomSheet from "@/components/SearchBottomSheet";
import Ionicons from "@expo/vector-icons/Ionicons";
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import {
  DRAWER_CONTAINER_STYLE,
  DRAWER_BACKDROP_STYLE,
  DRAWER_WRAPPER_STYLE,
} from "@/constants/drawerStyles";
import { updateFloatingScroll, removeFloatingScroll } from "@/utils/stickyCtaHeight";
import { setWhatsAppPageContext, clearWhatsAppPageContext } from "@/utils/whatsapp";
import {
  BottomSheetBackdrop,
  BottomSheetModal,
  BottomSheetFlatList,
  BottomSheetScrollView
} from "@gorhom/bottom-sheet";
import { useLocalSearchParams, router, useFocusEffect } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Platform, FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
  ActivityIndicator,
  Image,
  DeviceEventEmitter,
  Animated as RNAnimated,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { fetchCategoryProducts, fetchProduct } from "@/lib/api";
import { FILTER_CONFIG } from "@/utils/filterConfig";
import { useAppMenu } from "@/hooks/useAppMenu";
import { COLORS } from "@/constants/colors";
import { TYPOGRAPHY } from "@/constants/typography";
import { FILTER_SHEET_STYLES } from "@/constants/filterSheetStyles";
import ProductCard, { resetCardNavigationLock } from "@/components/ProductCard";
import ProductCardSkeleton from "@/components/ProductCardSkeleton";
import SimilarProductsSheet from "@/components/SimilarProductsSheet";
import QuickAddSheet from "@/components/QuickAddSheet";
import ScrollBadge from "@/components/ScrollBadge";
import { useInfiniteQuery, useQueryClient, keepPreviousData } from "@tanstack/react-query";
import Animated, { FadeInUp, FadeOutUp } from "react-native-reanimated";
import FooterButton from "@/components/FooterButton";
import { pushPromoClick, pushProductImpression, pushPageView, getProductSku, trackCategoryViewed, trackFilterApplied } from "@/lib/analytics";

const InjectedCategoriesBlock = ({ sections, bg, isPrice, currentSlug, theme, title }) => {
  const allItems = sections.reduce((acc, curr) => {
    return [...acc, ...(curr.items || [])];
  }, []);

  if (allItems.length === 0) return null;

  const getThemeColors = (t) => {
    switch (t) {
      case 'green':
        return {
          border: "#81C784",
          badgeBg: "#E6F3E1",
          badgeText: "#0A8F08",
          bottomBg: "#2E7D32",
          text: "#2E7D32"
        };
      case 'blue':
        return {
          border: "#64B5F6",
          badgeBg: "#EAF0FF",
          badgeText: "#001A33",
          bottomBg: "#5B8DEF",
          text: "#001A33"
        };
      default:
        return {
          border: COLORS.primaryLight,
          badgeBg: COLORS.primarySoft,
          badgeText: COLORS.primaryDark,
          bottomBg: COLORS.primary,
          text: COLORS.primaryDark
        };
    }
  };

  const colors = getThemeColors(theme);

  const handleNavigation = (item) => {
    if (!item.route) return;
    pushPromoClick({
      creative_name: "Plp Inpage Categories Block",
      promo_id: String(item.route || item.title || ""),
      promo_name: item.title || "Category Block",
      location_id: `category_${Array.isArray(currentSlug) ? currentSlug[0] : currentSlug}`,
      source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
    });
    let dest = item.route;
    if (item.minPrice || item.maxPrice) {
      const min = item.minPrice || 0;
      const max = item.maxPrice || "max";
      const initialFilter = JSON.stringify({ Price: [{ label: `${min}-${max}` }] });
      const separator = dest.includes('?') ? '&' : '?';
      dest = `${dest}${separator}initialFilter=${encodeURIComponent(initialFilter)}`;
    }
    router.push(dest);
  };

  const sectionTitle = title || sections
    .map(s => s.title || (s.id ? s.id.replace('shopby', 'Shop by ') : ''))
    .filter(Boolean)
    .join(" & ");

  return (
    <View style={[styles.injectedContainer, bg && { backgroundColor: bg }]}>
      {sectionTitle ? (
        <View style={{ alignItems: 'center', marginBottom: 12, marginTop: 4 }}>
          <Text style={{ 
            fontSize: 18, 
            fontWeight: '600', 
            color: colors.text, 
            textTransform: 'capitalize', 
            letterSpacing: 0.5 
          }}>
            {sectionTitle}
          </Text>
          <View style={{ height: 2, width: 40, backgroundColor: colors.border, marginTop: 6, borderRadius: 2 }} />
        </View>
      ) : null}
      <FlatList
        horizontal
        showsHorizontalScrollIndicator={false}
        data={allItems}
        keyExtractor={(item, index) => item.title + index}
        contentContainerStyle={{ paddingHorizontal: 0, paddingVertical: Platform.OS === 'ios' ? 14 : 10 }}
        renderItem={({ item }) => {
          const isSelected = item.route === `/category/${Array.isArray(currentSlug) ? currentSlug[0] : currentSlug}`;
          const hideImg = isPrice ? !item.image : (!item.image || item.hideImage);

          return (
            <Pressable
              style={styles.injectedCardOuter}
              onPress={() => !isSelected && handleNavigation(item)}
            >
              <View style={[styles.injectedCardBg2, { borderColor: colors.border }]} />
              <View style={[styles.injectedCardBg, { borderColor: colors.border }]} />

              <View style={[styles.injectedCardTop, { borderColor: colors.border }]}>
                {hideImg ? (
                  <View style={{ alignItems: 'center' }}>
                    <Text style={{ fontFamily: "Figtree", fontSize: 13, fontWeight: '600', color: colors.text, textAlign: 'center', paddingHorizontal: 4, marginBottom: 6 }}>
                      {item.title}
                    </Text>
                    {!!item.subtitle && (
                      <Text style={{ fontSize: 11, color: colors.text, textAlign: 'center', opacity: 0.8, marginTop: -4 }}>
                        {item.subtitle}
                      </Text>
                    )}
                  </View>
                ) : (
                  <Image
                    source={{
                      uri: item.image,
                    }}
                    style={styles.injectedCardImage}
                    resizeMode="contain"
                  />
                )}
              </View>

              <View style={[styles.injectedCardBadge, { backgroundColor: colors.badgeBg }]}>
                <Text style={[styles.injectedCardBadgeText, { color: colors.badgeText }]}>
                  {item.productCount || 0}+ Designs
                </Text>
              </View>

              <View style={[styles.injectedCardBottom, { backgroundColor: colors.bottomBg }]}>
                <Text style={[styles.injectedCardFooterText, { textTransform: 'capitalize' }]} numberOfLines={1}>
                  {item.title}
                </Text>
              </View>
            </Pressable>
          );
        }}
      />
    </View>
  );
};

const Category = () => {
  const insets = useSafeAreaInsets();
  const { slug, initialFilter } = useLocalSearchParams();
  const skeletonData = Array.from({ length: 6 });
  const queryClient = useQueryClient();
  const [totalProducts, setTotalProducts] = useState(0);
  const { menuData } = useAppMenu();

  const { topCategories, shopByPriceCategories, injectedCategories } = useMemo(() => {
    let top = [];
    let priceCats = [];
    let injected = [];

    if (menuData) {
      const targetRoute = `/category/${Array.isArray(slug) ? slug[0] : slug}`;

      for (const key of Object.keys(menuData)) {
        const menuGroup = menuData[key];
        if (menuGroup && menuGroup.sections) {
          // Check if targetRoute is anywhere in this group
          const topLevelCat = menuData.categories?.find(c => c.id === key);
          let isCurrentInGroup = topLevelCat?.route === targetRoute;

          if (!isCurrentInGroup) {
            for (const section of menuGroup.sections) {
              if (section.items && section.items.some(item => item.route === targetRoute)) {
                isCurrentInGroup = true;
                break;
              }
            }
          }

          if (isCurrentInGroup) {
            let currentItemTop = null;

            for (const section of menuGroup.sections) {
              if (section.id === "shopbyshape" && section.items) {
                for (const item of section.items) {
                  if (item.route) {
                    if (item.route === targetRoute) {
                      currentItemTop = item;
                    } else if (!top.some(r => r.route === item.route)) {
                      top.push(item);
                    }
                  }
                }
              } else if (section.id === "shopbyprice" && section.items) {
                priceCats = section.items.filter(item => item.route);
              } else if (section.id !== "shopbyprice" && section.items) {
                // Other categories go to injected (except shopbyprice)
                injected.push({
                  id: section.id,
                  title: section.title || section.id,
                  items: section.items.filter(item => item.route)
                });
              }
            }
            if (currentItemTop) {
              top.unshift(currentItemTop);
            }
            break;
          }
        }
      }
    }
    return { topCategories: top, shopByPriceCategories: priceCats, injectedCategories: injected };
  }, [menuData, slug]);

  const scrollY = useRef(new RNAnimated.Value(0)).current;
  const HEADER_HEIGHT = 56; // Standard header height

  const clampedScrollY = scrollY.interpolate({
    inputRange: [0, 10000],
    outputRange: [0, 10000],
    extrapolateLeft: 'clamp',
  });

  const scrollYClamped = RNAnimated.diffClamp(clampedScrollY, 0, HEADER_HEIGHT);
  const headerTranslateY = scrollYClamped.interpolate({
    inputRange: [0, HEADER_HEIGHT],
    outputRange: [0, -HEADER_HEIGHT],
    extrapolate: "clamp",
  });

  const [activeSort, setActiveSort] = useState("featured");
  const [selectedFilters, setSelectedFilters] = useState(() => {
    if (initialFilter) {
      try {
        return JSON.parse(initialFilter);
      } catch (e) {
        return {};
      }
    }
    return {};
  });
  const [activeFilterKey, setActiveFilterKey] = useState(null);
  const [similarProduct, setSimilarProduct] = useState(null);
  const [quickAddProductHandle, setQuickAddProductHandle] = useState(null);
  const [quickAddSelectedColor, setQuickAddSelectedColor] = useState(null);

  useEffect(() => {
    const key = `category-${slug}`;
    updateFloatingScroll(key, false);
    const formattedTitle = slug
      ? String(slug).replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())
      : "";
    setWhatsAppPageContext({ type: "collection", title: formattedTitle });
    const id = scrollY.addListener(({ value }) => {
      updateFloatingScroll(key, value > 220);
    });
    return () => {
      scrollY.removeListener(id);
      removeFloatingScroll(key);
      clearWhatsAppPageContext();
    };
  }, [slug, scrollY]);

  const sortSheetRef = useRef(null);
  const filterSheetRef = useRef(null);
  const similarSheetRef = useRef(null);
  const quickAddSheetRef = useRef(null);
  const flatListRef = useRef(null);
  const globalSearchSheetRef = useRef(null);

  const handleShowSimilar = useCallback((product) => {
    similarSheetRef.current?.present();
    setTimeout(() => {
      setSimilarProduct(product);
    }, 50);
  }, []);

  const handleQuickAdd = useCallback((product, color) => {
    setQuickAddProductHandle(product.handle);
    setQuickAddSelectedColor(color);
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

  /* ================= REACT QUERY ================= */

  const {
    data,
    fetchNextPage,
    hasNextPage,
    isLoading,
    isFetching,
    isFetchingNextPage,
  } = useInfiniteQuery({
    queryKey: ["category", slug, activeSort, selectedFilters],
    initialPageParam: null,
    queryFn: ({ pageParam = null }) =>
      fetchCategoryProducts({
        handle: slug,
        limit: 24,
        cursor: pageParam,
        sort: activeSort,
        filters: JSON.stringify(selectedFilters),
      }),

    getNextPageParam: (lastPage) =>
      lastPage.pageInfo?.hasNextPage
        ? lastPage.pageInfo.endCursor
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

  const [persistedFilters, setPersistedFilters] = useState({});

  useEffect(() => {
    if (data?.pages?.[0]?.filters) {
      setPersistedFilters(data.pages[0].filters);
    }
  }, [data?.pages]);

  const filters = data?.pages?.[0]?.filters || persistedFilters;

  useEffect(() => {
    if (typeof data?.pages?.[0]?.totalProducts === "number") {
      setTotalProducts(data.pages[0].totalProducts);
    }
  }, [data]);

  useEffect(() => {
    scrollToTop();
    pushPageView({
      page_name: "PLP",
      screen_name: `category_${slug}`,
      location_id: `category_${slug}`,
      category_slug: String(slug || ""),
      source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
    });
    if (initialFilter) {
      try {
        setSelectedFilters(JSON.parse(initialFilter));
      } catch (e) {
        setSelectedFilters({});
      }
    } else {
      setSelectedFilters({});
    }
    setPersistedFilters({});
  }, [slug, initialFilter]);

  const categoryTrackedSlugRef = useRef("");
  useEffect(() => {
    if (products.length > 0) {
      if (categoryTrackedSlugRef.current !== slug) {
        categoryTrackedSlugRef.current = slug;
        // The collection API returns the Shopify collection (GID + title) on the first
        // page; the WebEngage Id must be its numeric id, not the slug.
        const collectionInfo = data?.pages?.[0]?.collection;
        const categoryTitle = collectionInfo?.title || String(slug || "")
          .split("-")
          .map((w) => (w ? w.charAt(0).toUpperCase() + w.slice(1) : ""))
          .join(" ");

        // Resolve subcategories (when viewing a parent category) or sub_category_id (when viewing a sub-category).
        let subCategoryId = "";
        let subcategories = [];
        if (menuData && slug) {
          const slugRoute = `/category/${String(slug).toLowerCase()}`;
          const directKey = Object.keys(menuData).find((k) => k.toLowerCase() === String(slug).toLowerCase());
          if (directKey && Array.isArray(menuData[directKey]?.sections)) {
            subcategories = menuData[directKey].sections
              .flatMap((s) => s.items || [])
              .map((it) => it?.title)
              .filter(Boolean);
          } else {
            // Check if slug is a child item of one of the menu categories
            for (const catKey of Object.keys(menuData)) {
              const sections = menuData[catKey]?.sections || [];
              const allItems = sections.flatMap((s) => s.items || []);
              const matchedSub = allItems.find(
                (it) => String(it?.route || "").toLowerCase() === slugRoute
              );
              if (matchedSub) {
                subCategoryId = collectionInfo?.id || String(slug);
                subcategories = [matchedSub.title || categoryTitle];
                break;
              }
            }
          }
        }

        trackCategoryViewed({
          id: collectionInfo?.id || "",
          title: categoryTitle,
          productCount: totalProducts || products.length,
          subCategoryId,
          subcategories,
        });
      }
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

  useEffect(() => {
    const keys = Object.keys(filters);
    if (keys.length && !activeFilterKey) {
      setActiveFilterKey(keys[0]);
    }
  }, [filters]);

  /* ================= FILTER HELPERS ================= */

  const appliedCountByGroup = (key) =>
    selectedFilters[key]?.length || 0;

  const totalAppliedCount = Object.values(selectedFilters)
    .flat().length;

  const orderedFilterKeys = useMemo(
    () =>
      Object.keys(filters).sort((a, b) => {
        let orderA = FILTER_CONFIG[a]?.order ?? (a.toLowerCase().includes("size") ? 2 : 99);
        let orderB = FILTER_CONFIG[b]?.order ?? (b.toLowerCase().includes("size") ? 2 : 99);
        return orderA - orderB;
      }),
    [filters]
  );

  const formatPriceLabel = (label) => {
    if (label === "0-15000") return "Under 15k";
    if (label === "15000-30000") return "15k - 30k";
    if (label === "30000-50000") return "30k - 50k";
    if (label === "50000-75000") return "50k - 75k";
    if (label === "75000-100000") return "75k - 100k";
    if (label === "100000-250000") return "100k - 250k";
    if (label === "250000-max") return "Above 250k";
    return label;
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

  /* ================= ACTIONS ================= */

  const handleSortSelect = (val) => {
    pushPromoClick({
      creative_name: "Plp Sort-by",
      promo_id: String(val || ""),
      promo_name: String(val || ""),
      location_id: `category_${slug}`,
      source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
    });
    sortSheetRef.current?.close();
    setTimeout(() => {
      setActiveSort(val);
      scrollToTop();
    }, 100);
  };

  const toggleFilter = (groupKey, option) => {
    pushPromoClick({
      creative_name: "Plp Filters",
      promo_id: `${groupKey}:${option?.label || option?.value || ""}`,
      promo_name: `${groupKey}: ${option?.label || option?.value || ""}`,
      location_id: `category_${slug}`,
      source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
    });
    const prev = selectedFilters[groupKey] || [];
    const exists = prev.some((o) => o.label === option.label);

    if (!exists) {
      trackFilterApplied({
        filterValue: String(option?.label || option?.value || ""),
        category: String(FILTER_CONFIG[groupKey]?.label || groupKey || slug || ""),
      });
    }

    const updated = exists
      ? prev.filter((o) => o.label !== option.label)
      : [...prev, option];

    const next = { ...selectedFilters };

    updated.length
      ? (next[groupKey] = updated)
      : delete next[groupKey];

    setTimeout(() => {
      setSelectedFilters(next);
      scrollToTop();
    }, 100);
  };

  const clearAll = () => {
    pushPromoClick({
      creative_name: "Plp Clear All Filters",
      promo_id: "clear_all_filters",
      promo_name: "Clear All Filters",
      location_id: `category_${slug}`,
      source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
    });
    setTimeout(() => {
      setSelectedFilters({});
      scrollToTop();
    }, 100);
  };

  const loadMore = () => {
    if (hasNextPage && !isFetchingNextPage) fetchNextPage();
  };

  const formatCategoryTitle = (rawSlug) => {
    if (!rawSlug) return "";
    const name = Array.isArray(rawSlug) ? rawSlug[0] : rawSlug;
    return name
      .replace(/[-_]/g, " ")
      .split(" ")
      .filter(Boolean)
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
      .join(" ");
  };

  const formattedCount = totalProducts ? ` (${Number(totalProducts).toLocaleString("en-IN")})` : "";
  const title = `${formatCategoryTitle(slug)}${formattedCount}`;

  /* ================= ROUTING ================= */
  const isNavigatingRef = useRef(false);
  const lastNavTimeRef = useRef(0);

  useFocusEffect(
    useCallback(() => {
      isNavigatingRef.current = false;
      lastNavTimeRef.current = 0;
      resetCardNavigationLock();
    }, [])
  );

  const handleProductPress = useCallback((handle, color) => {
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
      location_id: `category_${slug}`,
      source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
    });
    queryClient.prefetchQuery({
      queryKey: ["product", handle],
      queryFn: () => fetchProduct(handle),
    });
    router.push({
      pathname: `/products/${handle}`,
      params: { color, collection: slug }
    });

    setTimeout(() => {
      isNavigatingRef.current = false;
    }, 1000);
  }, [queryClient, slug]);

  const openGlobalSearch = () => {
    globalSearchSheetRef.current?.present();
  };


  /* ================= UI ================= */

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

      const productCountSoFar = i + 2;

      // Repeat blocks until 5th page (~120 products)
      if (productCountSoFar <= 120) {
        if (productCountSoFar % 24 === 8 && injectedCategories && injectedCategories.length > 0) {
          rows.push({
            id: `injected_style_${i}`,
            type: 'injected_categories',
            sections: injectedCategories,
            title: "Shop By Style",
            bg: COLORS.gradientStart
          });
        } else if (productCountSoFar % 24 === 16 && shopByPriceCategories && shopByPriceCategories.length > 0) {
          rows.push({
            id: `injected_price_${i}`,
            type: 'injected_categories',
            sections: [{ items: shopByPriceCategories }],
            bg: COLORS.trendingGreen,
            isPrice: true,
            theme: 'green',
            title: "Shop By Price"
          });
        } else if (productCountSoFar % 24 === 20 && topCategories && topCategories.length > 0) {
          rows.push({
            id: `injected_shape_${i}`,
            type: 'injected_categories',
            sections: [{ items: topCategories }],
            bg: COLORS.infoSoft,
            theme: 'blue',
            title: "Shop By Shape"
          });
        }
      }
    }
    return rows;
  }, [products, isLoading, injectedCategories, shopByPriceCategories, topCategories]);

  const renderProductItem = useCallback(({ item, index }) => {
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

    if (item.type === 'injected_categories') {
      return (
        <InjectedCategoriesBlock
          sections={item.sections}
          bg={item.bg}
          isPrice={item.isPrice}
          currentSlug={slug}
          theme={item.theme}
          title={item.title}
        />
      );
    }

    if (item.type === 'product_row') {
      return (
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 4, paddingHorizontal: 10, width: '100%' }}>
          <View style={{ width: "49%", marginTop: 10 }}>
            <ProductCard
              item={item.items[0]}
              index={item.startIndex}
              onPress={handleProductPress}
              onShowSimilar={handleShowSimilar}
              onQuickAdd={handleQuickAdd}
            />
          </View>
          {item.items[1] ? (
            <View style={{ width: "49%", marginTop: 10 }}>
              <ProductCard
                item={item.items[1]}
                index={item.startIndex + 1}
                onPress={handleProductPress}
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

  return (
    <View style={[styles.container, { paddingTop: 0 }]}>
      <StatusBar style="dark" />

      {/* Solid background for status bar to prevent scrolling content from showing through */}
      <View style={{
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        height: insets.top,
        backgroundColor: "#FFFFFF",
        zIndex: 20,
      }} />

      <View style={{
        paddingTop: insets.top,
        backgroundColor: "#FFFFFF",
        zIndex: 10,
      }}>
        <AppHeader
          title={title}
          isListing
          showCart
          showWishlist
          showSearch
          onSearchPress={openGlobalSearch}
        />
      </View>

      {/* Full screen loader overlay while refetching to show click registered */}
      {isFetching && !isFetchingNextPage && !isLoading && (
        <View style={[styles.loadingOverlay, { marginTop: HEADER_HEIGHT }]}>
          <ActivityIndicator size="large" color={COLORS.primary} />
        </View>
      )}

      <ScrollBadge totalProducts={totalProducts} onPress={() => scrollToTop(true)} />

      <RNAnimated.FlatList
        ref={flatListRef}
        style={{ flex: 1 }}
        onScroll={RNAnimated.event(
          [{ nativeEvent: { contentOffset: { y: scrollY } } }],
          { useNativeDriver: true }
        )}
        scrollEventThrottle={16}
        data={listData}
        keyExtractor={(item, i) => item.id}
        onEndReached={hasNextPage ? loadMore : null}
        onEndReachedThreshold={0.5}
        showsVerticalScrollIndicator={false}
        initialNumToRender={12}
        maxToRenderPerBatch={12}
        windowSize={21}
        removeClippedSubviews={true}
        onViewableItemsChanged={onViewableItemsChanged}
        viewabilityConfig={viewabilityConfig}
        contentContainerStyle={{
          paddingTop: 5,
          paddingBottom:
            (insets.bottom > 0
              ? insets.bottom + (Platform.OS === "ios" ? 2 : 8)
              : 12) + 86,
        }}
        renderItem={renderProductItem}
        ListEmptyComponent={
          !isLoading ? (
            <View style={styles.emptyState}>
              <Text style={styles.emptyTitle}>No products found</Text>
              <Text style={styles.emptyText}>
                {totalAppliedCount
                  ? "Try clearing filters or choose different options."
                  : "We couldn't find any products in this category."}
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
          ) : !hasNextPage && products.length > 0 ? (
            <View style={styles.endOfList}>
              <MaterialCommunityIcons name="diamond-stone" size={28} color={COLORS.primary} style={styles.endOfListIcon} />
              <Text style={styles.endOfListTitle}>End of Collection</Text>
              <Text style={styles.endOfListText}>You have explored all the exquisite pieces in this selection.</Text>
            </View>
          ) : null
        }
      />

      <SimilarProductsSheet
        ref={similarSheetRef}
        product={similarProduct}
        locationId="plp"
        onClose={() => setSimilarProduct(null)}
        onProductPress={handleProductPress}
      />

      <QuickAddSheet
        ref={quickAddSheetRef}
        productHandle={quickAddProductHandle}
        initialColor={quickAddSelectedColor}
        locationId="plp"
      />


      {/* ================= FLOATING FILTER & SORT DOCK (Exact Same Style as Bottom Bar) ================= */}
      <View
        style={[
          styles.floatingDock,
          {
            bottom:
              insets.bottom > 0
                ? insets.bottom + (Platform.OS === "ios" ? 2 : 8)
                : 12,
          },
        ]}
      >
        <FooterButton
          icon="categories"
          label="Categories"
          onPress={() => router.push("/category")}
        />
        <FooterButton
          icon="sort"
          label="Sort"
          onPress={() => sortSheetRef.current?.present()}
        />
        <FooterButton
          icon="filter"
          label="Filter"
          badgeCount={totalAppliedCount}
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
            {[
              { label: "Featured", value: "featured" },
              { label: "Best Selling", value: "best_selling" },
              { label: "Price, low to high", value: "price_low_high" },
              { label: "Price, high to low", value: "price_high_low" },
              { label: "Alphabetically, A-Z", value: "az" }
            ].map((option) => (
              <Pressable
                key={option.value}
                style={styles.sheetItem}
                onPress={() => handleSortSelect(option.value)}
              >
                <Text style={TYPOGRAPHY.body}>{option.label}</Text>
                {activeSort === option.value && <Ionicons name="checkmark" size={20} color={COLORS.primary} />}
              </Pressable>
            )
            )}
          </BottomSheetScrollView>
        </View>
      </BottomSheetModal>

      {/* ================= FILTER SHEET ================= */}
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
          {/* FIXED HEADER */}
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

          {/* SCROLLABLE BODY PANELS */}
          <View style={{ flex: 1, flexDirection: "row" }}>
            {/* LEFT PANEL */}
            <View style={styles.leftPanel}>
              <BottomSheetFlatList
                data={orderedFilterKeys}
                keyExtractor={(k) => k}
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
                    {!!appliedCountByGroup(item) && (
                      <View style={styles.badge}>
                        <Text style={styles.badgeText}>
                          {appliedCountByGroup(item)}
                        </Text>
                      </View>
                    )}
                  </Pressable>
                )}
              />
            </View>

            {/* RIGHT PANEL */}
            <View style={styles.rightPanel}>
              {activeFilterKey && filters[activeFilterKey] ? (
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
                  keyExtractor={(i) => i.label}
                  showsVerticalScrollIndicator={false}
                  renderItem={({ item }) => {
                    const checked = selectedFilters[activeFilterKey]?.some(
                      (s) => s.label === item.label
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
                          {activeFilterKey === "Price" ? formatPriceLabel(item.label) : item.label}
                        </Text>
                        <Text style={styles.count}>{item.count}</Text>
                      </Pressable>
                    );
                  }}
                />
              ) : (
                <View style={styles.emptyState}>
                  <Text style={{ color: COLORS.textMuted }}>Select a category</Text>
                </View>
              )}
            </View>
          </View>

          {/* FIXED FOOTER */}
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

      <SearchBottomSheet ref={globalSearchSheetRef} />
    </View>
  );
};

export default Category;


/* ================= COMPONENTS ================= */

const renderBackdrop = (props) => (
  <BottomSheetBackdrop
    {...props}
    appearsOnIndex={0}
    disappearsOnIndex={-1}
    pressBehavior="close"
    style={[props.style, DRAWER_BACKDROP_STYLE]}
  />
);

/* ================= STYLES ================= */

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  collectionsSection: {
    paddingVertical: Platform.OS === 'ios' ? 16 : 12,
    paddingHorizontal: 0,
    backgroundColor: COLORS.white,
    marginBottom: 4,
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
    paddingHorizontal: 8,
    gap: 6,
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

  floatingDock: {
    position: "absolute",
    left: 16,
    right: 16,
    backgroundColor: "#FFFFFF",
    borderRadius: 22,
    paddingTop: 13,
    paddingBottom: 13,
    paddingHorizontal: Platform.OS === "ios" ? 12 : 10,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    ...Platform.select({
      ios: {
        shadowColor: "#270F05",
        shadowOffset: { width: 0, height: -4 },
        shadowOpacity: 0.08,
        shadowRadius: 14,
      },
      android: {
        elevation: 14,
      },
      web: {
        boxShadow: "0 -4px 16px rgba(39, 15, 5, 0.08)",
      },
    }),
    zIndex: 40,
  },
  dockDivider: {
    width: 1,
    height: 22,
    backgroundColor: "#E8DDD9",
  },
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

  ...FILTER_SHEET_STYLES,

  emptyState: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },

  endOfList: {
    paddingHorizontal: 20,
    paddingVertical: 40,
    alignItems: "center",
    justifyContent: "center",
  },

  endOfListIcon: {
    marginBottom: 12,
    opacity: 0.8,
  },

  endOfListTitle: {
    fontFamily: "Figtree", fontSize: 18, color: COLORS.primary, fontWeight: "600",
    letterSpacing: 0.5,
    marginBottom: 8,
    textAlign: "center",
  },

  endOfListText: {
    fontSize: 14,
    color: "#888",
    fontWeight: "400",
    textAlign: "center",
    lineHeight: 20,
    paddingHorizontal: 20,
  },

  injectedContainer: {
    marginVertical: 16,
    paddingVertical: Platform.OS === 'ios' ? 20 : 16,
    backgroundColor: COLORS.gradientStart,
  },

  injectedCardOuter: {
    width: 145,
    height: 180,
    marginHorizontal: 10,
    borderRadius: 20,
    backgroundColor: COLORS.surface,
    overflow: "hidden",
    alignItems: "center",
    position: "relative",
  },

  injectedCardBg: {
    position: "absolute",
    top: 28,
    left: 18,
    width: 50,
    height: 70,
    borderWidth: 1,
    borderColor: COLORS.primaryLight,
    borderRadius: 16,
    transform: [{ rotate: "-12deg" }],
  },

  injectedCardBg2: {
    position: "absolute",
    top: 28,
    right: 18,
    width: 50,
    height: 70,
    borderWidth: 1,
    borderColor: COLORS.primaryLight,
    borderRadius: 16,
    transform: [{ rotate: "12deg" }],
  },



  injectedCardTop: {
    width: 100,
    height: 100,
    marginTop: 18,
    backgroundColor: COLORS.white,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.primaryLight,
    justifyContent: "center",
    alignItems: "center",

    shadowColor: "#000",
    shadowOpacity: 0.08,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
    elevation: 3,

    zIndex: 5,
  },

  injectedCardImage: {
    width: 70,
    height: 70,
  },

  injectedCardBadge: {
    position: "absolute",
    top: 108,
    backgroundColor: COLORS.primarySoft,
    paddingHorizontal: 10,
    height: 24,
    borderRadius: 12,
    justifyContent: "center",
    alignItems: "center",
    zIndex: 10,
  },

  injectedCardBadgeText: {
    fontFamily: "Figtree", color: COLORS.primaryDark, fontSize: 10, fontWeight: "600",
  },

  injectedCardBottom: {
    position: "absolute",
    bottom: 0,
    width: "100%",
    padding: 10,
    backgroundColor: COLORS.primary,
    justifyContent: "center",
    alignItems: "center",

    borderBottomLeftRadius: 20,
    borderBottomRightRadius: 20,
  },

  injectedCardFooterText: {
    fontFamily: "Figtree", color: COLORS.white, fontWeight: "600", fontSize: 12,
  },
  loadingOverlay: {
    position: "absolute",
    top: 60,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(255,255,255,0.6)",
    zIndex: 100,
    justifyContent: "center",
    alignItems: "center",
  },
});
