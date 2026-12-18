import React, { useState } from 'react';
import { View, Text, StyleSheet, Pressable, LayoutAnimation, Platform, UIManager } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from "@/constants/colors";

// if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
//   UIManager.setLayoutAnimationEnabledExperimental(true);
// }

const faqs = [
  {
    question: "Are Lucira diamonds certified and graded?",
    answer: "Yes. Every Lucira diamond is certified and graded for cut, clarity, colour, and quality. Each diamond comes with an internationally recognised certificate from IGI or SGL, ensuring complete authenticity and transparency."
  },
  {
    question: "Do you offer a lifetime exchange policy and how much value will I receive?",
    answer: "Yes. You can exchange your Lucira jewellery anytime and receive 100% of the metal (gold or platinum) value and 100% of the diamond value, calculated at current market rates."
  },
  {
    question: "Do you offer a buyback option and how much value will I receive?",
    answer: "Yes. Lucira offers a fair and transparent buyback policy where you receive 90% of the metal (gold or platinum) value and 90% of the diamond value, calculated at current market rates."
  },
  {
    question: "Will a lab-grown diamond test as real?",
    answer: "Yes. Lab-grown diamonds pass standard diamond testing methods just like natural diamonds."
  },
  {
    question: "Are lab-grown diamonds suitable for everyday wear?",
    answer: "Yes. They are as hard and durable as natural diamonds, making them perfect for daily wear."
  }
];

const FAQItem = ({ faq, isOpen, onPress }) => (
  <View style={styles.itemContainer}>
    <Pressable style={styles.header} onPress={onPress}>
      <Text style={styles.question}>{faq.question}</Text>
      <Text style={styles.iconText}>{isOpen ? "-" : "+"}</Text>
    </Pressable>
    {isOpen && (
      <View style={styles.content}>
        <Text style={styles.answer}>{faq.answer}</Text>
      </View>
    )}
  </View>
);

const FAQSection = () => {
  const [openIndex, setOpenIndex] = useState(null);

  const toggle = (index) => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setOpenIndex(openIndex === index ? null : index);
  };

  return (
    <View style={styles.container}>
      <Text style={styles.mainHeading}>Your Questions Answered</Text>
      <View style={styles.accordionList}>
        {faqs.map((faq, index) => (
          <FAQItem 
            key={index} 
            faq={faq} 
            isOpen={openIndex === index} 
            onPress={() => toggle(index)} 
          />
        ))}
      </View>
    </View>
  );
};

export default FAQSection;

const styles = StyleSheet.create({
  container: {
    backgroundColor: COLORS.white,
    paddingVertical: Platform.OS === 'ios' ? 28 : 24,
    paddingHorizontal: 16,
  },
  mainHeading: {
    fontSize: 24,
    fontWeight: '700',
    color: COLORS.black,
    marginBottom: 20,
    textAlign: 'left',
  },
  accordionList: {
    borderTopWidth: 1,
    borderTopColor: COLORS.gray200,
  },
  itemContainer: {
    borderBottomWidth: 1,
    borderBottomColor: COLORS.gray200,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: Platform.OS === 'ios' ? 22 : 18,
  },
  question: {
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.black,
    flex: 1,
    paddingRight: 16,
  },
  iconText: {
    fontSize: 20,
    fontWeight: '400',
    color: COLORS.black,
  },
  content: {
    paddingBottom: 20,
    paddingRight: 16,
  },
  answer: {
    fontSize: 14,
    lineHeight: 24,
    color: COLORS.gray700,
  }
});
