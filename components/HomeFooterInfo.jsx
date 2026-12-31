import React from "react";
import { View, Text, StyleSheet, Pressable, Linking } from "react-native";
import { Feather } from "@expo/vector-icons";
import { trackContactUsClicked } from "@/lib/analytics";

const STORES = [
  {
    name: "Head Office",
    phone: "+919004436052",
    phoneLink: "tel:+919004436052",
    email: "care@lucirajewelry.com",
    emailLink: "mailto:care@lucirajewelry.com",
    address: "Office: 1402-2, Dlh Park, 14th Floor, Swami Vivekanand Rd, Mumbai, Maharashtra 400062",
    mapLink: "https://www.google.com/maps/place/Lucira+Jewelry+%7C+Jewellery+Store+in+Mumbai/data=!4m2!3m1!1s0x0:0x268fe0bb8a89f9bb?sa=X&ved=1t:2428&hl=en-GB&ictx=111"
  },
  {
    name: "Borivali Store",
    phone: "+918433667238",
    phoneLink: "tel:+918433667238",
    email: "lcmbombor@lucirajewelry.com",
    emailLink: "mailto:lcmbombor@lucirajewelry.com",
    address: "Sky City Mall, S-40, 2nd Floor, Western Express Hwy, Borivali East, Mumbai - 400066",
    mapLink: "https://www.google.com/maps/place/Lucira+Jewelry+%7C+Jewelry+Store+in+Borivali+Mumbai/@19.2226624,72.8617494,621m/data=!3m2!1e3!4b1!4m6!3m5!1s0x3be7b13efc944429:0x8e0b915ac78ac1!8m2!3d19.2226574!4d72.8643243!16s%2Fg%2F11ytqp4xsk?hl=en&entry=ttu&g_ep=EgoyMDI1MTIwOS4wIKXMDSoASAFQAw%3D%3D"
  },
  {
    name: "Chembur Store",
    phone: "+91 9004402038",
    phoneLink: "tel:+919004402038",
    email: "lcsbomchb@lucirajewelry.com",
    emailLink: "mailto:lcsbomchb@lucirajewelry.com",
    address: "Shop No. 3 Ground Floor, 487, Geraldine CHS LTD, Central Ave Rd, Chembur, Mumbai, Maharashtra - 400071",
    mapLink: "https://www.google.com/maps/place/Lucira+Jewelry+%7C+Jewellery+Store+in+Chembur+Mumbai/@19.0576005,72.898121,17z/data=!3m1!4b1!4m6!3m5!1s0x3be7c782f7511b79:0xaa877f3bbd754bfc!8m2!3d19.0575954!4d72.9006959!16s%2Fg%2F11xtgz09vw?coh=277534&entry=tts&g_ep=EgoyMDI1MTIwOS4wIPu8ASoKLDEwMDc5MjA3MUgBUAM%3D&skid=24407d76-c38a-4e0f-9635-b44cee4c4b31"
  },
  {
    name: "Pune Store",
    phone: "+91 8433667236",
    phoneLink: "tel:+918433667236",
    email: "lcspnqjmr@lucirajewelry.com",
    emailLink: "mailto:lcspnqjmr@lucirajewelry.com",
    address: "Shop no. 3,4, Balgandharv Chowk, Sai Square, 5 & 6, Jangali Maharaj Rd, Pune, Maharashtra - 411005",
    mapLink: "https://www.google.com/maps/place/Lucira+Jewelry+%7C+Jewellery+Store+in+JM+Road+Pune/@18.5233058,73.8452878,17z/data=!3m1!4b1!4m6!3m5!1s0x3bc2c1929b1639f7:0x7d0f5ff74de52a8d!8m2!3d18.5233007!4d73.8478627!16s%2Fg%2F11ylpdz9dm?coh=277534&entry=tts&g_ep=EgoyMDI1MTIwOS4wIPu8ASoKLDEwMDc5MjA3MUgBUAM%3D&skid=daaa869f-0b7a-43cd-bcdf-3c35f206de47"
  },
  {
    name: "Noida Store",
    phone: "+91 8657392887",
    phoneLink: "tel:+918657392887",
    email: "lcnois18@lucirajewelry.com",
    emailLink: "mailto:lcnois18@lucirajewelry.com",
    address: "SCO-17, Wave One Courtyard, Sector 18, Gautam Buddha Nagar, Noida, Uttar Pradesh: 201301",
    mapLink: null
  }
];

const SEO_CONTENT = [
  {
    title: "Lucira Jewelry - Shop Certified Lab Grown Diamond Jewelry Online",
    desc: "Founded with a mission to transform the world of diamonds, Lucira is your go-to destination for lab-grown jewelry. We bring conscious luxury to life, blending timeless elegance with ethical innovation. Explore our curated collection of rings, earrings, pendants, bracelets, and necklaces, each piece crafted for brilliance, beauty, and responsibility."
  },
  {
    title: "India’s Trusted Lab Grown Diamond Brand",
    desc: "Lucira Jewelry is proud to be one of India’s leading companies in Lab Grown Diamonds. Whether it’s a gift, a milestone, or a personal treat, our certified and conflict-free diamonds offer complete peace of mind. Plus, enjoy the freedom to exchange or upgrade anytime because your style deserves to evolve with you."
  },
  {
    title: "Seamless Online Jewelry Shopping",
    desc: "Your shopping experience with Lucira Jewelry is designed for simplicity. Use smart filters to browse by diamond shape, metal color, carat weight, price, or setting style, making your decision effortless and tailored to your preferences."
  },
  {
    title: "Certified & Ethical Jewelry",
    desc: "Every piece from Lucira Jewelry comes with an IGI Certification, ensuring authenticity, quality, and peace of mind. With 100% ethically created Lab Grown Diamonds, we promise sustainability without compromising, no mining, no conflict, just pure brilliance."
  },
  {
    title: "Crafted to Last, Designed to Shine",
    desc: "Every design at Lucira Jewelry is thoughtfully made to celebrate your everyday as well as extravagant moments and milestones. With timeless aesthetics and expert craftsmanship, our jewelry isn’t just beautiful, it’s made to be cherished for all the years to come."
  }
];

export default function HomeFooterInfo() {
  const handlePress = async (url) => {
    if (url) {
      if (String(url).startsWith("tel:")) trackContactUsClicked("Call");
      else if (String(url).startsWith("mailto:")) trackContactUsClicked("Email");
      const supported = await Linking.canOpenURL(url);
      if (supported) {
        await Linking.openURL(url);
      }
    }
  };

  return (
    <View style={styles.container}>
      {/* Stores Section (Removed as requested) */}
      {/* <View style={styles.storesSection}>
        <Text style={styles.mainTitle}>LUCIRA'S EXPERIENCE STORES</Text>
        
        {STORES.map((store, index) => (
          <View key={index} style={styles.storeItem}>
            <Text style={styles.storeName}>{store.name.toUpperCase()}</Text>
            
            <View style={styles.infoRow}>
              <Feather name="phone" size={14} color="#5a413f" style={styles.icon} />
              <Pressable onPress={() => handlePress(store.phoneLink)}>
                <Text style={styles.linkText}>{store.phone}</Text>
              </Pressable>
            </View>

            <View style={styles.infoRow}>
              <Feather name="mail" size={14} color="#5a413f" style={styles.icon} />
              <Pressable onPress={() => handlePress(store.emailLink)}>
                <Text style={styles.linkText}>{store.email}</Text>
              </Pressable>
            </View>

            <View style={styles.infoRow}>
              <Feather name="map-pin" size={14} color="#5a413f" style={styles.icon} />
              <Pressable onPress={() => handlePress(store.mapLink)} disabled={!store.mapLink}>
                <Text style={styles.addressText}>{store.address}</Text>
              </Pressable>
            </View>
          </View>
        ))}
      </View> */}


      {/* SEO Content Section */}
      <View style={styles.seoSection}>
        {SEO_CONTENT.map((item, index) => (
          <View key={index} style={styles.seoItem}>
            <Text style={styles.seoTitle}>{item.title}</Text>
            <Text style={styles.seoDesc}>{item.desc}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: "#fff",
    paddingHorizontal: 16,
    paddingTop: 48,
    paddingBottom: 24,
    borderTopWidth: 1,
    borderTopColor: "#f4f4f5", // zinc-100
  },
  storesSection: {
    marginBottom: 32,
  },
  mainTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#18181b", // zinc-900
    marginBottom: 24,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#f4f4f5",
    letterSpacing: 0.5,
  },
  storeItem: {
    marginBottom: 32,
  },
  storeName: {
    fontSize: 14,
    fontWeight: "700",
    color: "#27272a", // zinc-800
    marginBottom: 16,
    letterSpacing: 0.5,
  },
  infoRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    marginBottom: 16,
  },
  icon: {
    marginTop: 2,
    marginRight: 12,
    opacity: 0.8,
  },
  linkText: {
    fontSize: 14,
    color: "#52525b", // zinc-600
    fontWeight: "500",
  },
  addressText: {
    fontSize: 14,
    color: "#52525b",
    lineHeight: 22,
    flexShrink: 1,
    paddingRight: 16,
  },
  seoSection: {
    borderTopWidth: 1,
    borderTopColor: "#f4f4f5",
    paddingTop: 24,
  },
  seoItem: {
    marginBottom: 16,
  },
  seoTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: "#18181b",
    marginBottom: 8,
  },
  seoDesc: {
    fontSize: 12,
    lineHeight: 20,
    color: "#52525b",
  }
});
