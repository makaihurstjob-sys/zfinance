import React from "react";
import { View, StyleSheet, type ViewStyle, type StyleProp } from "react-native";
import { LinearGradient } from "expo-linear-gradient";

import { theme } from "@/constants/theme";

type Props = {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  glow?: boolean;
  padded?: boolean;
};

export function Card({ children, style, glow, padded = true }: Props) {
  return (
    <View style={[styles.wrap, padded && styles.padded, style]}>
      <LinearGradient
        colors={glow ? ["#1F1F2A", "#13131A"] : ["#17171F", "#101017"]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    borderRadius: 22,
    overflow: "hidden",
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: theme.border,
  },
  padded: {
    padding: 18,
  },
});
