import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import * as Notifications from "expo-notifications";
import { router, Stack, useSegments } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import React, { useEffect, useRef, useState } from "react";
import { Animated, StyleSheet } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";

import { LaunchScreen } from "@/components/LaunchScreen";
import { theme } from "@/constants/theme";
import { getNotificationSettings, syncDueDateNotifications } from "@/lib/notifications";
import { FinanceProvider, useFinance } from "@/state/finance";

SplashScreen.preventAutoHideAsync().catch(() => {});

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

const queryClient = new QueryClient();

const stackBg = { backgroundColor: theme.bg } as const;

function RootLayoutNav() {
  const { hydrated, onboardingComplete, accounts } = useFinance();
  const segments = useSegments();

  useEffect(() => {
    if (!hydrated) return;
    const inOnboarding = segments[0] === "onboarding";
    if (!onboardingComplete && !inOnboarding) {
      router.replace("/onboarding");
    }
  }, [hydrated, onboardingComplete, segments]);

  useEffect(() => {
    if (!hydrated) return;
    getNotificationSettings()
      .then((settings) => {
        if (!settings.enabled) return undefined;
        return syncDueDateNotifications(accounts, settings);
      })
      .catch((error) => console.warn("[notifications] sync failed", error));
  }, [accounts, hydrated]);

  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: theme.bg },
        headerTintColor: theme.text,
        headerTitleStyle: { color: theme.text, fontWeight: "600" },
        headerShadowVisible: false,
        contentStyle: stackBg,
        headerBackTitle: "Back",
      }}
    >
      <Stack.Screen name="onboarding" options={{ headerShown: false }} />
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen
        name="add-account"
        options={{ presentation: "modal", title: "Add Account" }}
      />
      <Stack.Screen
        name="quick-update"
        options={{ presentation: "modal", title: "Update Balances" }}
      />
      <Stack.Screen
        name="add-bill"
        options={{ presentation: "modal", title: "Add Bill" }}
      />
      <Stack.Screen
        name="add-bot-entry"
        options={{ presentation: "modal", title: "Log Trading Equity" }}
      />
      <Stack.Screen
        name="add-receivable"
        options={{ presentation: "modal", title: "Money Owed" }}
      />
      <Stack.Screen
        name="add-work-block"
        options={{ presentation: "modal", title: "Plan Work Block" }}
      />
      <Stack.Screen name="opportunities" options={{ title: "Opportunity Coach" }} />
      <Stack.Screen name="notifications" options={{ title: "Reminders" }} />
      <Stack.Screen name="account/[id]" options={{ title: "Account" }} />
      <Stack.Screen name="chat" options={{ title: "Advisor" }} />
    </Stack>
  );
}

function AppShell() {
  const { hydrated } = useFinance();
  const [showLaunch, setShowLaunch] = useState<boolean>(true);
  const launchOpacity = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    const timer = setTimeout(() => {
      SplashScreen.hideAsync().catch(() => {});
    }, 80);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    const timer = setTimeout(() => {
      Animated.timing(launchOpacity, {
        toValue: 0,
        duration: 420,
        useNativeDriver: true,
      }).start(() => setShowLaunch(false));
    }, 650);
    return () => clearTimeout(timer);
  }, [hydrated, launchOpacity]);

  return (
    <>
      <StatusBar style="light" />
      <RootLayoutNav />
      {showLaunch && (
        <Animated.View style={[styles.launchOverlay, { opacity: launchOpacity }]}>
          <LaunchScreen />
        </Animated.View>
      )}
    </>
  );
}

export default function RootLayout() {
  return (
    <QueryClientProvider client={queryClient}>
      <FinanceProvider>
        <GestureHandlerRootView style={{ flex: 1, backgroundColor: theme.bg }}>
          <AppShell />
        </GestureHandlerRootView>
      </FinanceProvider>
    </QueryClientProvider>
  );
}

const styles = StyleSheet.create({
  launchOverlay: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 999,
  },
});
