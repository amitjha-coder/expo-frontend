import React, { useEffect, useRef } from 'react';
import { Platform, View, Text, Animated, Easing, Dimensions } from "react-native";
import Svg, { Path } from "react-native-svg";
import { COLORS } from "@/constants/colors";
import { createPdpStyleSheet } from "@/utils/pdpStyles";

const { width: SCREEN_WIDTH } = Dimensions.get('window');

const LuciraStarIcon = () => (
  <Svg width={14} height={14} viewBox="0 0 800 800" fill="none" style={styles.starIcon}>
    <Path
      d="M800 400C669.767 400 400 669.767 400 800C400 669.767 130.233 400 0 400C130.233 400 400 130.233 400 0C400 130.233 669.767 400 800 400Z"
      fill={COLORS.white}
    />
  </Svg>
);

const MarqueeItem = ({ text }) => (
  <View style={styles.item}>
    <Text style={styles.text}>{text}</Text>
    <LuciraStarIcon />
  </View>
);

const LuxuryMarquee = () => {
  const scrollX = useRef(new Animated.Value(0)).current;
  const items = [
    "BIS HALLMARKED",
    "IGI CERTIFIED",
    "LIFETIME EXCHANGE",
    "15 DAY RETURNS",
    "HANDCRAFTED WITH LOVE",
    "SECURE SHIPPING"
  ];

  useEffect(() => {
    const startAnimation = () => {
      scrollX.setValue(0);
      Animated.timing(scrollX, {
        toValue: -SCREEN_WIDTH,
        duration: 20000,
        easing: Easing.linear,
        useNativeDriver: true,
      }).start(() => startAnimation());
    };
    startAnimation();
  }, []);

  return (
    <View style={styles.container}>
      <Animated.View 
        style={[
          styles.marquee,
          { transform: [{ translateX: scrollX }] }
        ]}
      >
        {[...items, ...items].map((item, i) => (
          <MarqueeItem key={i} text={item} />
        ))}
      </Animated.View>
    </View>
  );
};

export default LuxuryMarquee;

const styles = createPdpStyleSheet({
  container: {
    backgroundColor: COLORS.primaryHighlight,
    paddingVertical: Platform.OS === 'ios' ? 16 : 12,
    overflow: 'hidden',
  },
  marquee: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  text: {
    color: COLORS.white,
    fontFamily: "Figtree",
    fontSize: 12,
    fontWeight: "600",
    fontStyle: "italic",
    letterSpacing: 1,
  },
  starIcon: {
    marginLeft: 20,
  },
});
