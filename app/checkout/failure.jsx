import React, { useEffect, useState } from "react";
import { Platform, View, Text, StyleSheet, TouchableOpacity, BackHandler } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import LottieView from "lottie-react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import {
  pushPageView,
  pushPromoClick,
} from "@/lib/analytics";

export default function FailureScreen() {
  const router = useRouter();
  const [paymentDetails, setPaymentDetails] = useState(null);

  useEffect(() => {
    // Disable hardware back button
    const backHandler = BackHandler.addEventListener("hardwareBackPress", () => true);
    
    const loadDetails = async () => {
      try {
        const data = await AsyncStorage.getItem("checkout_payment_result");
        const parsed = data ? JSON.parse(data) : null;
        
        if (parsed?.status !== "failure") {
          router.replace("/checkout/cart");
          return;
        }
        
        setPaymentDetails(parsed);
      } catch (e) {
        router.replace("/checkout/cart");
      }
    };
    
    loadDetails();
    
    return () => backHandler.remove();
  }, [router]);

  useEffect(() => {
    if (paymentDetails) {
      pushPageView({
        page_name: "Payment Failure",
        location_id: "payment_failure",
        source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
      });
    }
  }, [paymentDetails]);

  if (!paymentDetails) return null;

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.content}>
        <Image 
          source={require("@/assets/logo-small.png")} 
          style={styles.logo} 
          contentFit="contain" 
        />
        <LottieView
          source={{ uri: "https://lottie.host/df236bf4-6014-41d1-807e-125da0b1e3b6/TXXYnLz8N3.json" }}
          autoPlay
          loop={false}
          style={styles.lottie}
          fallback={
             <Ionicons name="close-circle" size={120} color="#EB5757" />
          }
        />
        
        <Text style={styles.title}>Payment Failed</Text>
        <Text style={styles.subtitle}>We couldn't process your payment. Please check your payment details and try again.</Text>
        
        <View style={styles.card}>
          <View style={styles.row}>
            <Text style={styles.label}>Order ID</Text>
            <Text style={styles.value}>{paymentDetails.orderId}</Text>
          </View>
          {paymentDetails.paymentId ? (
            <>
              <View style={styles.divider} />
              <View style={styles.row}>
                <Text style={styles.label}>Payment ID</Text>
                <Text style={styles.value}>{paymentDetails.paymentId}</Text>
              </View>
            </>
          ) : null}
        </View>

        <TouchableOpacity 
          style={styles.primaryBtn} 
          onPress={() => {
            pushPromoClick({
              creative_name: "Payment Failure Try Again",
              promo_id: "try_again",
              promo_name: "Try Again",
              location_id: "payment_failure",
              source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
            });
            router.replace("/checkout/payment");
          }}
        >
          <Text style={styles.primaryBtnText}>TRY AGAIN</Text>
        </TouchableOpacity>
        
        <TouchableOpacity 
          style={styles.secondaryBtn} 
          onPress={() => {
            pushPromoClick({
              creative_name: "Payment Failure Back To Cart",
              promo_id: "back_to_cart",
              promo_name: "Back to Cart",
              location_id: "payment_failure",
              source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
            });
            router.replace("/checkout/cart");
          }}
        >
          <Text style={styles.secondaryBtnText}>BACK TO CART</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  content: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  logo: {
    width: 120,
    height: 40,
    marginBottom: 20,
  },
  lottie: {
    width: 200,
    height: 200,
    marginBottom: 20,
  },
  title: {
    fontSize: 28,
    color: '#D9534F',
    marginBottom: 8,
    fontFamily: Platform.OS === 'web' ? 'Abhaya Libre' : 'AbhayaLibre-Bold',
    ...(Platform.OS === 'web' ? { fontWeight: '700' } : {}),
  },
  subtitle: {
    fontFamily: 'Figtree',
    fontSize: 15,
    color: '#555555',
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: 32,
  },
  card: {
    backgroundColor: '#FFFFFF',
    width: '100%',
    borderRadius: 14,
    padding: 18,
    borderWidth: 1,
    borderColor: '#EAE2DC',
    marginBottom: 32,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  label: {
    fontFamily: 'Figtree',
    fontSize: 13.5,
    color: '#6E5F5B',
  },
  value: {
    fontFamily: 'Figtree',
    fontSize: 14,
    fontWeight: '600',
    color: '#1C1C1C',
  },
  divider: {
    height: 1,
    backgroundColor: '#F2ECE8',
    marginVertical: 12,
  },
  primaryBtn: {
    backgroundColor: '#594340',
    width: '100%',
    paddingVertical: Platform.OS === 'ios' ? 16 : 14,
    borderRadius: 12,
    alignItems: 'center',
    marginBottom: 12,
  },
  primaryBtnText: {
    fontFamily: 'Figtree',
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
    letterSpacing: 0.8,
  },
  secondaryBtn: {
    backgroundColor: '#FFFFFF',
    width: '100%',
    paddingVertical: Platform.OS === 'ios' ? 16 : 14,
    borderRadius: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#594340',
  },
  secondaryBtnText: {
    fontFamily: 'Figtree',
    color: '#594340',
    fontSize: 14,
    fontWeight: '600',
    letterSpacing: 0.8,
  },
});
