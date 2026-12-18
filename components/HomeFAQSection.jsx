import React, { useState } from "react";
import { View, Text, StyleSheet, Pressable, LayoutAnimation, Platform, UIManager } from "react-native";
import { COLORS, SIZES } from "@/constants/colors";
import { Feather } from "@expo/vector-icons";
import { pushPromoClick } from "@/lib/analytics";

// setLayoutAnimationEnabledExperimental is a no-op in the new architecture

const FAQ_ITEMS = [
  {
    id: "faq_item_fk8RVR",
    question: "What is a Lab Grown Diamond?",
    answer: "Lab Grown Diamonds are Real Diamonds, identical to natural ones in chemical, physical, and optical properties, with only one key difference: their origin. While Natural Diamonds form deep within the Earth over billions of years, Lab Grown Diamonds are created in controlled environments using advanced technology. They offer the same brilliance and durability including the same hardness and resistance to scratches or damage at up to 85% less cost."
  },
  {
    id: "faq_item_hJTL6Q",
    question: "How long does delivery take?",
    answer: "All orders are typically shipped within 8–10 business days, while customized products take up to 15 working days. Tracking details are shared with you the moment your order is dispatched."
  },
  {
    id: "faq_item_VVFQNn",
    question: "Which manufacturing process does Lucira Jewelry use?",
    answer: "We use the CVD (Chemical Vapor Deposition) method, where a tiny carbon seed grows into a diamond inside a controlled chamber, resulting in a diamond that's completely identical to a mined one, but created above ground with zero environmental disruption."
  },
  {
    id: "faq_item_ncbnNG",
    question: "How much does a 1 carat Natural Diamond cost compared to a Lab Grown Diamond?",
    answer: "A 1-carat diamond with EF color and VVS1 clarity can cost between ₹10 to 13 lakhs if it's Natural, while the same quality in a Lab Grown Diamond is priced around ₹35,000 to ₹50,000. That's up to 95% more affordable with absolutely no compromise on quality, brilliance or beauty."
  },
  {
    id: "faq_item_3bCqxT",
    question: "What is your return and exchange policy?",
    answer: "We offer 15-days easy returns and exchanges for unworn items with original tags and certificates. Custom or engraved jewelry are only applicable for lifetime exchange and buyback."
  },
  {
    id: "faq_item_UUYJpx",
    question: "How can I trust that your diamonds are real?",
    answer: "All Lucira Jewelry diamonds are independently certified, tested, and accompanied by a grading report from IGI, SGl, GIA and BIS hallmark. You'll receive full transparency with every purchase."
  },
  {
    id: "faq_item_GU9qGy",
    question: "Can I speak to someone before buying?",
    answer: "Of course. You can book a video call, chat with us online, or message us on WhatsApp. Our diamond experts are happy to guide you every step of the way."
  },
  {
    id: "faq_item_CFeAUB",
    question: "Do you offer customization or engraving?",
    answer: "Yes! We love personal touches. You can engrave names, dates or messages, and even customize the diamond shape, size, setting, or band."
  },
  {
    id: "faq_item_ERB3Hp",
    question: "Do you offer lifetime exchange or buyback on jewelry?",
    answer: "We offer a 100% Lifetime Exchange policy on both gold/platinum and diamond, allowing you to exchange or upgrade your jewellery anytime.\n\nOur Lifetime Buyback option lets you sell your diamond jewellery back to us whenever you choose. For diamonds, 10% will be deducted from the Lifetime Exchange value at the time of buyback.\n\nFor complete details on our policies, please visit our official website or reach out to our customer care team."
  }
];

export default function HomeFAQSection() {
  const [openIndex, setOpenIndex] = useState(0);

  const toggleFAQ = (index) => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    const willOpen = openIndex !== index;
    if (willOpen) {
      const item = FAQ_ITEMS[index];
      pushPromoClick({
        creative_name: "Home FAQ Accordion",
        promo_id: item?.id || `faq_${index + 1}`,
        promo_name: item?.question || "FAQ Item",
        promo_position: `Position ${index + 1}`,
        location_id: "homepage",
        source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
      });
    }
    setOpenIndex(openIndex === index ? -1 : index);
  };

  return (
    <View style={styles.container}>
      <Text role="heading" aria-level={2} style={styles.title}>Your Questions Answered</Text>
      
      <View style={styles.faqList}>
        {FAQ_ITEMS.map((faq, index) => {
          const isOpen = openIndex === index;
          return (
            <View key={faq.id} style={styles.faqItem}>
              <Pressable 
                style={styles.questionRow} 
                onPress={() => toggleFAQ(index)}
              >
                <Text style={styles.questionText}>{faq.question}</Text>
                <Text style={styles.icon}>{isOpen ? "-" : "+"}</Text>
              </Pressable>
              
              {isOpen && (
                <View style={styles.answerContainer}>
                  <Text style={styles.answerText}>{faq.answer}</Text>
                </View>
              )}
            </View>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 16,
    paddingVertical: 32,
    backgroundColor: "#f9fafb", // gray-50
    marginTop: 20,
  },
  title: {
    fontFamily: SIZES.headingFont,
    fontSize: 24,
    lineHeight: 32,
    fontWeight: SIZES.sectionWeight,
    color: "#270F05",
    marginBottom: 24,
    textTransform: "capitalize",
  },
  faqList: {
    width: "100%",
  },
  faqItem: {
    borderBottomWidth: 1,
    borderBottomColor: "#e5e7eb", // gray-200
  },
  questionRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: Platform.OS === 'ios' ? 24 : 20,
  },
  questionText: {
    flex: 1,
    fontSize: 16,
    fontWeight: "600",
    color: "#1f2937", // gray-800
    paddingRight: 16,
  },
  icon: {
    fontSize: 24,
    color: "#4b5563", // gray-600
    fontWeight: "300",
  },
  answerContainer: {
    paddingBottom: 20,
    overflow: "hidden",
  },
  answerText: {
    fontSize: 14,
    lineHeight: 22,
    color: "#4b5563", // gray-600
  }
});
