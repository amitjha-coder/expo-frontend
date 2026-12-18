import React, { forwardRef, useImperativeHandle, useRef, useMemo, useState } from "react";
import { View, Text, StyleSheet, TouchableOpacity, ActivityIndicator } from "react-native";
import { BottomSheetModal, BottomSheetBackdrop, BottomSheetScrollView } from "@gorhom/bottom-sheet";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Shimmer from "./Shimmer";
import { Ionicons } from "@expo/vector-icons";
import { fetchProductVariants } from "@/lib/api";
import {
  DRAWER_CONTAINER_STYLE,
  DRAWER_BACKDROP_STYLE,
  DRAWER_BACKGROUND_STYLE,
  DRAWER_WRAPPER_STYLE,
  DRAWER_HEADER_STYLE,
  DRAWER_TITLE_STYLE,
  DRAWER_CLOSE_STYLE,
} from "@/constants/drawerStyles";

const SizeSelectionSheet = forwardRef(({ onSelect }, ref) => {
  const insets = useSafeAreaInsets();
  const sheetRef = useRef(null);
  const snapPoints = useMemo(() => ["50%"], []);
  
  const [loading, setLoading] = useState(false);
  const [productData, setProductData] = useState(null);
  const [currentColor, setCurrentColor] = useState("");
  const [currentSize, setCurrentSize] = useState("");
  
  useImperativeHandle(ref, () => ({
    async present(productHandle, selectedColor, selectedSize, passedAvailableSizes = null, passedVariantOptions = null) {
      setCurrentColor(selectedColor);
      setCurrentSize(selectedSize);
      // Present on the next frame so the selected line/state is committed first.
      requestAnimationFrame(() => sheetRef.current?.present());

      if (passedVariantOptions && passedVariantOptions.length > 0) {
        setProductData({
          variants: null,
          __passedSizes: passedAvailableSizes || [],
          __passedVariantOptions: passedVariantOptions
        });
        setLoading(false);
        return;
      }
      
      if (passedAvailableSizes && passedAvailableSizes.length > 0) {
        setProductData({ variants: null, __passedSizes: passedAvailableSizes });
        setLoading(false);
        return;
      }

      if (!productData || productData.handle !== productHandle || productData.__passedSizes) {
        setLoading(true);
        try {
          const res = await fetchProductVariants(productHandle);
          setProductData({
            handle: productHandle,
            variants: res?.variants || []
          });
        } catch (e) {
          console.log(e);
        }
        setLoading(false);
      }
    },
    dismiss() {
      sheetRef.current?.dismiss();
    }
  }));

  const renderBackdrop = (props) => (
    <BottomSheetBackdrop {...props} appearsOnIndex={0} disappearsOnIndex={-1} pressBehavior="close" style={[props.style, DRAWER_BACKDROP_STYLE]} />
  );

  const getOptionValue = (options, matcher) => {
    return options?.find((option) => matcher(String(option?.name || "").toLowerCase()))?.value;
  };

  const getVariantColor = (variant) => {
    return variant?.color || variant?.metal || getOptionValue(variant?.selectedOptions, (name) => name.includes("color") || name.includes("metal"));
  };

  const getVariantSize = (variant) => {
    return variant?.size || variant?.ringSize || variant?.ring_size || getOptionValue(variant?.selectedOptions, (name) => name.includes("size"));
  };

  const availableSizes = useMemo(() => {
    if (productData?.__passedVariantOptions) {
      const filteredOptions = productData.__passedVariantOptions.filter((option) => {
        const optionColor = getVariantColor(option);

        return !currentColor || !optionColor || String(optionColor) === String(currentColor);
      });

      return Array.from(new Set(
        filteredOptions
          .map(getVariantSize)
          .filter((size) => size !== undefined && size !== null && String(size).trim() !== "")
          .map((size) => String(size))
      )).sort((a, b) => Number(a) - Number(b));
    }

    if (productData?.__passedSizes) {
      return productData.__passedSizes.map((size) => String(size));
    }
    if (!productData?.variants) return [];
    
    // Filter variants by selected color
    let variantsForColor = productData.variants.filter(v => {
      const colorOpt = getVariantColor(v);
      return colorOpt === currentColor;
    });

    if (variantsForColor.length === 0) {
      variantsForColor = productData.variants;
    }

    // Extract unique sizes
    const sizes = [];
    variantsForColor.forEach(v => {
      const sizeOpt = getVariantSize(v);
      if (sizeOpt && !sizes.includes(sizeOpt)) {
        sizes.push(sizeOpt);
      }
    });
    
    return sizes.sort((a, b) => Number(a) - Number(b));
  }, [productData, currentColor]);

  const inStockSizesSet = useMemo(() => {
    const set = new Set();
    if (productData?.__passedVariantOptions) {
      productData.__passedVariantOptions.forEach(v => {
        const stockValue = v.inStock ?? v.availableForSale;
        const isVInStock = stockValue === true || stockValue === "true" || stockValue === 1 || stockValue === "1";
        if (isVInStock) {
          const color = getVariantColor(v);
          if (!currentColor || !color || String(color) === String(currentColor)) {
            const size = getVariantSize(v);
            if (size) set.add(String(size));
          }
        }
      });
    } else if (productData?.variants) {
      productData.variants.forEach(v => {
        const stockValue = v.inStock ?? v.availableForSale;
        const isVInStock = stockValue === true || stockValue === "true" || stockValue === 1 || stockValue === "1";
        if (isVInStock || v.inventory?.quantity > 0) {
          const color = getVariantColor(v);
          if (!currentColor || !color || String(color) === String(currentColor)) {
            const size = getVariantSize(v);
            if (size) set.add(String(size));
          }
        }
      });
    }
    return set;
  }, [productData, currentColor]);

  const handleSelect = (size) => {
    if (productData?.__passedVariantOptions) {
      const selectedOption = productData.__passedVariantOptions.find((option) => {
        const optionSize = getVariantSize(option);
        const optionColor = getVariantColor(option);

        const colorMatches = !currentColor || !optionColor || String(optionColor) === String(currentColor);
        return colorMatches && String(optionSize) === String(size);
      });

      if (onSelect) {
        onSelect(size, selectedOption ? {
          id: selectedOption.variantId || selectedOption.id,
          price: selectedOption.price,
          inStock: selectedOption.inStock,
          sku: selectedOption.sku,
          title: selectedOption.variantTitle || selectedOption.title,
          goldWeight: selectedOption.goldWeight,
          diamondTotalPcs: selectedOption.diamondTotalPcs,
          diamondCarat: selectedOption.diamondCarat
        } : null);
      }
      sheetRef.current?.dismiss();
      return;
    }

    if (productData?.__passedSizes) {
      if (onSelect) onSelect(size, null);
      sheetRef.current?.dismiss();
      return;
    }

    // Find the variant ID for this color+size
    const newVariant = productData?.variants?.find(v => {
      const colorOpt = getVariantColor(v);
      const sizeOpt = getVariantSize(v);
      const colorMatches = !currentColor || !colorOpt || String(colorOpt) === String(currentColor);
      return colorMatches && String(sizeOpt) === String(size);
    });
    
    if (newVariant && onSelect) {
      onSelect(size, newVariant);
    }
    sheetRef.current?.dismiss();
  };

  return (
    <BottomSheetModal
      ref={sheetRef}
      index={0}
      snapPoints={snapPoints}
      enableDynamicSizing={false}
      handleComponent={null}
      backdropComponent={renderBackdrop}
      containerStyle={DRAWER_CONTAINER_STYLE}
      backgroundStyle={styles.sheetBackground}
    >
      <View style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.title}>Select Ring Size</Text>
          <TouchableOpacity
            style={styles.closeBtn}
            hitSlop={8}
            accessibilityLabel="Close Drawer"
            onPress={() => sheetRef.current?.dismiss()}
          >
            <Ionicons name="close" size={20} color="#270F05" />
          </TouchableOpacity>
        </View>

        {loading ? (
          <View style={styles.sizeGrid}>
            {/* Same tiles as the size grid while sizes load */}
            {Array.from({ length: 10 }).map((_, i) => (
              <View key={i} style={styles.sizeBox}>
                <Shimmer width={22} height={14} radius={6} delay={i * 60} />
              </View>
            ))}
          </View>
        ) : (
          <BottomSheetScrollView contentContainerStyle={[styles.sizeGrid, { paddingBottom: Math.max(32, insets.bottom + 16) }]}>
            {availableSizes.length > 0 ? (
              availableSizes.map((size) => {
                const isSizeInStock = inStockSizesSet.has(String(size));
                return (
                  <TouchableOpacity 
                    key={size} 
                    style={[styles.sizeBox, currentSize === size && styles.activeSizeBox]}
                    onPress={() => handleSelect(size)}
                  >
                    {isSizeInStock && <View style={styles.selectionDot} />}
                    <Text style={[styles.sizeText, currentSize === size && styles.activeSizeText]}>{size}</Text>
                  </TouchableOpacity>
                );
              })
            ) : (
              <Text style={styles.noSizes}>No sizes available for this metal.</Text>
            )}
          </BottomSheetScrollView>
        )}
      </View>
    </BottomSheetModal>
  );
});

SizeSelectionSheet.displayName = "SizeSelectionSheet";

export default SizeSelectionSheet;

const styles = StyleSheet.create({
  sheetBackground: { ...DRAWER_BACKGROUND_STYLE, backgroundColor: "#F8F8F8" },
  container: { ...DRAWER_WRAPPER_STYLE, backgroundColor: "#F8F8F8" },
  header: { ...DRAWER_HEADER_STYLE, backgroundColor: "#FFFFFF", marginBottom: 12 },
  title: DRAWER_TITLE_STYLE,
  closeBtn: DRAWER_CLOSE_STYLE,
  loader: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  sizeGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    columnGap: 10,
    rowGap: 10,
    paddingHorizontal: 16,
    paddingTop: 6,
    paddingBottom: 32,
  },
  sizeBox: {
    width: 60,
    paddingHorizontal: 4,
    height: 46,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E8E2DF',
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
  },
  activeSizeBox: {
    borderWidth: 1.5,
    borderColor: '#594340',
    backgroundColor: '#FAF5F2',
  },
  selectionDot: {
    position: 'absolute',
    top: 5,
    right: 5,
    width: 6.5,
    height: 6.5,
    borderRadius: 3.5,
    backgroundColor: '#22C55E'
  },
  sizeText: {
    fontFamily: 'Figtree',
    fontSize: 14,
    lineHeight: 18,
    fontWeight: '600',
    color: '#270F05',
    textAlign: 'center',
    includeFontPadding: false,
  },
  activeSizeText: {
    color: '#594340',
    fontWeight: '700',
  },
  noSizes: {
    fontFamily: 'Figtree',
    fontSize: 13.5,
    color: '#7A6E68',
    textAlign: 'center',
    marginTop: 20,
    width: '100%',
  }
});
