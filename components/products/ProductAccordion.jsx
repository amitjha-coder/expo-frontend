import React from "react";
import { View, Text, FlatList, Dimensions, Platform } from "react-native";
import { Image } from "expo-image";
import { COLORS } from "@/constants/colors";
import { createPdpStyleSheet } from "@/utils/pdpStyles";

const { width } = Dimensions.get('window');
// To show 1.5 images: left padding (16) + 1 full image + 1 gap (12) + 0.5 image = width
const IMAGE_WIDTH = (width - 28) / 1.5;

const AccordionItem = ({ title, children }) => {
  return (
    <View style={styles.itemContainer}>
      <View style={styles.header}>
        <Text style={styles.title}>{title}</Text>
      </View>
      <View style={styles.content}>
        {children}
      </View>
    </View>
  );
};

const packageImages = [
  { id: '1', url: 'https://cdn.shopify.com/s/files/1/0739/8516/3482/files/Box.jpg' },
  { id: '2', url: 'https://cdn.shopify.com/s/files/1/0739/8516/3482/files/Selvet_a9064cb1-d29c-4bd2-a3b6-3f504dd02d9d.jpg' },
  { id: '3', url: 'https://cdn.shopify.com/s/files/1/0739/8516/3482/files/Thank-You-Card_4d9152e7-daaa-4f9c-9183-3cfbd6620035.jpg' },
];

const ProductAccordion = () => {
  return (
    <View style={styles.container}>
      <AccordionItem title="What's In The Package">
        <View style={styles.packageContainer}>
          <FlatList
            data={packageImages}
            horizontal
            showsHorizontalScrollIndicator={false}
            keyExtractor={(item) => item.id}
            contentContainerStyle={styles.packageImages}
            renderItem={({ item }) => (
              <Image
                source={{ uri: item.url }}
                style={styles.pkgImg}
                contentFit="cover"
              />
            )}
          />
        </View>
        <Text style={styles.descText}>
          Your Lucira jewelry piece arrives in a premium jewelry box, accompanied by a soft velvet polishing cloth and a thank-you card, crafted to make every unboxing feel special.
        </Text>
      </AccordionItem>
    </View>
  );
};

export default ProductAccordion;

const styles = createPdpStyleSheet({
  container: {
    backgroundColor: COLORS.white,
  },
  itemContainer: {
    borderBottomWidth: 1,
    borderBottomColor: COLORS.gray200,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 18,
  },
  title: {
    fontFamily: "Figtree",
    fontSize: Platform.OS === 'ios' ? 17 : 15,
    fontWeight: Platform.OS === 'ios' ? "600" : "700",
    color: "#270F05",
  },
  content: {
    paddingBottom: 20,
  },
  descText: {
    paddingHorizontal: 16,
    fontFamily: "Figtree",
    fontSize: Platform.OS === 'ios' ? 15 : 14,
    lineHeight: Platform.OS === 'ios' ? 24 : 22,
    color: "#3A312F",
  },
  packageContainer: {
    marginBottom: 16,
  },
  packageImages: {
    paddingHorizontal: 16,
    flexDirection: 'row',
    gap: 12,
  },
  pkgImg: {
    width: IMAGE_WIDTH,
    height: IMAGE_WIDTH,
    borderRadius: 12,
    backgroundColor: COLORS.gray50,
  }
}, { skipFontKeys: ["title", "descText"] });
