import React from 'react';
import { Platform, View, Text, StyleSheet, FlatList, Pressable } from "react-native";
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useAppMenu } from '@/hooks/useAppMenu';
import Shimmer from './Shimmer';
import { pushPromoClick } from '@/lib/analytics';

export default function ShopByShape() {
  const { menuData, loading } = useAppMenu();

  // Try to find shopbyshape in engagementbridalMenu
  const shapesSection = menuData?.engagementbridalMenu?.sections?.find(s => s.id === 'shopbyshape');
  const items = shapesSection?.items || [];

  if (loading) {
    return (
      <View style={styles.container}>
        <FlatList
          horizontal
          showsHorizontalScrollIndicator={false}
          data={[1, 2, 3, 4]}
          keyExtractor={(i) => i.toString()}
          contentContainerStyle={styles.listContainer}
          removeClippedSubviews={true}
          initialNumToRender={4}
          maxToRenderPerBatch={4}
          windowSize={3}
          renderItem={() => (
            <View style={styles.card}>
              <Shimmer width={140} height={180} radius={16} />
            </View>
          )}
        />
      </View>
    );
  }

  if (!items.length) return null;

  return (
    <View style={styles.container}>
      <FlatList
        horizontal
        showsHorizontalScrollIndicator={false}
        data={items}
        keyExtractor={(item) => item.title}
        contentContainerStyle={styles.listContainer}
        removeClippedSubviews={true}
        initialNumToRender={4}
        maxToRenderPerBatch={4}
        windowSize={3}
        renderItem={({ item, index }) => {
          // Generate a random-looking count for the badge similar to the design
          const designsCount = [414, 251, 96, 120, 305, 88, 200, 150][index % 8];
          
          return (
            <Pressable 
              style={styles.card}
              onPress={() => {
                pushPromoClick({
                  creative_name: "Shop by Shape Card",
                  promo_id: String(item.route || item.title || ""),
                  promo_name: item.title || "Diamond Shape",
                  promo_position: `Position ${index + 1}`,
                  location_id: "homepage",
                  source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
                });
                router.push(`/${item.route || ''}`);
              }}
            >
              <View style={styles.imageContainer}>
                <Image 
                  source={{ uri: item.image }} 
                  style={styles.image} 
                  contentFit="contain" 
                  transition={300}
                />
              </View>
              
              <View style={styles.badgeContainer}>
                <Text style={styles.badgeText}>{designsCount}+ Designs</Text>
              </View>

              <View style={styles.bottomSection}>
                <Text style={styles.bottomText} numberOfLines={1}>{item.title}</Text>
              </View>
            </Pressable>
          );
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingVertical: Platform.OS === 'ios' ? 28 : 24,
    backgroundColor: '#F9EBE5', // Background color matching the image
  },
  listContainer: {
    paddingHorizontal: 16,
    gap: 16,
  },
  card: {
    width: 140,
    height: 180,
    backgroundColor: '#57413B', // Brown color for bottom
    borderRadius: 16,
    // Add shadow
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  imageContainer: {
    backgroundColor: '#FFFFFF',
    height: 135,
    borderRadius: 16, // White card is a full rounded rectangle
    alignItems: 'center',
    justifyContent: 'center',
    padding: 10,
  },
  image: {
    width: '100%',
    height: '100%',
  },
  badgeContainer: {
    position: 'absolute',
    bottom: 35, // Adjust to overlap the white and brown section
    alignSelf: 'center',
    backgroundColor: '#EBE2DE',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 20,
    zIndex: 10,
  },
  badgeText: {
    fontSize: 10,
    fontWeight: '600',
    color: '#57413B',
  },
  bottomSection: {
    height: 45,
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingBottom: 10,
  },
  bottomText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '600',
  }
});
