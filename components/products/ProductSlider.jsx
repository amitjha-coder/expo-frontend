import { Platform, FlatList, Text, View, Dimensions, Animated } from "react-native";
import { useRef } from "react";
import ProductCard from "../ProductCard";
import { router } from "expo-router";
import { COLORS, SIZES } from "@/constants/colors";
import { TYPOGRAPHY } from "@/constants/typography";
import { createPdpStyleSheet } from "@/utils/pdpStyles";

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const GRID_CARD_WIDTH = (SCREEN_WIDTH - 32 - 16) / 2; // 16px padding on each side, 16px gap in middle
const SLIDER_CARD_WIDTH = (SCREEN_WIDTH - 48) / 2; // For slider, spacing logic

const ProductSlider = ({ title, subtitle, products = [], maxItems, asGrid = false, hideTracker = false, centerHeader = false, onQuickAdd, onShowSimilar }) => {
  const lastNavTime = useRef(0);
  const scrollX = useRef(new Animated.Value(0)).current;

  if (!products || products.length === 0) return null;

  const displayProducts = maxItems ? products.slice(0, maxItems) : products;

  const handleProductPress = (handle, color) => {
    const now = Date.now();
    if (now - lastNavTime.current < 800) return;
    lastNavTime.current = now;

    router.push({
      pathname: `/products/${handle}`,
      params: { color }
    });
  };

  // Calculate dynamic width for the indicator based on visible items
  const itemsVisible = 2; // Approximate number of items visible
  const indicatorWidth = displayProducts.length > itemsVisible 
    ? (itemsVisible / displayProducts.length) * 100 
    : 100;

  return (
    <View style={styles.container}>
      <View style={[styles.header, centerHeader && { alignItems: 'center' }]}>
        <Text style={[styles.title, centerHeader && { textAlign: 'center' }]}>{title}</Text>
        {!!subtitle && <Text style={[styles.subtitle, centerHeader && { textAlign: 'center' }]}>{subtitle}</Text>}
      </View>

      {asGrid ? (
        <View style={styles.gridContainer}>
          {displayProducts.map((item, index) => (
            <View key={item.id || item.handle || index} style={styles.gridItem}>
              <ProductCard
                item={item}
                onPress={handleProductPress}
                onQuickAdd={onQuickAdd}
                onShowSimilar={onShowSimilar}
              />
            </View>
          ))}
        </View>
      ) : (
        <>
          <Animated.FlatList
            data={displayProducts}
            horizontal
            showsHorizontalScrollIndicator={false}
            keyExtractor={(item, index) => item.id || item.handle || index.toString()}
            contentContainerStyle={styles.listContent}
            onScroll={Animated.event(
              [{ nativeEvent: { contentOffset: { x: scrollX } } }],
              { useNativeDriver: false } // Width animation requires false
            )}
            scrollEventThrottle={16}
            snapToInterval={SLIDER_CARD_WIDTH + 8} // CARD_WIDTH + marginHorizontal*2
            decelerationRate="fast"
            renderItem={({ item }) => (
              <View style={styles.sliderCardContainer}>
                <ProductCard
                  item={item}
                  onPress={handleProductPress}
                  onQuickAdd={onQuickAdd}
                  onShowSimilar={onShowSimilar}
                />
              </View>
            )}
          />

          {/* Progress Bar Container matching Web App */}
          {!hideTracker && displayProducts.length > itemsVisible && (
            <View style={styles.progressWrapper}>
              <View style={styles.progressBarBg}>
                <Animated.View
                  style={[
                    styles.progressBarFill,
                    {
                      width: `${indicatorWidth}%`,
                      transform: [{
                        translateX: scrollX.interpolate({
                          inputRange: [0, (SLIDER_CARD_WIDTH + 8) * (displayProducts.length - itemsVisible)],
                          outputRange: [0, (SCREEN_WIDTH - 32) * (1 - (indicatorWidth / 100))],
                          extrapolate: 'clamp',
                        })
                      }]
                    }
                  ]}
                />
              </View>
            </View>
          )}
        </>
      )}
    </View>
  );
};

export default ProductSlider;

const styles = createPdpStyleSheet({
  container: {
    paddingVertical: 24,
    backgroundColor: COLORS.white,
  },
  header: {
    paddingHorizontal: 16,
    marginBottom: 18,
  },
  title: {
    ...TYPOGRAPHY.h2,
    textAlign: "center",
  },
  subtitle: {
    fontFamily: "Figtree",
    fontSize: Platform.OS === 'ios' ? 16 : SIZES.sectionSubtitle,
    color: COLORS.gray600,
    marginTop: 4,
    lineHeight: 20,
    textAlign: "center",
  },
  gridContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 16,
    justifyContent: 'space-between',
    rowGap: 16,
  },
  gridItem: {
    width: GRID_CARD_WIDTH,
  },
  listContent: {
    paddingHorizontal: 12,
  },
  sliderCardContainer: {
    width: SLIDER_CARD_WIDTH,
    marginHorizontal: 4,
  },
  progressWrapper: {
    paddingHorizontal: 16,
    marginTop: 24,
    flexDirection: 'row',
  },
  progressBarBg: {
    flex: 1,
    height: 3,
    backgroundColor: "#EFEBE7",
    borderRadius: 2,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: "#594340",
    borderRadius: 2,
  }
}, { skipFontKeys: ["subtitle"] });
