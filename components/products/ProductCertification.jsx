import React, { useState } from 'react';
import { View, Text, Pressable, Platform, Linking, Image as RNImage, Modal, TouchableOpacity } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from '@expo/vector-icons';
import { Image } from "expo-image";
import * as WebBrowser from "expo-web-browser";
import igi from "@/assets/IGI.png";
import sgl from "@/assets/SGL.png";
import bis from "@/assets/BIS.png";
import sampleCert from "@/assets/certificate/SampleCertificate.jpg";
import { COLORS } from "@/constants/colors";
import { TYPOGRAPHY } from "@/constants/typography";
import { createPdpStyleSheet } from "@/utils/pdpStyles";

const ProductCertification = () => {
  const [modalVisible, setModalVisible] = useState(false);

  const handleDownload = async () => {
    try {
      if (Platform.OS === 'web') {
        const link = document.createElement('a');
        link.href = sampleCert;
        link.download = 'SampleCertificate.jpg';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
      } else {
        setModalVisible(true);
      }
    } catch (error) {
      console.log('Download error:', error);
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.card}>
        <Text style={styles.heading}>Certified Quality Guaranteed.</Text>
        <Pressable style={styles.certLink} onPress={handleDownload}>
          <Text style={styles.certLinkText}>See Sample Certificate</Text>
        </Pressable>

        <View style={styles.logoRow}>
          <View style={styles.logoItem}>
            <Image source={igi} style={styles.logo} contentFit="contain" />
            <Text style={styles.logoText}>IGI CERTIFIED</Text>
          </View>
          <View style={styles.logoItem}>
            <Image source={sgl} style={styles.logo} contentFit="contain" />
            <Text style={styles.logoText}>SGL CERTIFIED</Text>
          </View>
          <View style={styles.logoItem}>
            <Image source={bis} style={styles.logo} contentFit="contain" />
            <Text style={styles.logoText}>BIS HALLMARK</Text>
          </View>
        </View>

        <Text style={styles.note}>
          <Text style={styles.bold}>Note: </Text>
          Handcrafted and personalized with care - slight variations in metal weight are natural with different sizes.
        </Text>
      </View>
      
      <Modal visible={modalVisible} transparent={true} animationType="fade" onRequestClose={() => setModalVisible(false)}>
        <SafeAreaView style={styles.modalOverlay}>
          <View style={styles.modalHeader}>
            <TouchableOpacity onPress={() => setModalVisible(false)} style={styles.closeBtn}>
              <Ionicons name="close" size={28} color="#fff" />
            </TouchableOpacity>
          </View>
          <View style={styles.modalContent}>
            <Image source={sampleCert} style={styles.fullscreenImage} contentFit="contain" />
          </View>
        </SafeAreaView>
      </Modal>
    </View>
  );
};

export default ProductCertification;

const styles = createPdpStyleSheet({
  container: {
    paddingHorizontal: 16,
    paddingVertical: 24,
    backgroundColor: COLORS.white,
  },
  card: {
    backgroundColor: "#F8F9FA",
    borderRadius: 16,
    padding: 20,
    justifyContent: 'center',
    alignItems: 'center'
  },
  heading: {
    ...TYPOGRAPHY.h2,
    fontSize: 20,
    lineHeight: 26,
    marginBottom: 6,
  },
  certLink: {
    marginBottom: 24,
  },
  certLinkText: {
    fontFamily: "Figtree",
    fontSize: 14,
    color: "#3A312F",
    textDecorationLine: "underline",
    fontWeight: "500",
  },
  logoRow: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 20,
    marginBottom: 24,
  },
  logoItem: {
    alignItems: "center",
    justifyContent: "center",
    gap: 4
  },
  logo: {
    width: Platform.OS === 'ios' ? 100 : 80,
    height: Platform.OS === 'ios' ? 70 : 55,
  },
  logoText: {
    fontFamily: "Figtree",
    fontSize: 10,
    fontWeight: "500",
    color: "#270F05"
  },
  note: {
    fontFamily: "Figtree",
    fontSize: 11,
    lineHeight: 16,
    color: "#3A312F",
    textAlign: "center",
    paddingHorizontal: 4,
  },
  bold: {
    fontWeight: "700",
    color: "#270F05",
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.9)',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    padding: 16,
  },
  closeBtn: {
    padding: 8,
  },
  modalContent: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  fullscreenImage: {
    width: '100%',
    height: '100%',
  }
});

