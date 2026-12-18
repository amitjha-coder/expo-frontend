import React, { useMemo } from "react";
import { Platform, View, Text, StyleSheet, Pressable, Dimensions } from "react-native";
import { Image } from "expo-image";
import { Feather, Ionicons } from "@expo/vector-icons";
import { BottomSheetModal, BottomSheetScrollView, BottomSheetBackdrop } from "@gorhom/bottom-sheet";
import Carousel, { Pagination } from "react-native-reanimated-carousel";
import Animated, { useSharedValue, useAnimatedStyle, interpolate } from "react-native-reanimated";
import { router } from "expo-router";
import { API_BASE_URL } from "@/lib/api";
import { pushPromoClick } from "@/lib/analytics";
import {
  DRAWER_CONTAINER_STYLE,
  DRAWER_BACKDROP_STYLE,
  DRAWER_BACKGROUND_STYLE,
  DRAWER_WRAPPER_STYLE,
  DRAWER_HEADER_STYLE,
  DRAWER_TITLE_STYLE,
  DRAWER_CLOSE_STYLE,
} from "@/constants/drawerStyles";

const { width } = Dimensions.get("window");

const CustomItem = ({ item, index, animationValue }) => {
  const maskStyle = useAnimatedStyle(() => {
    let opacity = 0;
    if (animationValue && animationValue.value !== undefined) {
      opacity = interpolate(
        animationValue.value,
        [-1, 0, 1],
        [0.8, 0, 0.8]
      );
    }
    return { opacity };
  });

  return (
    <View style={{ flex: 1, borderRadius: 16, overflow: "hidden", justifyContent: "center", alignItems: "center" }}>
      <View style={{ width: "100%", height: "100%", position: "absolute" }}>
        <Image source={{ uri: item }} style={{ width: "100%", height: "100%" }} contentFit="cover" />
      </View>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(255,255,255,0.75)' }, maskStyle]} pointerEvents="none" />
    </View>
  );
};

export default function ReviewBottomSheet({ bottomSheetModalRef, selectedReview, handleCloseModal }) {
  const progress = useSharedValue(0);
  const snapPoints = useMemo(() => ["90%"], []);

  const getReviewImages = (item) => {
    if (!item) return [];
    let urls = [];
    if (Array.isArray(item.images) && item.images.length > 0) {
      urls = item.images;
    } else if (Array.isArray(item.uploads) && item.uploads.length > 0) {
      urls = item.uploads.map((u) => typeof u === "string" ? u : (u.link || u.url)).filter(Boolean);
    } else if (item.personImage) {
      urls = [item.personImage];
    }
    
    return urls.map(u => {
      let finalUrl = u;
      
      if (typeof finalUrl !== "string") {
        if (finalUrl && (finalUrl.url || finalUrl.src || finalUrl.link)) {
          finalUrl = finalUrl.url || finalUrl.src || finalUrl.link;
        } else {
          finalUrl = String(finalUrl);
        }
      }
      
      if (typeof finalUrl === "string") {
        if (finalUrl.startsWith("//")) finalUrl = `https:${finalUrl}`;
        else if (finalUrl.startsWith("/")) finalUrl = `${API_BASE_URL}${finalUrl}`;
        
        // Replace any local development URLs from the database with the current API base URL
        if (finalUrl.match(/^https?:\/\/(localhost|127\.0\.0\.1|192\.168\.\d+\.\d+):\d+/)) {
           try {
             const parsed = new URL(finalUrl);
             finalUrl = `${API_BASE_URL}${parsed.pathname}`;
           } catch(e) {}
        }
        return finalUrl.replace(/ /g, "%20");
      }
      return null;
    }).filter(Boolean);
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

  return (
    <BottomSheetModal
      ref={bottomSheetModalRef}
      index={0}
      snapPoints={snapPoints}
      backdropComponent={renderBackdrop}
      containerStyle={DRAWER_CONTAINER_STYLE}
      backgroundStyle={styles.modalBackground}
      enableDynamicSizing={false}
      enablePanDownToClose
      handleComponent={null}
    >
      <View style={DRAWER_WRAPPER_STYLE}>
        <View style={styles.modalHeader}>
          <Text style={styles.modalHeaderTitle}>Customer Review</Text>
          <Pressable
            hitSlop={8}
            accessibilityLabel="Close Drawer"
            onPress={handleCloseModal}
            style={styles.closeBtn}
          >
            <Ionicons name="close" size={20} color="#270F05" />
          </Pressable>
        </View>
        
        <BottomSheetScrollView contentContainerStyle={styles.modalContent}>
        {selectedReview && (
          <>
            {(() => {
              const images = getReviewImages(selectedReview);
              if (images.length === 0) return null;
              if (images.length === 1) {
                return (
                  <Image
                    source={{ uri: images[0] }}
                    style={styles.modalImage}
                    contentFit="cover"
                  />
                );
              }
              return (
                <View style={{ marginBottom: 20 }}>
                  <Carousel
                    width={width - 40}
                    height={width - 40}
                    data={images}
                    mode="parallax"
                    modeConfig={{
                      parallaxScrollingScale: 0.9,
                      parallaxScrollingOffset: 50,
                    }}
                    onProgressChange={(_, p) => { progress.value = p; }}
                    renderItem={({ item, index, animationValue }) => (
                      <CustomItem item={item} index={index} animationValue={animationValue} />
                    )}
                  />
                  <Pagination.Basic
                    progress={progress}
                    data={images}
                    containerStyle={{ position: "absolute", bottom: 10, alignSelf: "center", gap: 8 }}
                    dotStyle={{ backgroundColor: "rgba(255,255,255,0.5)", width: 8, height: 8, borderRadius: 4 }}
                    activeDotStyle={{ backgroundColor: "#fff" }}
                  />
                </View>
              );
            })()}
            <Text style={styles.modalName}>{selectedReview.personName || selectedReview.name}</Text>
            <Text style={styles.modalReviewText}>“{selectedReview.reviewText || selectedReview.review || selectedReview.description}”</Text>
            
            <Pressable 
              style={styles.modalProductCard}
              onPress={() => {
                handleCloseModal();
                if (selectedReview.productHandle) {
                  router.push(`/products/${selectedReview.productHandle}`);
                }
              }}
            >
              <Text style={styles.modalProductTitle}>
                {(selectedReview.productTitle || selectedReview.referenceProductName || "View Product").toUpperCase()}
              </Text>
              <Feather name="arrow-right" size={20} color="#000" />
            </Pressable>
          </>
        )}
        </BottomSheetScrollView>
      </View>
    </BottomSheetModal>
  );
}

const styles = StyleSheet.create({
  modalBackground: DRAWER_BACKGROUND_STYLE,
  modalHeader: DRAWER_HEADER_STYLE,
  modalHeaderTitle: DRAWER_TITLE_STYLE,
  closeBtn: DRAWER_CLOSE_STYLE,
  modalContent: {
    padding: 20,
    paddingBottom: 40,
  },
  modalImage: {
    width: "100%",
    height: width - 40,
    borderRadius: 16,
    marginBottom: 20,
  },
  modalName: {
    fontSize: 20,
    fontWeight: "800",
    color: "#000",
    marginBottom: 12,
  },
  modalReviewText: {
    fontSize: 16,
    lineHeight: 24,
    color: "#444",
    fontStyle: "italic",
    marginBottom: 24,
  },
  modalProductCard: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#f9f9f9",
    padding: 16,
    borderRadius: 12,
  },
  modalProductTitle: {
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 1,
    color: "#000",
    flex: 1,
    marginRight: 12,
  }
});
