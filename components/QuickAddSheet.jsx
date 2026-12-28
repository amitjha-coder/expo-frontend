import React, { useCallback, useMemo, useState, useEffect, useRef, forwardRef } from "react";
import {
  Platform,
  StyleSheet,
  Text,
  View,
  Pressable,
  Animated,
  ActivityIndicator,
  useWindowDimensions,
} from "react-native";
import {
  BottomSheetModal,
  BottomSheetScrollView,
  BottomSheetBackdrop,
} from "@gorhom/bottom-sheet";
import { Ionicons } from "@expo/vector-icons";
import { getDispatchInfo, getOrderDispatchFields } from "@/lib/dispatch";
import { LinearGradient } from "expo-linear-gradient";
import {
  DRAWER_CONTAINER_STYLE,
  DRAWER_BACKDROP_STYLE,
  DRAWER_HEADER_STYLE,
  DRAWER_TITLE_STYLE,
  DRAWER_CLOSE_STYLE,
} from "@/constants/drawerStyles";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useQuery } from "@tanstack/react-query";
import { useDispatch, useSelector } from "react-redux";
import AsyncStorage from "@react-native-async-storage/async-storage";

import {
  fetchProduct,
  fetchProductVariants,
  addToCartApi,
  getCartSessionId,
} from "@/lib/api";
import { setCartData } from "@/store/slices/cartSlice";
import { COLORS } from "@/constants/colors";
import Shimmer from "@/components/Shimmer";
import { ShoppingBagIcon } from "@/components/HeaderIcons";
import Toast from "react-native-toast-message";
import { pushPromoClick, logAddToCart, trackVariantSelected } from "@/lib/analytics";

export const getColorKey = (value) => {
  if (!value || typeof value !== "string") return null;
  const v = value.toLowerCase();
  if (v.includes("yellow")) return "yellow";
  if (v.includes("rose")) return "rose";
  if (v.includes("white")) return "white";
  if (v.includes("platinum") || v.includes("plt") || v.includes("950")) return "platinum";
  return null;
};

export const ColorDotGradient = ({ colorKey, style }) => {
  let colors = ["#E0E0E0", "#CCCCCC"];
  let locations = [0, 1];

  if (colorKey === "yellow") {
    colors = ["rgb(197, 153, 34)", "rgb(234, 213, 158)", "rgb(197, 153, 34)"];
    locations = [0.18, 0.48, 0.84];
  } else if (colorKey === "rose") {
    colors = ["rgb(242, 181, 181)", "rgb(248, 219, 219)", "rgb(242, 181, 181)"];
    locations = [0.1, 0.55, 0.9];
  } else if (colorKey === "white") {
    colors = ["rgb(223, 223, 223)", "rgb(245, 245, 245)", "rgb(223, 223, 223)"];
    locations = [0.3, 0.5, 0.7];
  } else if (colorKey === "platinum") {
    colors = ["rgb(221, 221, 221)", "rgb(255, 255, 255)", "rgb(221, 221, 221)"];
    locations = [0.27, 0.48, 0.75];
  }

  return (
    <LinearGradient
      colors={colors}
      locations={locations}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={style}
    />
  );
};

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

// Loading placeholder that mirrors the drawer: price card + stock strip, 3x2 metal
// tiles, a row of size tiles. Uses the same card / grid styles as the real content.
const DrawerSkeleton = ({ colorCardWidth, sizeCardWidth, hideColor = false, footerPaddingBottom = 16 }) => (
  <View style={{ flex: 1 }}>
    <View style={{ flex: 1 }}>
      <View style={styles.sheetPriceCard}>
        <View style={styles.sheetPriceRow}>
          {/* offer price (23 line) · struck price (16) · "% OFF" badge (~18) */}
          <Shimmer width={96} height={22} radius={6} />
          <Shimmer width={58} height={13} radius={6} />
          <Shimmer width={56} height={18} radius={6} />
        </View>
        {/* stock strip: 8 + 16 + 8, radius 9 */}
        <Shimmer width="100%" height={32} radius={9} />
      </View>

      {!hideColor && (
        <View style={styles.sectionCard}>
          <View style={styles.sectionHeaderWrap}>
            <Shimmer width={180} height={14} radius={6} />
            <Shimmer width={56} height={12} radius={6} />
          </View>
          <View style={styles.colorGrid}>
            {Array.from({ length: 6 }).map((_, i) => (
              <View key={i} style={[styles.colorCard, { width: colorCardWidth }]}>
                {/* colorDot 24 · karat 16 line · metal 13.5 line (labels 1 apart) */}
                <Shimmer width={24} height={24} radius={12} delay={i * 80} />
                <View style={{ alignItems: "center", gap: 3 }}>
                  <Shimmer width={30} height={13} radius={5} delay={i * 80} />
                  <Shimmer width={58} height={10} radius={5} delay={i * 80} />
                </View>
              </View>
            ))}
          </View>
        </View>
      )}

      <View style={styles.sectionCard}>
        <View style={styles.sectionHeaderWrap}>
          <Shimmer width={110} height={14} radius={6} />
          <Shimmer width={56} height={12} radius={6} />
        </View>
        <View style={styles.sizeGrid}>
          {Array.from({ length: 5 }).map((_, i) => (
            <View key={i} style={[styles.sizeCard, { width: sizeCardWidth }]}>
              <Shimmer width={22} height={14} radius={6} delay={i * 80} />
            </View>
          ))}
        </View>
      </View>
    </View>

    {/* Footer CTA is always shown by the real drawer: reserve it so nothing jumps on load. */}
    <View style={[styles.sheetFooter, { paddingBottom: footerPaddingBottom }]}>
      <Shimmer width="100%" height={46} radius={12} />
    </View>
  </View>
);

// Explains the green dot shown on in-stock metal / size tiles.
const InStockLegend = () => (
  <View style={styles.legend}>
    <View style={styles.legendDot} />
    <Text style={styles.legendText}>In stock</Text>
  </View>
);

// Drawer text colors (match the PDP size & customization card)
const INK = "#270F05";
const INK_MUTED = "#6E5E59";
const CARD_BORDER = "#EAEAEA";
const fs = (n) => (Platform.OS === "ios" ? n + 2 : n);

const QuickAddSheet = forwardRef(
  (
    {
      productHandle,
      initialProduct,
      initialColor,
      initialSize,
      initialQuantity = 1,
      showQuantity = false,
      hideColor = false,
      onVariantChange,
      onConfirm,
      onDismiss,
      title = "Customize & Add",
      confirmButtonText,
      locationId = "homepage",
    },
    ref
  ) => {
    const insets = useSafeAreaInsets();
    const dispatch = useDispatch();
    const cartItems = useSelector((state) => state.cart?.items) || [];
    const { width: windowWidth } = useWindowDimensions();

    // Compact height when color section is hidden (Cart Edit), full 80% when showing color + size
    const snapPoints = useMemo(() => [hideColor ? "56%" : "80%"], [hideColor]);

    // Track actual measured inner width of sectionCard so 3-col color grid & 5-col size grid
    // never wrap to 2 columns due to borders, scrollbars, or sub-pixel rounding on any screen.
    const [measuredGridWidth, setMeasuredGridWidth] = useState(0);
    const viewportWidth = Math.min(windowWidth, 480);
    // 16*2 outer margin + 14*2 inner padding + 2px border + 6px safety buffer = 68
    const fallbackGridWidth = Math.max(200, viewportWidth - 68);
    const effectiveGridWidth = measuredGridWidth > 0 ? measuredGridWidth : fallbackGridWidth;
    const GAP = 8;
    const sizeCardWidth = Math.floor((effectiveGridWidth - GAP * 4 - 2) / 5);
    const colorCardWidth = Math.floor((effectiveGridWidth - GAP * 2 - 2) / 3);

    const [selectedColor, setSelectedColor] = useState(null);
    const [selectedSize, setSelectedSize] = useState(null);
    const [selectedQty, setSelectedQty] = useState(Number(initialQuantity) || 1);
    const [activeVariant, setActiveVariant] = useState(null);
    const [isAddingToCart, setIsAddingToCart] = useState(false);

    const { data, isLoading: isProductLoading } = useQuery({
      queryKey: ["product", productHandle],
      queryFn: () => fetchProduct(productHandle),
      enabled: !!productHandle,
    });

    const { data: variantsData } = useQuery({
      queryKey: ["product-variants", productHandle],
      queryFn: () => fetchProductVariants(productHandle),
      enabled: !!productHandle && !!data?.product,
    });

    const product = initialProduct || data?.product || null;
    const variants = product?.variants || variantsData?.variants || null;
    const isLoading = !product && isProductLoading;

    useEffect(() => {
      if (initialColor) setSelectedColor(initialColor);
    }, [initialColor]);

    useEffect(() => {
      if (initialSize) setSelectedSize(String(initialSize));
    }, [initialSize]);

    useEffect(() => {
      setSelectedQty(Math.max(1, Number(initialQuantity) || 1));
    }, [initialQuantity]);

    /* ================= INIT VARIANT SELECTION ================= */
    useEffect(() => {
      if (!product) return;

      if (!variants) {
        if (product.defaultVariant) {
          setSelectedColor(product.defaultVariant.color);
          setSelectedSize(product.defaultVariant.size);
          setActiveVariant(product.defaultVariant);
        } else if (product.variantOptions) {
          setSelectedColor(product.variantOptions.colors?.[0] || null);
          setSelectedSize(product.variantOptions.sizes?.[0] || null);
        }
        return;
      }

      let matched = null;
      const inStock = variants.filter(
        (v) => v.availableForSale ?? v.inStock
      );

      if (initialColor) {
        const colorMatched = variants.filter((v) => {
          const color =
            v.selectedOptions?.find((o) => o?.name?.toLowerCase() === "color")
              ?.value || v.color;
          return (
            color &&
            color.toLowerCase().includes(initialColor.toLowerCase())
          );
        });

        if (initialSize && colorMatched.length > 0) {
          const sizeAndColor = colorMatched.filter((v) => {
            const size =
              v.size ||
              v.selectedOptions?.find((o) => o?.name?.toLowerCase() === "size")
                ?.value;
            return String(size) === String(initialSize);
          });
          if (sizeAndColor.length > 0) {
            matched = sizeAndColor[0];
          }
        }

        if (!matched && colorMatched.length > 0) {
          const inStockColor = colorMatched.filter(
            (v) => v.availableForSale ?? v.inStock
          );
          matched = inStockColor.length > 0 ? inStockColor[0] : colorMatched[0];
        }
      }

      if (!matched) {
        matched = inStock.length > 0 ? inStock[0] : variants[0];
      }

      if (matched) {
        const color =
          matched.selectedOptions?.find(
            (o) => o?.name?.toLowerCase() === "color"
          )?.value || matched.color;
        const size =
          initialSize ||
          matched.size ||
          matched.selectedOptions?.find(
            (o) => o?.name?.toLowerCase() === "size"
          )?.value;
        setSelectedColor(color);
        setSelectedSize(size ? String(size) : null);
        setActiveVariant(matched);
      }
    }, [product, variants, initialColor]);

    /* ================= MATCH EXACT VARIANT ON SELECTION ================= */
    useEffect(() => {
      if (!selectedColor || !variants) return;

      const matched = variants.find((v) => {
        const color =
          v.selectedOptions?.find((o) => o?.name?.toLowerCase() === "color")
            ?.value || v.color;
        if (color !== selectedColor) return false;

        if (selectedSize) {
          const size =
            v.size ||
            v.selectedOptions?.find((o) => o?.name?.toLowerCase() === "size")
              ?.value;
          if (String(size) !== String(selectedSize)) return false;
        }

        return true;
      });

      if (matched) setActiveVariant(matched);
    }, [selectedColor, selectedSize, variants, product]);

    // Only report selections the user made in this sheet. Echoing back changes
    // that came in through initialColor/initialSize (or the sheet's own default
    // pick) makes the parent and the sheet copy each other's previous value on
    // every render, so the variant ping-pongs forever (PDP flicker + "Maximum
    // update depth exceeded").
    const userSelectionPendingRef = useRef(false);
    const selectColor = useCallback((value) => {
      userSelectionPendingRef.current = true;
      setSelectedColor(value);
    }, []);
    const selectSize = useCallback((value) => {
      userSelectionPendingRef.current = true;
      setSelectedSize(String(value));
    }, []);

    useEffect(() => {
      if (!userSelectionPendingRef.current) return;
      if (!activeVariant) return;
      userSelectionPendingRef.current = false;
      trackVariantSelected({
        productId: product?.shopifyId || product?.id || "",
        productName: product?.title || "",
        sku: activeVariant?.sku || "",
        variantId: activeVariant?.id || "",
        variantName: activeVariant?.title || [selectedColor, selectedSize].filter(Boolean).join(" / "),
        color: selectedColor || "",
        size: selectedSize ? String(selectedSize) : "",
        categoryName: product?.productType || product?.type || "",
        categoryId: product?.productType || product?.type || "",
        price: Number(activeVariant?.price || product?.price || 0),
        comparePrice: Number(
          activeVariant?.compareAtPrice ||
          activeVariant?.compare_price ||
          product?.compareAtPrice ||
          product?.compare_price ||
          0
        ),
        location: locationId || "quick_add",
      });
      if (onVariantChange) {
        onVariantChange({
          variant: activeVariant,
          color: selectedColor,
          size: selectedSize,
        });
      }
      // Report once per resolved variant; color/size are read from the same render.
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [activeVariant]);

    const fallbackVariant = product?.defaultVariant;
    const price =
      activeVariant?.price ||
      fallbackVariant?.price ||
      product?.price ||
      0;
    const compare =
      activeVariant?.compare_price ||
      fallbackVariant?.compare_price ||
      product?.compare_price ||
      0;
    const showCompare = compare > price;
    const discountPercent = showCompare
      ? Math.round(((compare - price) / compare) * 100)
      : 0;

    // Stock status of the current selection. Matches the cart rule: a line is only
    // ready-to-ship when the variant is in stock and quantity is 1; anything else is made to order.
    const variantInStock = Boolean(
      activeVariant &&
        (activeVariant.inStock === true ||
          activeVariant.inStock === "true" ||
          activeVariant.inventory?.quantity > 0 ||
          activeVariant.availableForSale === true)
    );
    const selectionInStock = variantInStock && (!showQuantity || selectedQty <= 1);
    const productLeadTime =
      product?.leadTime || product?.metafields?.lead_time || product?.productMetafields?.lead_time;
    const dispatchText = useMemo(() => {
      return getDispatchInfo({ inStock: selectionInStock, leadTime: productLeadTime }).shortText;
    }, [selectionInStock, productLeadTime]);

    const isRing =
      product?.type?.toLowerCase().includes("ring") ||
      product?.productType?.toLowerCase().includes("ring") ||
      product?.tags?.some((t) => String(t).toLowerCase().includes("ring"));

    // In-stock availability tracking for green dot indicator
    const availableColorsSet = useMemo(() => {
      const set = new Set();
      if (variants && variants.length > 0) {
        variants.forEach((v) => {
          const isStock =
            v.inStock === true ||
            v.inStock === "true" ||
            v.inventory?.quantity > 0 ||
            v.availableForSale === true;
          if (isStock) {
            const color =
              v.selectedOptions?.find((o) => o?.name?.toLowerCase() === "color")
                ?.value || v.color;
            if (color) set.add(color);
          }
        });
      } else if (product?.inStock || product?.availableForSale) {
        if (product.variantOptions?.colors) {
          product.variantOptions.colors.forEach((c) => set.add(c));
        }
      }
      return set;
    }, [variants, product]);

    const availableSizesSet = useMemo(() => {
      const set = new Set();
      if (variants && variants.length > 0) {
        variants.forEach((v) => {
          const isStock =
            v.inStock === true ||
            v.inStock === "true" ||
            v.inventory?.quantity > 0 ||
            v.availableForSale === true;
          if (!isStock) return;

          const color =
            v.selectedOptions?.find((o) => o?.name?.toLowerCase() === "color")
              ?.value || v.color;
          if (!selectedColor || color === selectedColor) {
            const size =
              v.size ||
              v.selectedOptions?.find((o) => o?.name?.toLowerCase() === "size")
                ?.value;
            if (size) set.add(String(size));
          }
        });
      } else if (product?.inStock || product?.availableForSale) {
        if (product.variantOptions?.sizes) {
          product.variantOptions.sizes.forEach((s) => set.add(String(s)));
        }
      }
      return set;
    }, [variants, product, selectedColor]);

    const renderColorCard = (value) => {
      const isSelected = selectedColor === value;
      const isInStock = availableColorsSet.has(value);

      const parts = (value || "").split(" ");
      let karat = parts[0] ? parts[0].toUpperCase() : "";
      let metalWord = parts.slice(1).join(" ").replace(/gold/i, "").trim();
      if ((value || "").toLowerCase().includes("platinum") || (value || "").toLowerCase().includes("plt")) {
        karat = "950";
        metalWord = "Platinum";
      }
      const metalDisplay = metalWord ? (metalWord.toLowerCase() === "platinum" ? "Platinum" : `${metalWord} Gold`) : "";

      return (
        <AnimatedPressable
          key={value}
          onPress={() => selectColor(value)}
          style={[
            styles.colorCard,
            { width: colorCardWidth },
            isSelected && styles.activeCard,
          ]}
          accessibilityRole="button"
          accessibilityState={{ selected: isSelected }}
          accessibilityLabel={`${karat} ${metalDisplay}${isInStock ? ", in stock" : ""}`}
        >
          {isInStock && <View style={styles.selectionDot} />}
          <ColorDotGradient
            colorKey={getColorKey(value)}
            style={styles.colorDot}
          />
          <View style={{ alignItems: "center", gap: 1 }}>
            <Text style={[styles.colorKaratLabel, isSelected && styles.activeColorLabel]}>
              {karat}
            </Text>
            <Text
              style={[styles.colorMetalLabel, isSelected && styles.activeColorMetalLabel]}
              numberOfLines={1}
            >
              {metalDisplay}
            </Text>
          </View>
        </AnimatedPressable>
      );
    };

    const renderSizeCard = (value) => {
      const isSelected = selectedSize === String(value);
      const isInStock = availableSizesSet.has(String(value));
      // "6.5 inch" doesn't fit a 5-column card on one line: stack the number over its unit.
      const sizeParts = String(value).match(/^\s*(\d+(?:\.\d+)?)\s*([^\d\s].*?)\s*$/);

      return (
        <AnimatedPressable
          key={value}
          onPress={() => selectSize(value)}
          style={[
            styles.sizeCard,
            { width: sizeCardWidth },
            isSelected && styles.activeCard,
          ]}
          accessibilityRole="button"
          accessibilityState={{ selected: isSelected }}
          accessibilityLabel={`Size ${value}${isInStock ? ", in stock" : ""}`}
        >
          {isInStock && <View style={styles.selectionDot} />}
          {sizeParts ? (
            <>
              <Text style={[styles.sizeText, isSelected && styles.activeSizeText]}>
                {sizeParts[1]}
              </Text>
              <Text
                style={[styles.sizeUnitText, isSelected && styles.activeSizeUnitText]}
                numberOfLines={1}
              >
                {sizeParts[2]}
              </Text>
            </>
          ) : (
            <Text style={[styles.sizeText, isSelected && styles.activeSizeText]}>
              {value}
            </Text>
          )}
        </AnimatedPressable>
      );
    };

    const renderBackdrop = useCallback(
      (props) => (
        <BottomSheetBackdrop
          {...props}
          opacity={0.45}
          appearsOnIndex={0}
          disappearsOnIndex={-1}
          pressBehavior="close"
          style={[props.style, DRAWER_BACKDROP_STYLE]}
        />
      ),
      []
    );

    const handleAddToCart = async () => {
      if (!activeVariant || !product) return;
      setIsAddingToCart(true);
      try {
        const userId = await AsyncStorage.getItem("userId");
        const sessionId = await getCartSessionId();

        let fallbackBreakup = null;
        if (activeVariant?.metafields?.price_breakup) {
          try {
            fallbackBreakup =
              typeof activeVariant.metafields.price_breakup === "string"
                ? JSON.parse(activeVariant.metafields.price_breakup)
                : activeVariant.metafields.price_breakup;
          } catch (e) {}
        }
        const breakup = fallbackBreakup;

        const payload = {
          userId,
          sessionId,
          product: {
            variantId: activeVariant.id,
            productId: product?.id,
            quantity: Math.max(1, Number(selectedQty || 1)),
            price: breakup?.final_price || activeVariant.price || 0,
            compareAtPrice:
              activeVariant?.compareAtPrice ||
              activeVariant?.compare_price ||
              product?.compareAtPrice ||
              product?.compare_price ||
              0,
            title: product?.title,
            variantTitle: activeVariant?.title || "",
            sku: activeVariant?.sku || "",
            inStock:
              activeVariant?.inStock === true ||
              activeVariant?.inStock === "true" ||
              activeVariant?.inventory?.quantity > 0 ||
              activeVariant?.availableForSale ||
              false,
            handle: product?.handle || productHandle || "",
            image:
              activeVariant?.image?.url ||
              activeVariant?.image ||
              product?.featuredImage?.url ||
              product?.images?.[0]?.url ||
              "",
            color: selectedColor || "",
            size: selectedSize || "",
            goldPricePerGram: breakup?.raw_breakup?.metal?.rate || "",
            goldWeight: breakup?.raw_breakup?.metal?.weight || "",
            goldPrice: breakup?.raw_breakup?.metal?.value || "",
            makingCharges: breakup?.raw_breakup?.making_charge?.value || "",
            diamondCharges: breakup?.raw_breakup?.diamond?.value || "",
            diamondTotalPcs: breakup?.raw_breakup?.diamond?.pieces || "",
            gst: breakup?.raw_breakup?.tax?.value || "",
            finalPrice: breakup?.final_price || "",
            karat:
              activeVariant?.metafields?.metal_purity ||
              activeVariant?.selectedOptions?.find(
                (o) =>
                  o.name.toLowerCase().includes("karat") ||
                  o.name.toLowerCase().includes("purity")
              )?.value ||
              "",
            availableSizes: Array.from(
              new Set(
                variants
                  ?.filter((v) => {
                    const colorOpt =
                      v.selectedOptions?.find(
                        (o) => o?.name?.toLowerCase() === "color"
                      )?.value || v.color;
                    return colorOpt === selectedColor;
                  })
                  .map((v) =>
                    String(
                      v.size ||
                        v.selectedOptions?.find(
                          (o) => o?.name?.toLowerCase() === "size"
                        )?.value
                    )
                  )
                  .filter((s) => s && s !== "undefined")
              )
            ).sort((a, b) => Number(a) - Number(b)),
            variantOptions:
              variants
                ?.filter((v) => {
                  const colorOpt =
                    v.selectedOptions?.find(
                      (o) => o?.name?.toLowerCase() === "color"
                    )?.value || v.color;
                  return colorOpt === selectedColor;
                })
                .map((v) => ({
                  variantId: v.id,
                  size: String(
                    v.size ||
                      v.selectedOptions?.find(
                        (o) => o?.name?.toLowerCase() === "size"
                      )?.value
                  ),
                  price: v.price || breakup?.final_price || 0,
                  variantTitle: v.title || "",
                  inStock:
                    v.inStock === true ||
                    v.inStock === "true" ||
                    v.inventory?.quantity > 0 ||
                    v.availableForSale ||
                    false,
                  sku: v.sku || "",
                })) || [],
          },
        };

        const normalizeVid = (id) => String(id || "").replace(/.*ProductVariant\//i, "").trim();
        const targetVid = normalizeVid(activeVariant.id);
        const alreadyHasInStockInCart = cartItems.some((line) => {
          const lineVid = normalizeVid(line?.merchandise?.id);
          const lineStock = line?.inStock ?? line?.merchandise?.inStock ?? line?.merchandise?.product?.inStock;
          const lineIsInStock = lineStock === true || lineStock === "true" || lineStock === 1 || lineStock === "1";
          return lineVid === targetVid && lineIsInStock;
        });

        const desiredQty = Math.max(1, Number(selectedQty || 1));
        const isVariantInStock = Boolean(payload.product.inStock);
        let cart;

        if (isVariantInStock && !alreadyHasInStockInCart) {
          cart = await addToCartApi({
            ...payload,
            product: {
              ...payload.product,
              inStock: true,
              ...getOrderDispatchFields({ inStock: true, leadTime: productLeadTime }),
              quantity: 1,
            },
          });
          if (desiredQty > 1) {
            cart = await addToCartApi({
              ...payload,
              product: {
                ...payload.product,
                inStock: false,
                ...getOrderDispatchFields({ inStock: false, leadTime: productLeadTime }),
                quantity: desiredQty - 1,
              },
            });
          }
        } else {
          cart = await addToCartApi({
            ...payload,
            product: {
              ...payload.product,
              inStock: false,
              ...getOrderDispatchFields({ inStock: false, leadTime: productLeadTime }),
              quantity: desiredQty,
            },
          });
        }
        dispatch(setCartData(cart));

        pushPromoClick({
          creative_name: "Quick Add Sheet ATC CTA",
          promo_id: String(activeVariant?.id || product?.id || ""),
          promo_name: product?.title || "Product",
          location_id: locationId || "homepage",
          product_id: String(product?.id || ""),
          variant_id: String(activeVariant?.id || ""),
          price: Number(payload.product.price || price || 0),
          offer_price: Number(
            payload.product.compareAtPrice || compare || price || 0
          ),
          source:
            Platform.OS === "ios"
              ? "iOS"
              : Platform.OS === "android"
              ? "Android"
              : "Web",
        });

        logAddToCart({
          shopifyId: product?.shopifyId,
          id: String(product?.shopifyId || product?.id || ""),
          variantId: String(activeVariant?.id || ""),
          sku: activeVariant?.sku || payload?.product?.sku || "",
          title: product?.title || "",
          price: Number(payload.product.price || price || 0),
          quantity: desiredQty,
          category: product?.productType || product?.type || "Jewelry",
          productType: product?.productType || product?.type || "",
          handle: product?.handle || "",
          image: activeVariant?.image || product?.featuredImage || product?.images?.[0] || "",
          comparePrice: Number(payload.product.compareAtPrice || activeVariant?.compare_price || activeVariant?.compareAtPrice || compare || 0),
          source:
            Platform.OS === "ios"
              ? "iOS"
              : Platform.OS === "android"
              ? "Android"
              : "Web",
        });

        ref.current?.close();

        Toast.show({
          type: "success",
          text1: "Added to Bag",
          text2: "Item has been added to your shopping bag",
          position: "bottom",
          bottomOffset: 100,
        });
      } catch (error) {
        console.log("ATC ERROR:", error);
      } finally {
        setIsAddingToCart(false);
      }
    };

    return (
      <BottomSheetModal
        ref={ref}
        index={0}
        snapPoints={snapPoints}
        enableDynamicSizing={false}
        enablePanDownToClose
        handleComponent={null}
        backdropComponent={renderBackdrop}
        containerStyle={DRAWER_CONTAINER_STYLE}
        onDismiss={onDismiss}
        keyboardBehavior={Platform.OS === "web" ? "none" : "interactive"}
        keyboardBlurBehavior="restore"
        backgroundStyle={styles.sheetBackground}
      >
        <View style={styles.sheetContainer}>
          {/* HEADER ROW MATCHING DELIVER/SEARCH DRAWERS */}
          <View style={styles.sheetHeader}>
            <Text style={styles.sheetTitle}>{title}</Text>
            <Pressable
              hitSlop={8}
              style={styles.sheetClose}
              onPress={() => ref.current?.close()}
              accessibilityLabel="Close Drawer"
            >
              <Ionicons name="close" size={20} color={INK} />
            </Pressable>
          </View>

          {isLoading || !product ? (
            <DrawerSkeleton
              colorCardWidth={colorCardWidth}
              sizeCardWidth={sizeCardWidth}
              hideColor={hideColor}
              footerPaddingBottom={Math.max(16, insets.bottom + 8)}
            />
          ) : (
            <>
              <BottomSheetScrollView
                showsVerticalScrollIndicator={false}
                contentContainerStyle={{ paddingBottom: 24 }}
                style={{ flex: 1 }}
              >
                {/* PRICE + AVAILABILITY */}
                <View style={styles.sheetPriceCard}>
                  <View style={styles.sheetPriceRow}>
                    <Text style={styles.sheetOfferPrice}>
                      ₹{price.toLocaleString("en-IN")}
                    </Text>
                    {showCompare && (
                      <Text style={styles.sheetCrossPrice}>
                        ₹{compare.toLocaleString("en-IN")}
                      </Text>
                    )}
                    {discountPercent > 0 && (
                      <View style={styles.discountBadge}>
                        <Text style={styles.discountBadgeText}>
                          {discountPercent}% OFF
                        </Text>
                      </View>
                    )}
                  </View>

                  {activeVariant && (
                    <View
                      style={[
                        styles.stockStatus,
                        selectionInStock ? styles.stockStatusInStock : styles.stockStatusMto,
                      ]}
                      accessibilityLiveRegion="polite"
                    >
                      <Ionicons
                        name={selectionInStock ? "checkmark-circle-outline" : "time-outline"}
                        size={16}
                        color={selectionInStock ? "#15803D" : "#B45309"}
                      />
                      <Text
                        style={[
                          styles.stockStatusText,
                          selectionInStock ? styles.stockStatusTextInStock : styles.stockStatusTextMto,
                        ]}
                        numberOfLines={1}
                        adjustsFontSizeToFit
                        minimumFontScale={0.85}
                      >
                        <Text style={styles.stockStatusLabel}>
                          {selectionInStock ? "In stock" : "Made to order"}
                        </Text>
                        {` · ${dispatchText}`}
                      </Text>
                    </View>
                  )}
                </View>

                {/* COLOR & KARAT SECTION */}
                {!hideColor && (
                  <View style={styles.sectionCard}>
                    <View style={styles.sectionHeaderWrap}>
                      <Text style={styles.sectionTitle} numberOfLines={1}>
                        Gold Color & Karat:{" "}
                        <Text style={styles.selectedLabelValue}>
                          {selectedColor}
                        </Text>
                      </Text>
                      {availableColorsSet.size > 0 && <InStockLegend />}
                    </View>

                    <View
                      style={styles.colorGrid}
                      onLayout={(e) => {
                        const w = Math.floor(e.nativeEvent.layout.width - 28);
                        if (w > 100 && Math.abs(w - measuredGridWidth) > 1) {
                          setMeasuredGridWidth(w);
                        }
                      }}
                    >
                      {(() => {
                        const colorVals =
                          product?.variantOptions?.colors?.length > 0
                            ? product.variantOptions.colors
                            : Array.from(
                                new Set(
                                  variants
                                    ?.map(
                                      (v) =>
                                        v.selectedOptions?.find(
                                          (o) =>
                                            o?.name?.toLowerCase() === "color"
                                        )?.value || v.color
                                    )
                                    .filter(Boolean)
                                )
                              );
                        if (colorVals.length === 0) return null;

                        const customOrder = [
                          "9kt yellow",
                          "9kt rose",
                          "9kt white",
                          "14kt yellow",
                          "14kt rose",
                          "14kt white",
                          "18kt yellow",
                          "18kt rose",
                          "18kt white",
                          "plt",
                          "platinum",
                          "pt950",
                        ];

                        const getOrderIndex = (colorStr) => {
                          const lower = colorStr.toLowerCase();
                          return customOrder.findIndex((c) => lower.includes(c));
                        };

                        const sortedColors = colorVals.sort((a, b) => {
                          const indexA = getOrderIndex(a);
                          const indexB = getOrderIndex(b);

                          if (indexA !== -1 && indexB !== -1)
                            return indexA - indexB;
                          if (indexA !== -1) return -1;
                          if (indexB !== -1) return 1;
                          return a.localeCompare(b);
                        });

                        return sortedColors.map(renderColorCard);
                      })()}
                    </View>
                  </View>
                )}

                {/* SIZE SECTION (5 COLUMNS EDGE TO EDGE) */}
                {(() => {
                  const sizeVals =
                    product?.variantOptions?.sizes?.length > 0
                      ? product.variantOptions.sizes
                      : Array.from(
                          new Set(
                            variants
                              ?.map(
                                (v) =>
                                  v.size ||
                                  v.selectedOptions?.find(
                                    (o) => o?.name?.toLowerCase() === "size"
                                  )?.value
                              )
                              .filter(Boolean)
                          )
                        );
                  if (sizeVals.length === 0) return null;
                  return (
                    <View style={styles.sectionCard}>
                      <View style={styles.sectionHeaderWrap}>
                        <Text style={styles.sectionTitle} numberOfLines={1}>
                          {isRing ? "Ring Size" : "Size"}:{" "}
                          <Text style={styles.selectedLabelValue}>
                            {selectedSize || "N/A"}
                          </Text>
                        </Text>
                        {availableSizesSet.size > 0 && <InStockLegend />}
                      </View>
                      <View style={styles.sizeGrid}>
                        {sizeVals
                          .sort(
                            (a, b) =>
                              (parseFloat(a) || 0) - (parseFloat(b) || 0)
                          )
                          .map(renderSizeCard)}
                      </View>
                    </View>
                  );
                })()}
              </BottomSheetScrollView>

              {/* FOOTER ACTION */}
              <View
                style={[
                  styles.sheetFooter,
                  { paddingBottom: Math.max(16, insets.bottom + 8) },
                ]}
              >
                {showQuantity && (
                  <View style={styles.qtyRowContainer}>
                    <View>
                      <Text style={styles.sectionTitle}>Quantity</Text>
                      {activeVariant &&
                        !(
                          activeVariant.inStock === true ||
                          activeVariant.inStock === "true" ||
                          activeVariant.inventory?.quantity > 0 ||
                          activeVariant.availableForSale === true
                        ) && (
                          <Text style={styles.qtySubNote}>Made to Order</Text>
                        )}
                    </View>
                    <View style={styles.qtyStepper}>
                      <Pressable
                        style={({ pressed }) => [
                          styles.qtyStepBtn,
                          selectedQty <= 1 && styles.qtyStepBtnDisabled,
                          pressed && selectedQty > 1 && { opacity: 0.7 },
                        ]}
                        onPress={() => setSelectedQty((q) => Math.max(1, q - 1))}
                        disabled={selectedQty <= 1}
                        accessibilityLabel="Decrease quantity"
                      >
                        <Ionicons
                          name="remove"
                          size={16}
                          color={selectedQty <= 1 ? "#B8ADA9" : INK}
                        />
                      </Pressable>
                      <Text style={styles.qtyStepValue}>{selectedQty}</Text>
                      <Pressable
                        style={({ pressed }) => [
                          styles.qtyStepBtn,
                          pressed && { opacity: 0.7 },
                        ]}
                        onPress={() => setSelectedQty((q) => Math.min(10, q + 1))}
                        accessibilityLabel="Increase quantity"
                      >
                        <Ionicons name="add" size={16} color={INK} />
                      </Pressable>
                    </View>
                  </View>
                )}
                <Pressable
                  style={({ pressed }) => [
                    styles.confirmButton,
                    pressed && { opacity: 0.94, transform: [{ scale: 0.99 }] },
                  ]}
                  onPress={() => {
                    if (onConfirm) {
                      onConfirm({
                        variant: activeVariant,
                        color: selectedColor,
                        size: selectedSize,
                        quantity: selectedQty,
                      });
                    } else {
                      handleAddToCart();
                    }
                  }}
                  disabled={!onConfirm && isAddingToCart}
                >
                  {isAddingToCart ? (
                    <ActivityIndicator color="#FFFFFF" />
                  ) : (
                    <>
                      {!onConfirm && (
                        <ShoppingBagIcon
                          width={18}
                          height={18}
                          color="#FFFFFF"
                          strokeWidth={1.8}
                        />
                      )}
                      <Text style={styles.confirmText}>{confirmButtonText || (onConfirm ? "Confirm" : "Add to Bag")}</Text>
                    </>
                  )}
                </Pressable>
              </View>
            </>
          )}
        </View>
      </BottomSheetModal>
    );
  }
);

export default QuickAddSheet;

const styles = StyleSheet.create({
  sheetBackground: {
    backgroundColor: "#F8F8F8",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    ...Platform.select({
      web: {
        maxWidth: 480,
        marginHorizontal: "auto",
        borderTopLeftRadius: 24,
        borderTopRightRadius: 24,
      },
    }),
  },
  sheetContainer: {
    flex: 1,
    backgroundColor: "#F8F8F8",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    overflow: "hidden",
  },
  sheetHeader: {
    ...DRAWER_HEADER_STYLE,
    backgroundColor: "#FFFFFF",
    borderBottomWidth: 1,
    borderBottomColor: "#EFE5DE",
    marginBottom: 10,
  },
  sheetTitle: DRAWER_TITLE_STYLE,
  sheetClose: DRAWER_CLOSE_STYLE,
  sheetPriceCard: {
    marginHorizontal: 16,
    marginBottom: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    backgroundColor: "#FFFFFF",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#EFEAE7",
    gap: 10,
  },
  sheetPriceRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  stockStatus: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    paddingVertical: 8,
    paddingHorizontal: 11,
    borderRadius: 9,
  },
  stockStatusInStock: {
    backgroundColor: "#E8F6EE",
  },
  stockStatusMto: {
    backgroundColor: "#FFF8EB",
  },
  stockStatusStack: {
    flex: 1,
    gap: 2,
  },
  stockStatusText: {
    flex: 1,
    fontFamily: "Figtree",
    fontSize: fs(11.5),
    lineHeight: fs(15.5),
    fontWeight: "400",
    includeFontPadding: false,
  },
  stockStatusTextInStock: {
    color: "#15803D",
  },
  stockStatusTextMto: {
    color: "#8A5A12",
  },
  stockStatusLabel: {
    fontWeight: "600",
  },
  sectionCard: {
    marginHorizontal: 16,
    marginBottom: 10,
    paddingVertical: 14,
    backgroundColor: "#FFFFFF",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#EFEAE7",
  },
  sheetOfferPrice: {
    fontFamily: "Figtree",
    fontSize: fs(18),
    lineHeight: fs(23),
    fontWeight: "700",
    color: INK,
    includeFontPadding: false,
  },
  sheetCrossPrice: {
    fontFamily: "Figtree",
    fontSize: fs(12.5),
    lineHeight: fs(16),
    fontWeight: "400",
    textDecorationLine: "line-through",
    color: "#8A7E78",
    includeFontPadding: false,
  },
  discountBadge: {
    backgroundColor: "#E8F6EE",
    paddingHorizontal: 7,
    paddingVertical: 2.5,
    borderRadius: 6,
    alignItems: "center",
    justifyContent: "center",
  },
  discountBadgeText: {
    fontFamily: "Figtree",
    fontSize: fs(10.5),
    lineHeight: fs(13.5),
    fontWeight: "700",
    color: "#15803D",
    includeFontPadding: false,
  },
  sectionHeaderWrap: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    paddingHorizontal: 14,
    marginBottom: 10,
  },
  sectionTitle: {
    flexShrink: 1,
    fontFamily: "Figtree",
    fontSize: fs(12.5),
    lineHeight: fs(17),
    fontWeight: "500",
    color: INK_MUTED,
    includeFontPadding: false,
  },
  selectedLabelValue: {
    fontWeight: "600",
    color: INK,
  },
  legend: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    flexShrink: 0,
  },
  legendDot: {
    width: 6.5,
    height: 6.5,
    borderRadius: 3.5,
    backgroundColor: "#22C55E",
  },
  legendText: {
    fontFamily: "Figtree",
    fontSize: fs(11),
    lineHeight: fs(14),
    fontWeight: "500",
    color: INK_MUTED,
    includeFontPadding: false,
  },
  colorGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    paddingHorizontal: 14,
  },
  colorCard: {
    paddingVertical: 11,
    paddingHorizontal: 6,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E8E2DF",
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    position: "relative",
  },
  activeCard: {
    backgroundColor: "#FAF5F2",
    borderColor: "#594340",
    borderWidth: 1.5,
  },
  selectionDot: {
    position: "absolute",
    top: 6,
    right: 6,
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: "#22C55E",
    zIndex: 10,
  },
  colorDot: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "rgba(39, 15, 5, 0.1)",
  },
  colorKaratLabel: {
    fontFamily: "Figtree",
    fontSize: fs(12.5),
    lineHeight: fs(16),
    color: INK,
    fontWeight: "600",
    textAlign: "center",
    includeFontPadding: false,
  },
  colorMetalLabel: {
    fontFamily: "Figtree",
    fontSize: fs(10.5),
    lineHeight: fs(13.5),
    color: INK_MUTED,
    fontWeight: "400",
    textAlign: "center",
    includeFontPadding: false,
  },
  activeColorLabel: {
    color: "#594340",
  },
  activeColorMetalLabel: {
    color: "#594340",
    fontWeight: "500",
  },
  sectionDividerBand: {
    height: 1,
    backgroundColor: "#EFE8E4",
    marginVertical: 16,
    marginHorizontal: 16,
  },
  sizeGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    paddingHorizontal: 14,
  },
  sizeCard: {
    height: 46,
    borderRadius: 10,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E8E2DF",
    justifyContent: "center",
    alignItems: "center",
    gap: 1,
    position: "relative",
  },
  sizeText: {
    fontFamily: "Figtree",
    fontSize: fs(13),
    lineHeight: fs(17),
    fontWeight: "600",
    color: INK,
    textAlign: "center",
    includeFontPadding: false,
  },
  activeSizeText: {
    fontWeight: "700",
    color: "#594340",
  },
  sizeUnitText: {
    fontFamily: "Figtree",
    fontSize: fs(9.5),
    lineHeight: fs(11.5),
    fontWeight: "400",
    color: INK_MUTED,
    textAlign: "center",
    includeFontPadding: false,
  },
  activeSizeUnitText: {
    color: "#594340",
  },
  qtyRowContainer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingBottom: 12,
  },
  qtySubNote: {
    fontFamily: "Figtree",
    fontSize: fs(10.5),
    color: "#8A5A12",
    fontWeight: "500",
    marginTop: 2,
    includeFontPadding: false,
  },
  qtyStepper: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#E8E2DF",
    backgroundColor: "#FFFFFF",
    overflow: "hidden",
  },
  qtyStepBtn: {
    width: 36,
    height: 34,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FAF7F5",
  },
  qtyStepBtnDisabled: {
    opacity: 0.45,
  },
  qtyStepValue: {
    minWidth: 36,
    textAlign: "center",
    fontFamily: "Figtree",
    fontSize: fs(13),
    fontWeight: "600",
    color: INK,
    includeFontPadding: false,
  },
  sheetFooter: {
    paddingHorizontal: 16,
    paddingTop: 12,
    backgroundColor: "#FFFFFF",
    borderTopWidth: 1,
    borderTopColor: "#EEEEEE",
  },
  confirmButton: {
    backgroundColor: "#594340",
    minHeight: 46,
    borderRadius: 12,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 8,
  },
  confirmText: {
    fontFamily: "Figtree",
    color: "#FFFFFF",
    fontSize: fs(13),
    fontWeight: "600",
    textTransform: "uppercase",
    letterSpacing: 0.6,
    includeFontPadding: false,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    minHeight: 260,
  },
});
