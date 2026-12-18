import React from 'react';
import { View, ActivityIndicator } from 'react-native';
import ProductSlider from './ProductSlider';
import { useQuery } from '@tanstack/react-query';
import { API_BASE_URL } from '@/lib/api';

const SameCollection = ({ productHandle, isVisible, onQuickAdd, onShowSimilar }) => {
  const { data, isLoading, error } = useQuery({
    queryKey: ['same-collection', productHandle],
    queryFn: async () => {
      const res = await fetch(`${API_BASE_URL}/api/product/same-collection?handle=${productHandle}`);
      const json = await res.json();
      return json.products || [];
    },
    enabled: !!productHandle && isVisible
  });

  if (isLoading) return <View style={{ height: 100, justifyContent: 'center' }}><ActivityIndicator color="#8c5a4c" /></View>;
  if (!data || data.length === 0) return null;

  return (
    <ProductSlider
      title="From the Same Collection"
      subtitle="Discover matching pieces that perfectly complement one another."
      products={data}
      onQuickAdd={onQuickAdd}
      onShowSimilar={onShowSimilar}
      hideTracker={true}
      asGrid={true}
      centerHeader={true}
    />
  );
};

export default SameCollection;
