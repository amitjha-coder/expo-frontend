import { Feather } from "@expo/vector-icons";
import { Dimensions, FlatList, Pressable, StyleSheet, Text, View } from "react-native";
import { Image } from "expo-image";
import { COLORS, SIZES } from "@/constants/colors";

const { width } = Dimensions.get("window");
const CARD_WIDTH = width * 0.85;
const CARD_HEIGHT = 180;

const bannerData = [
  {
    id: "1",
    title: "Cotton Candy",
    subtitle: "Savour Your Sweet Memories",
    image: require("@/assets/collections/Cotton-Candy.jpg"),
  },
  {
    id: "2",
    title: "On The Move",
    subtitle: "Function Meets Brilliance",
    image: require("@/assets/collections/On-the-move.jpg"),
  },
  {
    id: "3",
    title: "Hexa",
    subtitle: "Strength Meets Beauty",
    image: require("@/assets/collections/Hexa.jpg"),
  },
];

const CollectionSection = () => {
  const firstBanner = bannerData[0];
  const restBanners = bannerData.slice(1);

  return (
     <View style={{marginTop:40, backgroundColor:"#fff"}}>
        <View style={styles.categorySection}>
            <Text style={styles.sectionTitle}>GASP-WORTHY COLLECTION</Text>
            <Text style={styles.sectionSubTitle}>
                Crafted for the ones that dare to dream
            </Text>
        </View>

      <View style={styles.singleCard}>
        <Image source={firstBanner.image} style={styles.singleImage} contentFit="cover" />
        <View style={styles.overlay}>
          <Text style={styles.title}>{firstBanner.title}</Text>
          <Text style={styles.subtitle}>{firstBanner.subtitle}</Text>
        </View>
        <Pressable style={styles.iconButton} onPress={() => console.log("Pressed")}>
            <Feather name="arrow-right" size={20} color="#fff" />
        </Pressable>
      </View>

      {/* 🔽 BELOW FLATLIST */}
      <FlatList
            data={restBanners}
            keyExtractor={(item) => item.id}
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.list}
            renderItem={({ item, index }) => (
                <View style={styles.cardWrapper}>
                    <View style={styles.card}>
                        <Image source={item.image} style={styles.cardImage} contentFit="cover" />
                        <View style={styles.overlay}>
                            <Text style={styles.title}>{item.title}</Text>
                            <Text style={styles.subtitle}>{item.subtitle}</Text>
                        </View>
                        <Pressable style={styles.iconButton} onPress={() => console.log("Pressed")}>
                            <Feather name="arrow-right" size={20} color="#fff" />
                        </Pressable>
                    </View>
                </View>
            )}
        />
    </View>
  );
};

export default CollectionSection;
const styles = StyleSheet.create({
  singleCard: {
    marginHorizontal: 16,
    borderRadius: 20,
    overflow: "hidden",
    marginBottom: 24,
  },

  singleImage: {
    width: "100%",
    height: 420,
  },

  overlay: {
    position: "absolute",
    bottom: 24,
    left: 20,
  },

  title: {
    color: "#fff",
    fontSize: 14,
    fontWeight: "400",
  },

  subtitle: {
    color: "#fff",
    fontSize: 20,
    fontWeight: "400",
    marginTop: 4,
  },

  list: {
    paddingLeft: 16,
    paddingBottom: 16,
  },

  cardWrapper: {
    width: CARD_WIDTH,
    marginRight: 16,
    flexWrap: "wrap",
    height: CARD_HEIGHT * 2 + 16, // 2 rows + gap
  },

  card: {
    width: "100%",
    height: "100%",
    borderRadius: 18,
    overflow: "hidden",
    backgroundColor: "#eee",
  },

  cardImage: {
    width: "100%",
    height: "100%",
  },

  iconButton: {
    position: "absolute",
    bottom: 16,
    right: 16,
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: "rgba(0,0,0,0.45)",
    justifyContent: "center",
    alignItems: "center",
  },
  
  categorySection: {
    paddingHorizontal: 16,
    alignItems: "flex-start",
    marginBottom: 24,
  },

  sectionTitle: {
    fontSize: SIZES.sectionTitle,
    fontWeight: SIZES.sectionWeight,
    textTransform: "uppercase",
    color: COLORS.primary,
  },

  sectionSubTitle: {
    fontSize: SIZES.sectionSubtitle,
    color: COLORS.gray700,
    marginTop: 4,
  },
});
