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

const Bullet = ({ children }) => (
  <View style={styles.bulletRow}>
    <View style={styles.bulletDot} />
    <Text style={styles.bulletText}>{children}</Text>
  </View>
);

export default function PrivacyPolicyScreen() {
  useFocusStatusBar("dark");
  const insets = useSafeAreaInsets();

  useEffect(() => {
    pushPageView({
      page_name: "Privacy Policy",
      location_id: "privacy_policy",
      source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
    });
  }, []);

  return (
    <SafeAreaView style={styles.container} edges={["top", "left", "right"]}>
      <Stack.Screen options={{ headerShown: false }} />
      <AppHeader title="Privacy Policy" isListing={true} />

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={[
          styles.contentContainer,
          { paddingBottom: Math.max(32, insets.bottom + 24) },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Legal Disclaimer Intro Card */}
        <View style={styles.introCard}>
          <Text style={styles.overline}>Legal Disclaimer</Text>
          <Text style={styles.paragraph}>
            This Privacy Policy is an electronic record in accordance with the Information Technology Act, 2000, the Information Technology (Reasonable Security Practices and Procedures and Sensitive Personal Data or Information) Rules, 2011 (&ldquo;SPDI Rules&rdquo;), and the Digital Personal Data Protection Act, 2023 (&ldquo;DPDP Act&rdquo;). No physical or digital signatures are required.
          </Text>
        </View>

        {/* Policy Sections Card */}
        <View style={styles.card}>
          <Section title="1. Applicability">
            <Text style={styles.paragraph}>
              This Privacy Policy applies to all users (&ldquo;Users&rdquo;) accessing or using the services of Lucira Jewelry through our website (www.lucirajewelry.com), mobile applications, or customer service channels. By using our services, you consent to the practices described herein.
            </Text>
          </Section>

          <Section title="2. Information We Collect">
            <Text style={styles.subHeading}>A. Personal Data</Text>
            <Bullet>Name, phone number, email address</Bullet>
            <Bullet>Billing and shipping address</Bullet>
            <Bullet>IP address, browser and device information</Bullet>

            <Text style={[styles.subHeading, styles.subHeadingSpaced]}>
              B. Sensitive Personal Data (SPD)
            </Text>
            <Bullet>Payment details (card info, UPI ID, etc.)</Bullet>
            <Bullet>Authentication credentials (e.g., passwords)</Bullet>
            <Bullet>Health information voluntarily shared (e.g., for allergy-safe jewelry options)</Bullet>

            <Text style={[styles.paragraph, styles.paragraphSpaced]}>
              Sensitive data is collected only with your prior, clear, and explicit consent through opt-in mechanisms.
            </Text>
          </Section>

          <Section title="3. Purpose of Data Collection">
            <Text style={styles.paragraph}>We collect and process your data to:</Text>
            <Bullet>Fulfill orders and deliver products</Bullet>
            <Bullet>Provide customer support and grievance resolution</Bullet>
            <Bullet>Send marketing materials (with your consent)</Bullet>
            <Bullet>Enhance website functionality and user experience</Bullet>
            <Bullet>Comply with taxation and regulatory obligations</Bullet>
          </Section>

          <Section title="4. Consent and Withdrawal">
            <Text style={styles.paragraph}>
              By using our services, you consent to the collection and use of your data. You may withdraw consent at any time by writing to{" "}
              <Text style={styles.boldText}>support@lucirajewelry.com</Text>. Withdrawal will not affect processing done prior and may impact services provided.
            </Text>
          </Section>

          <Section title="5. Disclosure of Information">
            <Text style={styles.paragraph}>
              We do not share your Sensitive Personal Data with third parties without your prior written consent, except:
            </Text>
            <Bullet>To trusted service providers (e.g., payment gateways, logistics partners)</Bullet>
            <Bullet>To comply with legal or regulatory requests</Bullet>
            <Bullet>To protect Lucira&apos;s rights, property, or user safety</Bullet>
          </Section>

          <Section title="6. Cookies and Tracking">
            <Text style={styles.paragraph}>We use first- and third-party cookies to:</Text>
            <Bullet>Remember preferences</Bullet>
            <Bullet>Facilitate secure transactions</Bullet>
            <Bullet>Provide personalized shopping</Bullet>
            <Bullet>Monitor site performance</Bullet>
            <Text style={[styles.paragraph, styles.paragraphSpaced]}>
              You may disable cookies in your browser settings, though it may affect site functionality.
            </Text>
          </Section>

          <Section title="7. Data Retention">
            <Text style={styles.paragraph}>
              Personal data is retained only as long as needed for the purposes stated or as required by law. Non-personal data may be used for business analytics.
            </Text>
          </Section>

          <Section title="8. Your Rights">
            <Text style={styles.paragraph}>
              Under the DPDP Act and applicable Indian laws, you have the right to:
            </Text>
            <Bullet>Access your personal data</Bullet>
            <Bullet>Request correction or deletion</Bullet>
            <Bullet>Data portability (where applicable)</Bullet>
            <Bullet>Object to or restrict certain processing</Bullet>
            <Bullet>File complaints with the Data Protection Board of India</Bullet>
            <Text style={[styles.paragraph, styles.paragraphSpaced]}>
              To exercise any of the above rights, write to{" "}
              <Text style={styles.boldText}>support@lucirajewelry.com</Text>.
            </Text>
          </Section>

          <Section title="9. Grievance Redressal">
            <Text style={styles.paragraph}>
              We are committed to resolving your privacy concerns.
            </Text>
            <View style={styles.infoBox}>
              <Text style={styles.subHeading}>Grievance Officer</Text>
              <Text style={styles.infoBoxLine}>
                Name: Grievance Officer, Divinecarat Lifestyles Private Limited
              </Text>
              <Text style={styles.infoBoxLine}>Email: support@lucirajewelry.com</Text>
              <Text style={styles.infoBoxLine}>Response Time: Within 30 days</Text>
            </View>
            <Text style={[styles.paragraph, styles.paragraphSpaced]}>
              You may escalate unresolved issues to the Data Protection Board of India.
            </Text>
          </Section>

          <Section title="10. Data Security">
            <Text style={styles.paragraph}>
              We implement industry best practices to secure your data. Security measures include:
            </Text>
            <Bullet>SSL encryption for all transactions</Bullet>
            <Bullet>Two-factor authentication for internal systems</Bullet>
            <Bullet>Regular audits and vulnerability testing</Bullet>
            <Text style={[styles.paragraph, styles.paragraphSpaced]}>
              Despite these, no method of transmission is 100% secure.
            </Text>
          </Section>

          <Section title="11. Children's Data">
            <Text style={styles.paragraph}>
              Our services are not intended for individuals under the age of 18. We do not knowingly collect data from minors.
            </Text>
          </Section>

          <Section title="12. Governing Law & Jurisdiction">
            <Text style={styles.paragraph}>
              This Policy is governed by the laws of India. Disputes shall be resolved through arbitration under the Arbitration and Conciliation Act, 1996. The seat of arbitration shall be Mumbai, India.
            </Text>
          </Section>

          <Section title="13. Force Majeure">
            <Text style={styles.paragraph}>
              Lucira shall not be held liable for any breach caused by unforeseen events including but not limited to natural disasters, cyberattacks, government restrictions, or internet outages.
            </Text>
          </Section>

          <Section title="14. Limitation of Liability">
            <Text style={styles.paragraph}>
              Lucira shall not be liable for indirect, incidental, or consequential damages unless arising from gross negligence or willful misconduct.
            </Text>
          </Section>

          <Section title="15. Review and Updates">
            <Text style={styles.paragraph}>
              This policy is reviewed annually or as required by law. Material changes will be communicated via our website or email.
            </Text>
          </Section>

          <Section title="16. Contact Us" isLast>
            <Text style={styles.paragraph}>For any queries or concerns, write to:</Text>
            <View style={styles.infoBox}>
              <Text style={styles.infoBoxLine}>Email: support@lucirajewelry.com</Text>
              <Text style={styles.infoBoxLine}>Phone: +91 90044 36052</Text>
              <Text style={styles.infoBoxLine}>
                Operated by: Divinecarat Lifestyles Private Limited
              </Text>
            </View>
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
  introCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: BORDER,
  },
  overline: {
    ...CART_TYPE.overline,
    color: CART_INK.brand,
    marginBottom: 8,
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
  subHeading: {
    ...CART_TYPE.label,
    fontWeight: "600",
    color: CART_INK.primary,
    marginBottom: 6,
  },
  subHeadingSpaced: {
    marginTop: 12,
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
  bulletRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    marginTop: 5,
    paddingLeft: 4,
  },
  bulletDot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
    backgroundColor: CART_INK.brand,
    marginTop: Platform.OS === "ios" ? 9 : 8,
  },
  bulletText: {
    ...CART_TYPE.label,
    flex: 1,
    lineHeight: Platform.OS === "ios" ? 22 : 20,
    color: CART_INK.secondary,
  },
  infoBox: {
    marginTop: 10,
    backgroundColor: WARM_TINT,
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: BORDER,
    gap: 4,
  },
  infoBoxLine: {
    ...CART_TYPE.body,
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
