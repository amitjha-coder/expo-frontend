import React from 'react';
import { Platform, View, Text, StyleSheet, Dimensions, useWindowDimensions } from "react-native";
import { Image } from "expo-image";
import RenderHTML from "react-native-render-html";
import { COLORS } from "@/constants/colors";

const { width: SCREEN_WIDTH } = Dimensions.get('window');

const ProductStory = ({ description }) => {
  const { width } = useWindowDimensions();

  if (!description) return null;

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.heading}>Story Behind The Product</Text>
      </View>

      <View style={styles.content}>
        <RenderHTML
          source={{ html: description }}
          contentWidth={width - 32} // 16px padding on each side
          baseStyle={styles.desc}
          tagsStyles={{
            p: styles.desc,
            strong: { fontWeight: 'bold', color: COLORS.black },
            li: { ...styles.desc, marginBottom: 4 }
          }}
        />
      </View>

      <View style={styles.imageContainer}>
        <Image
          source={require("@/assets/story-ring.jpg")}
          style={styles.image}
          contentFit="cover"
        />
      </View>
    </View>
  );
};

export default ProductStory;

const styles = StyleSheet.create({
  container: {
    backgroundColor: COLORS.white,
    paddingVertical: Platform.OS === 'ios' ? 28 : 24,
    paddingHorizontal: 16,
  },
  header: {
    marginBottom: 16,
  },
  heading: {
    fontSize: 22,
    fontWeight: '700',
    color: COLORS.black,
  },
  content: {
    marginBottom: 24,
  },
  imageContainer: {
    width: '100%',
    height: 300, // Slightly reduced height to match the new aspect ratio
    backgroundColor: COLORS.gray50,
    borderRadius: 16,
    overflow: 'hidden',
  },
  image: {
    width: '100%',
    height: '100%',
  },
  desc: {
    fontSize: 14,
    lineHeight: 24,
    color: COLORS.gray800, // Darker text for better readability
  }
});
