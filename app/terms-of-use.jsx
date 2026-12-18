import React, { useEffect } from "react";
import { View, Text, StyleSheet, ScrollView, Platform } from "react-native";
import { Stack } from "expo-router";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import AppHeader from "@/components/AppHeader";
import { useFocusStatusBar } from "@/hooks/useFocusStatusBar";
import { CART_INK, CART_TYPE } from "@/constants/cartType";
import { pushPageView } from "@/lib/analytics";

const PAGE_BG = "#F8F8F8";
const BORDER = "#EFEAE7";
const WARM_TINT = "#FAF7F5";

const Section = ({ title, children, isLast = false }) => (
  <View style={[styles.section, isLast && styles.sectionLast]}>
    <Text style={styles.sectionTitle}>{title}</Text>
    {children}
  </View>
);

export default function TermsOfUseScreen() {
  useFocusStatusBar("dark");
  const insets = useSafeAreaInsets();

  useEffect(() => {
    pushPageView({
      page_name: "Terms of Use",
      location_id: "terms_of_use",
      source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
    });
  }, []);

  return (
    <SafeAreaView style={styles.container} edges={["top", "left", "right"]}>
      <Stack.Screen options={{ headerShown: false }} />
      <AppHeader title="Terms of Use" isListing={true} />

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={[
          styles.contentContainer,
          { paddingBottom: Math.max(32, insets.bottom + 24) },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.card}>
          <Section title="Eligibility">
            <Text style={styles.paragraph}>
              By using our platform, you represent and warrant that you are at least 18 years old or have the permission of a legal guardian. If you are under the age of 18, you must have the consent of a parent or guardian to use our services.
            </Text>
          </Section>

          <Section title="Account Registration">
            <Text style={styles.paragraph}>
              To access certain features of the platform, you may be required to create an account. You agree to provide accurate, current, and complete information during the registration process and to update such information to keep it accurate, current, and complete. You are responsible for safeguarding your account password and for any activities or actions under your account.
            </Text>
          </Section>

          <Section title="User Responsibilities">
            <Text style={styles.paragraph}>
              Users must provide accurate and complete information when placing an order. Users are responsible for ensuring the safety and legality of the jewelry products they purchase from vendors. Users agree not to misuse the platform, including but not limited to spamming, hacking, or engaging in any illegal activities.
            </Text>
          </Section>

          <Section title="Vendor Responsibilities">
            <Text style={styles.paragraph}>
              Registered vendors are responsible for the quality, safety, and delivery of their products. Vendors must comply with all applicable laws and regulations, including jewelry safety standards.
            </Text>
          </Section>

          <Section title="Payments and Fees">
            <Text style={styles.paragraph}>
              All payments for orders are processed through our third-party payment processors. By placing an order, you agree to pay all applicable fees and charges associated with your order. Prices and availability of products are subject to change without notice.
            </Text>
            <Text style={[styles.paragraph, styles.paragraphSpaced]}>
              <Text style={styles.boldText}>Cancellations and Modifications: </Text>
              Orders may be canceled or modified according to the cancellation policy of the respective vendor. Lucira Jewelry is not responsible for any disputes arising from cancellations or modifications of orders.
            </Text>
          </Section>

          <Section title="Limitation of Liability">
            <Text style={styles.paragraph}>
              Lucira Jewellery is not liable for any indirect, incidental, special, consequential, or punitive damages, including loss of profits, data, use, goodwill, or other intangible losses resulting from your access to or use of the service.
            </Text>
          </Section>

          <Section title="Intellectual Property">
            <Text style={styles.paragraph}>
              All content, trademarks, service marks, logos, and other intellectual property on the platform are the property of Lucira Jewellery or its licensors. You may not use, reproduce, distribute, or create derivative works without our express written consent.
            </Text>
          </Section>

          <Section title="Termination">
            <Text style={styles.paragraph}>
              We may terminate or suspend your account and access to the platform at our discretion, without notice, for conduct that we believe violates these Terms &amp; Conditions or is harmful to other users of the platform, us, or third parties, or for any other reason.
            </Text>
          </Section>

          <Section title="Changes to Terms">
            <Text style={styles.paragraph}>
              We reserve the right to modify these Terms &amp; Conditions at any time. We will notify you of any changes by posting the new terms on this page and updating the &ldquo;Effective Date&rdquo; at the top of these terms. Your continued use of the platform after any modifications constitutes acceptance of the new terms.
            </Text>
          </Section>

          <Section title="Governing Law">
            <Text style={styles.paragraph}>
              These Terms &amp; Conditions are governed by and construed in accordance with the laws of India, without regard to its conflict of law principles. Any disputes arising from these terms shall be resolved in the courts of India.
            </Text>
          </Section>

          <Section title="Communication Consent" isLast>
            <Text style={styles.paragraph}>
              By signing in, creating an account, or providing your contact details on Lucira Jewelry&rsquo;s website, you consent to receive updates, promotional messages, and transactional communications from Lucira Jewelry through Email, SMS, RCS SMS, and WhatsApp.
            </Text>
            <Text style={[styles.paragraph, styles.paragraphSpaced]}>
              Please note that Lucira Jewelry&rsquo;s checkout and certain onsite features are powered by GoKwik. Accordingly, aspects such as data processing and user experience managed by GoKwik are governed by their own policies. For more details, please refer to GoKwik&rsquo;s Privacy and Service Policies.
            </Text>
          </Section>
        </View>

        {/* Required Declarations for Apple / Google Play */}
        <View style={styles.declarationsCard}>
          <View style={styles.declarationHeader}>
            <View style={styles.declarationIcon}>
              <Ionicons name="shield-checkmark-outline" size={18} color={CART_INK.brand} />
            </View>
            <Text style={styles.declarationTitle}>App Declarations</Text>
          </View>
          <Text style={styles.declarationText}>
            <Text style={styles.boldText}>Data Safety &amp; Account Deletion: </Text>
            Users can request that their data is deleted at any time. You can permanently delete your account and all associated data by navigating to the &ldquo;My Profile&rdquo; tab and tapping the &ldquo;Delete Account&rdquo; button.
          </Text>
          <Text style={[styles.declarationText, styles.declarationTextLast]}>
            <Text style={styles.boldText}>Microphone Usage: </Text>
            Lucirajewelry needs access to your microphone to allow you to use voice search features securely.
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: PAGE_BG,
  },
  scrollView: {
    flex: 1,
  },
  contentContainer: {
    padding: 16,
    gap: 12,
  },
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: BORDER,
  },
  section: {
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: BORDER,
  },
  sectionLast: {
    borderBottomWidth: 0,
  },
  sectionTitle: {
    ...CART_TYPE.total,
    color: CART_INK.primary,
    marginBottom: 8,
  },
  paragraph: {
    ...CART_TYPE.label,
    lineHeight: Platform.OS === "ios" ? 23 : 21,
    color: CART_INK.secondary,
  },
  paragraphSpaced: {
    marginTop: 10,
  },
  boldText: {
    fontFamily: "Figtree",
    fontWeight: "600",
    color: CART_INK.primary,
  },
  declarationsCard: {
    backgroundColor: WARM_TINT,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: BORDER,
  },
  declarationHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 10,
  },
  declarationIcon: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: BORDER,
  },
  declarationTitle: {
    ...CART_TYPE.total,
    color: CART_INK.primary,
  },
  declarationText: {
    ...CART_TYPE.body,
    lineHeight: Platform.OS === "ios" ? 21 : 19,
    color: CART_INK.secondary,
    marginBottom: 8,
  },
  declarationTextLast: {
    marginBottom: 0,
  },
});
