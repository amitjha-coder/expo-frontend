import React, { useCallback, useState, useEffect, forwardRef } from "react";
import {
  Platform,
  View,
  Text,
  StyleSheet,
  Pressable,
  Dimensions,
  useWindowDimensions,
} from "react-native";
import {
  BottomSheetModal,
  BottomSheetBackdrop,
  BottomSheetFlatList,
} from "@gorhom/bottom-sheet";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  fetchCategoryProducts,
  searchProducts,
  fetchProductRelated,
} from "@/lib/api";
import ProductCard from "./ProductCard";
import ProductGridSkeleton from "./ProductGridSkeleton";
import Ionicons from "@expo/vector-icons/Ionicons";
import { COLORS, SIZES } from "@/constants/colors";
import {
  DRAWER_CONTAINER_STYLE,
  DRAWER_BACKDROP_STYLE,
  DRAWER_BACKGROUND_STYLE,
  DRAWER_WRAPPER_STYLE,
  DRAWER_HEADER_STYLE,
  DRAWER_TITLE_STYLE,
  DRAWER_CLOSE_STYLE,
} from "@/constants/drawerStyles";
import { pushPromoClick } from "@/lib/analytics";

const SimilarProductsSheet = forwardRef(function SimilarProductsSheet(
  { product, onClose, onProductPress, locationId = "homepage" },
  ref
) {
  const insets = useSafeAreaInsets();
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);

  // Opens dynamically based on content up to max 80%
  const maxDynamicContentSize = Math.round(windowHeight * 0.8);
  const maxListHeight = Math.max(250, maxDynamicContentSize - 65);

  const viewportWidth = Math.min(windowWidth, 480);
  const CARD_WIDTH = (viewportWidth - 32 - 14) / 2;

  useEffect(() => {
    if (product) {
      loadSimilarProducts();
    } else {
      setProducts([]);
    }
  }, [product]);

  const loadSimilarProducts = async () => {
    setLoading(true);
    try {
      let fullProduct = product;

      if (!product?.matchingProducts && product?.handle) {
        try {
          const res = await fetchProductRelated(product.handle);
          if (res?.product) {
            fullProduct = res.product;
          }
        } catch (e) {
          console.log(e);
        }
      }

      const combinedProducts = [];
      if (fullProduct?.matchingProducts?.length > 0) {
        combinedProducts.push(...fullProduct.matchingProducts);
      }

      if (combinedProducts.length > 0) {
        const uniqueProducts = combinedProducts.reduce((acc, current) => {
          const x = acc.find((item) => item.id === current.id);
          if (!x && current.id !== fullProduct.id) {
            return acc.concat([current]);
          } else {
            return acc;
          }
        }, []);

        setProducts(uniqueProducts);
        setLoading(false);
        return;
      }

      let res;
      if (fullProduct?.collectionHandles?.length > 0) {
        res = await fetchCategoryProducts({
          handle: fullProduct.collectionHandles[0],
          limit: 10,
        });
      } else {
        const query =
          fullProduct?.type ||
          fullProduct?.productType ||
          fullProduct?.title?.split(" ")?.[0] ||
          "";
        res = await searchProducts({
          query: query || undefined,
          limit: 10,
        });
      }
      setProducts((res?.products || []).filter((p) => p.id !== fullProduct.id));
    } catch (err) {
      console.log("Load similar products error", err);
    } finally {
      setLoading(false);
    }
  };

  const renderBackdrop = useCallback(
    (props) => (
      <BottomSheetBackdrop
        {...props}
        opacity={0.45}
        disappearsOnIndex={-1}
        appearsOnIndex={0}
        pressBehavior="close"
        style={[props.style, DRAWER_BACKDROP_STYLE]}
      />
    ),
    []
  );

  const handleProductPress = useCallback(
    (handle, color) => {
      pushPromoClick({
        creative_name: "Similar Products Sheet",
        promo_id: String(handle || ""),
        promo_name: String(handle || "Similar Product"),
        location_id: locationId || "homepage",
        source:
          Platform.OS === "ios"
            ? "iOS"
            : Platform.OS === "android"
            ? "Android"
            : "Web",
      });
      ref?.current?.dismiss();
      onProductPress?.(handle, color);
    },
    [onProductPress, ref, locationId]
  );

  return (
    <BottomSheetModal
      ref={ref}
      index={0}
      snapPoints={["80%"]}
      enableDynamicSizing={false}
      enablePanDownToClose
      enableContentPanningGesture={false}
      handleComponent={null}
      backdropComponent={renderBackdrop}
      containerStyle={DRAWER_CONTAINER_STYLE}
      backgroundStyle={styles.sheetBackground}
      onDismiss={onClose}
    >
      <View style={styles.sheetContainer}>
        {/* FIXED HEADER MATCHING CUSTOMIZE DRAWER */}
        <View style={styles.header}>
          <Text style={styles.title}>Similar Products</Text>
          <Pressable
            hitSlop={8}
            style={styles.closeBtn}
            onPress={() => ref?.current?.dismiss()}
            accessibilityLabel="Close Drawer"
          >
            <Ionicons name="close" size={20} color="#270F05" />
          </Pressable>
        </View>

        {/* SCROLLABLE LIST */}
        {loading ? (
          <View style={styles.skeletonWrap}>
            {/* Same geometry as the FlatList: listContent paddingTop 16, columnWrapper 16 / 14 / 16 */}
            <ProductGridSkeleton
              count={4}
              paddingHorizontal={16}
              paddingTop={16}
              gap={14}
              itemWidth={CARD_WIDTH}
              rowGap={16}
              simple
            />
          </View>
        ) : (
          <BottomSheetFlatList
            data={products}
            keyExtractor={(item) => String(item.id)}
            numColumns={2}
            columnWrapperStyle={styles.columnWrapper}
            renderItem={({ item }) => (
              <ProductCard
                item={item}
                onPress={handleProductPress}
                isSimple={true}
                containerStyle={{ maxWidth: CARD_WIDTH }}
              />
            )}
            contentContainerStyle={[styles.listContent, { paddingBottom: Math.max(32, insets.bottom + 16) }]}
            style={{ flex: 1 }}
            showsVerticalScrollIndicator={false}
          />
        )}
      </View>
    </BottomSheetModal>
  );
});

export default SimilarProductsSheet;

const styles = StyleSheet.create({
  sheetBackground: DRAWER_BACKGROUND_STYLE,
  sheetContainer: DRAWER_WRAPPER_STYLE,
  header: DRAWER_HEADER_STYLE,
  title: DRAWER_TITLE_STYLE,
  closeBtn: DRAWER_CLOSE_STYLE,
  columnWrapper: {
    justifyContent: "space-between",
    gap: 14,
    paddingHorizontal: 16,
    marginBottom: 16,
  },
  listContent: {
    paddingTop: 16,
    paddingBottom: 32,
  },
  // Top-aligned like the real list (it was vertically centred, so cards jumped up on load).
  skeletonWrap: {
    flex: 1,
  },
});
