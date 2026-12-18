import React from 'react';
import { Platform, View, Text, Pressable, Dimensions } from "react-native";
import { Image } from "expo-image";
import { Ionicons } from '@expo/vector-icons';
import { createPdpStyleSheet } from "@/utils/pdpStyles";

const { width: SCREEN_WIDTH } = Dimensions.get('window');

const JoinLuciraCommunity = () => {
  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.heading}>JOIN LUCIRA COMMUNITY</Text>
        <Text style={styles.subheading}>
          Follow us on Instagram for the latest designs, styling tips, and exclusive offers.
        </Text>
      </View>

      <View style={styles.grid}>
        <Image source={{ uri: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/Homepage_subscribe-2.jpg" }} style={styles.gridImage} contentFit="cover" />
        <Image source={{ uri: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/Process_1.jpg" }} style={styles.gridImage} contentFit="cover" />
        <Image source={{ uri: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/lucira-story.jpg" }} style={styles.gridImage} contentFit="cover" />
        <Image source={{ uri: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/Process_3.jpg" }} style={styles.gridImage} contentFit="cover" />
      </View>

      <Pressable style={styles.button}>
        <Ionicons name="logo-instagram" size={18} color="#000" />
        <Text style={styles.buttonText}>FOLLOW @LUCIRA.JEWELRY</Text>
      </Pressable>
    </View>
  );
};

export default JoinLuciraCommunity;

const styles = createPdpStyleSheet({
  container: {
    backgroundColor: '#FAF8F6',
    paddingVertical: 40,
    paddingHorizontal: 16,
    alignItems: 'center',
  },
  header: {
    alignItems: 'center',
    marginBottom: 24,
  },
  heading: {
    fontFamily: "Figtree",
    fontSize: 20,
    fontWeight: "700",
    color: "#270F05",
    letterSpacing: 1,
    marginBottom: 8,
  },
  subheading: {
    fontFamily: "Figtree",
    fontSize: 14,
    color: '#555',
    textAlign: 'center',
    lineHeight: 22,
    paddingHorizontal: 20,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    justifyContent: 'center',
    marginBottom: 24,
  },
  gridImage: {
    width: (SCREEN_WIDTH - 48) / 2,
    height: (SCREEN_WIDTH - 48) / 2,
    borderRadius: 8,
    backgroundColor: '#eee',
  },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: Platform.OS === 'ios' ? 18 : 14,
    paddingHorizontal: 24,
    borderWidth: 1,
    borderColor: '#000',
    borderRadius: 24,
  },
  buttonText: {
    fontFamily: "Figtree",
    fontSize: 13,
    fontWeight: '700',
    color: "#270F05",
    letterSpacing: 0.5,
  }
});
