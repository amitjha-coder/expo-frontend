import React from 'react';
import { Platform, View, Text, StyleSheet, FlatList, Dimensions } from "react-native";
import { Image } from "expo-image";
import { COLORS } from "@/constants/colors";

const { width: SCREEN_WIDTH } = Dimensions.get('window');

const processSteps = [
  {
    id: 1,
    title: "Ideation & Sketching",
    desc: "We shape the initial design concept.",
    image: require("@/assets/process/IdeationSketching.jpg")
  },
  {
    id: 2,
    title: "3D Designing",
    desc: "Digital model is created in 3D.",
    image: require("@/assets/process/3DDesigning.jpg")
  },
  {
    id: 3,
    title: "Modeling & Casting",
    desc: "Metal is cast into the base form.",
    image: require("@/assets/process/ModelingCasting.jpg")
  },
  {
    id: 4,
    title: "Filing & Polishing",
    desc: "Piece is refined and polished smooth.",
    image: require("@/assets/process/FilingPolishing.jpg")
  },
  {
    id: 5,
    title: "Diamond Setting",
    desc: "Stones are carefully set by hand.",
    image: require("@/assets/process/DiamondSetting.jpg")
  },
  {
    id: 6,
    title: "Quality Check",
    desc: "Each piece is thoroughly inspected.",
    image: require("@/assets/process/QualityCheck.jpg")
  },
  {
    id: 7,
    title: "Packaging",
    desc: "Packed securely for a premium unboxing.",
    image: require("@/assets/process/Packaging.jpg")
  }
];

const OurProcess = () => {
  const CARD_WIDTH = SCREEN_WIDTH * 0.7;

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.heading}>Our Process</Text>
      </View>

      <FlatList
        data={processSteps}
        keyExtractor={(item) => item.id.toString()}
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.listContent}
        snapToInterval={CARD_WIDTH + 16} // card width + margin right
        decelerationRate="fast"
        renderItem={({ item }) => (
          <View style={[styles.stepCard, { width: CARD_WIDTH }]}>
            <View style={styles.imageContainer}>
              <Image source={item.image} style={styles.image} contentFit="cover" />
            </View>
            <View style={styles.content}>
              <Text style={styles.title}>{item.title}</Text>
              <Text style={styles.desc}>{item.desc}</Text>
            </View>
          </View>
        )}
      />
    </View>
  );
};

export default OurProcess;

const styles = StyleSheet.create({
  container: {
    backgroundColor: COLORS.white,
    paddingVertical: Platform.OS === 'ios' ? 28 : 24,
  },
  header: {
    paddingHorizontal: 16,
    marginBottom: 20,
    alignItems: 'flex-start',
  },
  heading: {
    fontSize: 24,
    fontWeight: '800',
    color: COLORS.black,
  },
  listContent: {
    paddingHorizontal: 16,
    paddingBottom: 20,
  },
  stepCard: {
    marginRight: 16,
    backgroundColor: COLORS.white,
  },
  imageContainer: {
    width: '100%',
    aspectRatio: 3 / 4,
    borderRadius: 8,
    overflow: 'hidden',
    backgroundColor: COLORS.gray50,
    marginBottom: 12,
  },
  image: {
    width: '100%',
    height: '100%',
  },
  content: {
    paddingRight: 16,
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.black,
    marginBottom: 6,
  },
  desc: {
    fontSize: 15,
    lineHeight: 22,
    color: COLORS.gray800,
  }
});
