import React, { useState } from 'react';
import { Platform, View, Text, Pressable } from "react-native";
import { useVideoPlayer, VideoView } from 'expo-video';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { openWhatsApp } from "@/utils/whatsapp";
import { trackContactUsClicked } from "@/lib/analytics";
import { createPdpStyleSheet } from "@/utils/pdpStyles";

const ringSizeChart = [
  ["13", "41", "1", "1", "C ½"],
  ["13.4", "42", "2", "2", "D ¾"],
  ["13.7", "43", "3", "2 ½", "E 1¼"],
  ["14", "44", "4", "3", "F"],
  ["14.3", "45", "5", "3½", "G"],
  ["14.6", "46", "6", "3 ¾", "H"],
  ["15", "47", "7", "4", "I"],
  ["15.3", "48", "8", "4 ½", "I ½"],
  ["15.6", "49", "9", "5", "J ¼"],
  ["15.9", "50", "10", "5 ½", "K ¼"],
  ["16.2", "51", "11", "5 ¾", "L"],
  ["16.5", "52", "12", "6", "M"],
  ["16.8", "53", "13", "6 ½", "M ½"],
  ["17.2", "54", "14", "7", "N ½"],
  ["17.5", "55", "15", "7 ½", "O ½"],
  ["17.8", "56", "16", "8", "P"],
  ["18.1", "57", "17", "8 ½", "Q"],
  ["18.4", "58", "18", "9", "Q ⅓"],
  ["18.8", "59", "19", "9 ½", "R ½"],
  ["19.1", "60", "20", "10", "S"],
  ["19.4", "61", "21", "10 ¼", "S ¼"],
  ["19.7", "62", "22", "10 ½", "T ¼"],
  ["20", "63", "23", "11", "U"],
  ["20.3", "64", "24", "11 ½", "V"],
  ["20.6", "65", "25", "12", "V ½"],
  ["21", "66", "26", "12 ½", "W ¾"],
  ["21.3", "67", "27", "13", "X ½"],
  ["21.6", "68", "28", "13 ¼", "Y ½"],
  ["22", "69", "29", "13 ⅔", "Z+ ½"],
];

export default function SizeGuideContent() {
  const [unit, setUnit] = useState('inch');
  const [showVideo, setShowVideo] = useState(false);

  const player = useVideoPlayer(
    "https://cdn.shopify.com/videos/c/o/v/b6bd45e165384f7bb50a9598b5986822.mp4",
    (p) => {
      p.loop = true;
    }
  );

  const mmToInch = (mm) => (parseFloat(mm) / 25.4).toFixed(2);

  const handleBookAppointment = async () => {
    trackContactUsClicked("WhatsApp");
    await openWhatsApp("Hi, I want to book an appointment");
  };

  return (
    <View style={styles.container}>
      {/* Video Guide Card */}
      {showVideo ? (
        <View style={styles.videoContainer}>
          <VideoView
            style={styles.videoPlayer}
            player={player}
            allowsFullscreen
            allowsPictureInPicture
            contentFit="contain"
          />
          <Pressable
            style={styles.closeVideoBtn}
            hitSlop={8}
            onPress={() => {
              setShowVideo(false);
              player.pause();
            }}
          >
            <Ionicons name="close" size={18} color="#FFFFFF" />
          </Pressable>
        </View>
      ) : (
        <Pressable
          style={({ pressed }) => [styles.card, pressed && { opacity: 0.9 }]}
          onPress={() => {
            setShowVideo(true);
            player.play();
          }}
        >
          <View style={styles.videoThumb}>
            <Image
              source={{ uri: "https://luciraonline.myshopify.com/cdn/shop/t/248/assets/ring-scale.webp" }}
              style={styles.cardImg}
              contentFit="cover"
            />
            <View style={styles.playIconOverlay}>
              <Ionicons name="play" size={15} color="#270F05" style={{ marginLeft: 1.5 }} />
            </View>
          </View>
          <View style={styles.cardContent}>
            <Text style={styles.cardTitle}>How to Measure Your Ring</Text>
            <Text style={styles.cardDesc}>
              Watch our quick step-by-step video guide
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={16} color="#8C7D77" />
        </Pressable>
      )}

      {/* Store Sizing Card */}
      <View style={styles.card}>
        <Image
          source={{
            uri: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/store_5f7eef5f-e3ba-4088-8fc0-c2b42ce7624e.jpg",
          }}
          style={styles.storeThumb}
          contentFit="cover"
        />
        <View style={styles.cardContent}>
          <Text style={styles.cardTitle}>Visit Nearest Lucira Store</Text>
          <Text style={styles.cardDesc}>
            Get professionally sized in person by our experts
          </Text>
          <Pressable
            style={({ pressed }) => [styles.bookPill, pressed && { opacity: 0.9 }]}
            onPress={handleBookAppointment}
          >
            <Text style={styles.bookPillText}>Book Appointment</Text>
            <Ionicons name="chevron-forward" size={12} color="#FFFFFF" />
          </Pressable>
        </View>
      </View>

      {/* Size Chart Header + Unit Switcher */}
      <View style={styles.sectionHeaderRow}>
        <Text style={styles.sectionTitle}>Size Chart</Text>
        <View style={styles.unitSwitcher}>
          <Pressable
            onPress={() => setUnit('inch')}
            style={[styles.unitTab, unit === 'inch' && styles.unitTabActive]}
          >
            <Text style={[styles.unitTabText, unit === 'inch' && styles.unitTabTextActive]}>
              Inches
            </Text>
          </Pressable>
          <Pressable
            onPress={() => setUnit('mm')}
            style={[styles.unitTab, unit === 'mm' && styles.unitTabActive]}
          >
            <Text style={[styles.unitTabText, unit === 'mm' && styles.unitTabTextActive]}>
              mm
            </Text>
          </Pressable>
        </View>
      </View>

      {/* Clean Size Table Card */}
      <View style={styles.tableCard}>
        <View style={styles.tableHeader}>
          <Text style={styles.th}>Dia ({unit === 'inch' ? 'in' : 'mm'})</Text>
          <Text style={styles.th}>Cir ({unit === 'inch' ? 'in' : 'mm'})</Text>
          <Text style={styles.th}>IND</Text>
          <Text style={styles.th}>US</Text>
        </View>
        {ringSizeChart.map((row, i) => {
          const isLast = i === ringSizeChart.length - 1;
          return (
            <View
              key={i}
              style={[
                styles.tr,
                i % 2 === 1 && styles.trAlt,
                isLast && { borderBottomWidth: 0 },
              ]}
            >
              <Text style={styles.td}>{unit === 'inch' ? mmToInch(row[0]) : row[0]}</Text>
              <Text style={styles.td}>{unit === 'inch' ? mmToInch(row[1]) : row[1]}</Text>
              <Text style={styles.tdBold}>{row[2]}</Text>
              <Text style={styles.td}>{row[3]}</Text>
            </View>
          );
        })}
      </View>
    </View>
  );
}

const noShadow = {
  shadowOpacity: 0,
  shadowRadius: 0,
  shadowOffset: { width: 0, height: 0 },
  elevation: 0,
  ...(Platform.OS === "web" ? { boxShadow: "none" } : {}),
};

const styles = createPdpStyleSheet({
  container: {
    paddingHorizontal: 16,
    paddingTop: 6,
    paddingBottom: 32,
  },
  card: {
    flexDirection: 'row',
    backgroundColor: '#FAF7F5',
    borderRadius: 16,
    padding: 14,
    marginBottom: 12,
    alignItems: 'center',
    gap: 14,
    ...noShadow,
  },
  videoContainer: {
    width: '100%',
    aspectRatio: 16 / 9,
    backgroundColor: '#000000',
    borderRadius: 16,
    marginBottom: 12,
    overflow: 'hidden',
  },
  videoPlayer: {
    width: '100%',
    height: '100%',
  },
  closeVideoBtn: {
    position: 'absolute',
    top: 10,
    right: 10,
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  videoThumb: {
    width: 60,
    height: 60,
    borderRadius: 12,
    overflow: 'hidden',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#EFE8E4',
  },
  storeThumb: {
    width: 64,
    height: 64,
    borderRadius: 12,
    backgroundColor: '#EFE8E4',
  },
  cardImg: {
    width: '100%',
    height: '100%',
  },
  playIconOverlay: {
    position: 'absolute',
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: 'rgba(255, 255, 255, 0.92)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardContent: {
    flex: 1,
    gap: 3,
  },
  cardTitle: {
    fontFamily: 'Figtree',
    fontSize: 15,
    fontWeight: '600',
    color: '#270F05',
  },
  cardDesc: {
    fontFamily: 'Figtree',
    fontSize: 12,
    lineHeight: 17,
    color: '#6E5E59',
    fontWeight: '400',
  },
  bookPill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    backgroundColor: '#8C5A4C',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    marginTop: 6,
    gap: 3,
  },
  bookPillText: {
    fontFamily: 'Figtree',
    fontSize: 12,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 10,
    marginBottom: 14,
  },
  sectionTitle: {
    fontFamily: 'Figtree',
    fontSize: 16,
    fontWeight: '600',
    color: '#270F05',
  },
  unitSwitcher: {
    flexDirection: 'row',
    backgroundColor: '#FAF7F5',
    borderRadius: 12,
    padding: 3,
    gap: 2,
  },
  unitTab: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 9,
  },
  unitTabActive: {
    backgroundColor: '#8C5A4C',
  },
  unitTabText: {
    fontFamily: 'Figtree',
    fontSize: 12.5,
    fontWeight: '500',
    color: '#6E5E59',
  },
  unitTabTextActive: {
    color: '#FFFFFF',
    fontWeight: '500',
  },
  tableCard: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#EFE8E4',
    overflow: 'hidden',
    backgroundColor: '#FFFFFF',
  },
  tableHeader: {
    flexDirection: 'row',
    backgroundColor: '#FAF7F5',
    borderBottomWidth: 1,
    borderBottomColor: '#EFE8E4',
    paddingVertical: 11,
  },
  th: {
    flex: 1,
    fontFamily: 'Figtree',
    fontSize: 11.5,
    fontWeight: '600',
    color: '#6E5E59',
    textAlign: 'center',
  },
  tr: {
    flexDirection: 'row',
    paddingVertical: 11,
    borderBottomWidth: 1,
    borderBottomColor: '#F3ECE8',
    backgroundColor: '#FFFFFF',
  },
  trAlt: {
    backgroundColor: '#FCFAF8',
  },
  td: {
    flex: 1,
    fontFamily: 'Figtree',
    fontSize: 13,
    fontWeight: '400',
    color: '#4A3B39',
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
  },
  tdBold: {
    flex: 1,
    fontFamily: 'Figtree',
    fontSize: 13,
    fontWeight: '600',
    color: '#270F05',
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
  },
});
