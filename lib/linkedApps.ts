import { Alert, Linking } from "react-native";

import type { LinkedApp } from "@/types/finance";

export const LINKED_APP_PRESETS: LinkedApp[] = [
  { name: "PayPal", appUrl: "paypal://", webUrl: "https://www.paypal.com/myaccount/summary" },
  { name: "Citi", appUrl: "citi://", webUrl: "https://online.citi.com/" },
  { name: "Capital One", appUrl: "capitalone://", webUrl: "https://verified.capitalone.com/auth/signin" },
  { name: "Chase", appUrl: "chase://", webUrl: "https://secure.chase.com/web/auth/dashboard" },
  { name: "Amex", appUrl: "amex://", webUrl: "https://global.americanexpress.com/dashboard" },
  { name: "Fidelity", appUrl: "fidelity://", webUrl: "https://digital.fidelity.com/ftgw/digital/portfolio/summary" },
  { name: "Coinbase", appUrl: "coinbase://", webUrl: "https://www.coinbase.com/accounts" },
  { name: "Robinhood", appUrl: "robinhood://", webUrl: "https://robinhood.com/account" },
];

export function normalizeAppUrl(url: string): string {
  const trimmed = url.trim();
  if (!trimmed) return "";
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(trimmed)) return trimmed;
  if (/^[a-z][a-z0-9+.-]*:$/i.test(trimmed)) return `${trimmed}//`;
  return trimmed;
}

export function normalizeWebUrl(url: string): string {
  const trimmed = url.trim();
  if (!trimmed) return "";
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

export function makeLinkedApp(name: string, appUrl: string, webUrl?: string): LinkedApp | undefined {
  const normalizedAppUrl = normalizeAppUrl(appUrl);
  const normalizedWebUrl = normalizeWebUrl(webUrl ?? "");
  const normalizedName = name.trim();
  if (!normalizedAppUrl && !normalizedWebUrl) return undefined;
  return {
    name: normalizedName || "Open App",
    appUrl: normalizedAppUrl || undefined,
    webUrl: normalizedWebUrl || undefined,
  };
}

export async function openLinkedApp(linkedApp: LinkedApp | undefined): Promise<void> {
  const name = linkedApp?.name ?? "this account";
  const appUrl = linkedApp?.appUrl ?? linkedApp?.url;
  const webUrl = linkedApp?.webUrl;
  if (!appUrl && !webUrl) return;
  try {
    if (appUrl) {
      await Linking.openURL(appUrl);
      return;
    }
    if (webUrl) {
      await Linking.openURL(webUrl);
      return;
    }
  } catch (e) {
    console.warn("[linked-app] app link failed", e);
    if (webUrl) {
      try {
        await Linking.openURL(webUrl);
        return;
      } catch (fallbackError) {
        console.warn("[linked-app] web fallback failed", fallbackError);
      }
    }
    Alert.alert("Could not open app", `Check the app shortcut for ${name}.`);
  }
}
