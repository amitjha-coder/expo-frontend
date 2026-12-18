import React, { useState, useCallback } from 'react';
import { View, ActivityIndicator } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import ProductSlider from './ProductSlider';
import { useFocusEffect } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { API_BASE_URL } from '@/lib/api';

const RECENTLY_VIEWED_KEY = '@recently_viewed_products';

const RecentlyViewed = ({ currentProductHandle, currentProductShopifyId, isVisible, onQuickAdd, onShowSimilar }) => {
  const [recentIds, setRecentIds] = useState([]);

  useFocusEffect(
    useCallback(() => {
      const loadRecentIds = async () => {
        try {
          const stored = await AsyncStorage.getItem(RECENTLY_VIEWED_KEY);
          if (stored) {
            let parsed = JSON.parse(stored);
            // Handle migration from old object-based cache to string-based cache
            parsed = parsed.map(p => typeof p === 'string' ? p : p.shopifyId).filter(Boolean);
            
            // Filter out the currently viewed product
            if (currentProductShopifyId) {
              parsed = parsed.filter(id => id !== currentProductShopifyId);
            } else if (currentProductHandle) {
              // Fallback just in case we only have handle and the old cache had handles 
              // (but new cache uses shopifyId)
              parsed = parsed.filter(id => id !== currentProductHandle);
            }
            
            setRecentIds(parsed);
          }
        } catch (e) {
          console.log('Error loading recently viewed ids', e);
        }
      };
      
      loadRecentIds();
    }, [currentProductShopifyId, currentProductHandle])
  );

  const { data: recentProducts, isLoading } = useQuery({
    queryKey: ['recently-viewed', recentIds],
    queryFn: async () => {
      const idsParam = recentIds.map(encodeURIComponent).join(',');
      const res = await fetch(`${API_BASE_URL}/api/product/recently-viewed?ids=${idsParam}`);
      if (!res.ok) throw new Error('Failed to fetch recently viewed');
      const json = await res.json();
      return json.products || [];
    },
    enabled: recentIds.length > 0 && isVisible,
  });

  if (!recentIds || recentIds.length < 2) return null;
  if (isLoading) return <View style={{ height: 100, justifyContent: 'center' }}><ActivityIndicator /></View>;
  if (!recentProducts || recentProducts.length < 2) return null;

  return (
    <ProductSlider
      title="Recently Viewed"
      subtitle="Take another look at the pieces you've admired."
      products={recentProducts}
      onQuickAdd={onQuickAdd}
      onShowSimilar={onShowSimilar}
      hideTracker={false}
      asGrid={false}
      centerHeader={true}
    />
  );
};

export default RecentlyViewed;
