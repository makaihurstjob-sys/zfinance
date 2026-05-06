import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { router, Stack, useSegments } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import React, { useEffect } from "react";
import { GestureHandlerRootView } from "react-native-gesture-handler";

import { theme } from "@/constants/theme";
import { FinanceProvider, useFinance } from "@/state/finance";

SplashScreen.preventAutoHideAsync();

const queryClient = new QueryClient();

const stackBg = { backgroundColor: theme.bg } as const;

function RootLayoutNav() {
  const { hydrated, onboardingComplete } = useFinance();
  const segments = useSegments();

  useEffect(() => {
    if (!hydrated) return;
    const inOnboarding = segments[0] === "onboarding";
    if (!onboardingComplete && !inOnboarding) {
      router.replace("/onboarding");
    }
  }, [hydrated, onboardingComplete, segments]);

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
        options={{ presentation: "modal", title: "Log Bot Performance" }}
      />
      <Stack.Screen name="account/[id]" options={{ title: "Account" }} />
      <Stack.Screen name="chat" options={{ title: "Advisor" }} />
    </Stack>
  );
}

export default function RootLayout() {
  useEffect(() => {
    SplashScreen.hideAsync();
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <FinanceProvider>
        <GestureHandlerRootView style={{ flex: 1, backgroundColor: theme.bg }}>
          <StatusBar style="light" />
          <RootLayoutNav />
        </GestureHandlerRootView>
      </FinanceProvider>
    </QueryClientProvider>
  );
}
