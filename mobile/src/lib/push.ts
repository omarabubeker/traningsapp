// Pushnotiser i appen. Servern skickar via Expos pushtjänst (src/lib/push.ts på webbsidan).
// Avslaget tills appen byggs med ett betalt Apple Developer-konto: se plugins/withPushSwitch.js.
import { Platform } from "react-native";
import Constants from "expo-constants";
import * as Notifications from "expo-notifications";
import { supabase } from "./supabase";

const projectId: string | undefined = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;

/** Push är påslaget i bygget och appen är kopplad till ett Expo-projekt. */
export const pushEnabled = () => Constants.expoConfig?.extra?.push === true && !!projectId;

// Notiser som kommer medan appen är öppen visas som banner.
Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
});

export type PushState = "off" | "on" | "denied" | "unavailable";

export async function pushState(): Promise<PushState> {
  if (!pushEnabled()) return "unavailable";
  const p = await Notifications.getPermissionsAsync();
  return p.granted ? "on" : p.canAskAgain ? "off" : "denied";
}

let lastToken: string | null = null;

/** Hämtar telefonens pushadress och sparar den för den inloggade. `ask` visar iOS-frågan om den inte besvarats. */
export async function registerPush(ask = false): Promise<PushState> {
  if (!pushEnabled()) return "unavailable";
  let p = await Notifications.getPermissionsAsync();
  if (!p.granted && ask && p.canAskAgain) p = await Notifications.requestPermissionsAsync();
  if (!p.granted) return p.canAskAgain ? "off" : "denied";
  const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId });
  const { error } = await supabase.rpc("register_push_token", { p_token: token, p_platform: Platform.OS === "ios" ? "ios" : "android" });
  if (error) throw error;
  lastToken = token;
  return "on";
}

/** Vid utloggning: telefonen ska inte längre få notiser för kontot. */
export async function unregisterPush() {
  if (!lastToken) return;
  await supabase.from("push_tokens").delete().eq("token", lastToken);
  lastToken = null;
}
