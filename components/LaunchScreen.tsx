import { LinearGradient } from "expo-linear-gradient";
import React from "react";
import { Image, ImageBackground, StyleSheet, View } from "react-native";

import { theme } from "@/constants/theme";

const launchImage = require("../assets/images/splash-icon.png");

export function LaunchScreen() {
  return (
    <View pointerEvents="none" style={styles.root}>
      <ImageBackground source={launchImage} blurRadius={30} resizeMode="cover" style={styles.wallpaper}>
        <LinearGradient
          colors={["rgba(10,10,15,0.72)", "rgba(10,10,15,0.90)", theme.bg]}
          locations={[0, 0.62, 1]}
          style={StyleSheet.absoluteFill}
        />
        <View style={styles.center}>
          <View style={styles.logoGlow} />
          <Image source={launchImage} resizeMode="contain" style={styles.logo} />
          <View style={styles.loaderTrack}>
            <LinearGradient
              colors={["rgba(198,255,61,0.12)", theme.accent, "rgba(198,255,61,0.12)"]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.loaderFill}
            />
          </View>
        </View>
      </ImageBackground>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: theme.bg,
    zIndex: 999,
  },
  wallpaper: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  center: {
    width: 210,
    height: 210,
    alignItems: "center",
    justifyContent: "center",
  },
  logoGlow: {
    position: "absolute",
    width: 178,
    height: 178,
    borderRadius: 89,
    backgroundColor: "rgba(198,255,61,0.18)",
    shadowColor: theme.accent,
    shadowOpacity: 0.55,
    shadowRadius: 34,
    shadowOffset: { width: 0, height: 0 },
  },
  logo: {
    width: 150,
    height: 150,
  },
  loaderTrack: {
    position: "absolute",
    bottom: 6,
    width: 86,
    height: 3,
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.10)",
    overflow: "hidden",
  },
  loaderFill: {
    width: "100%",
    height: "100%",
    borderRadius: 999,
  },
});
