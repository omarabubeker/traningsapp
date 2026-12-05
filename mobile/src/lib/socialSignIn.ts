import { Platform } from "react-native";
import * as AppleAuthentication from "expo-apple-authentication";
import Constants from "expo-constants";
import * as Crypto from "expo-crypto";
import { supabase } from "./supabase";

export type SignInResult = "ok" | "cancelled";

/**
 * Sign in with Apple (bara iOS). Apple får en hashad engångskod (nonce) och Supabase den
 * ohashade, så att token inte kan återanvändas. Namnet skickas bara första gången, så
 * det sparas direkt på användaren.
 */
export async function signInWithApple(): Promise<SignInResult> {
  const rawNonce = Crypto.randomUUID();
  const hashedNonce = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, rawNonce);
  let credential: AppleAuthentication.AppleAuthenticationCredential;
  try {
    credential = await AppleAuthentication.signInAsync({
      requestedScopes: [AppleAuthentication.AppleAuthenticationScope.FULL_NAME, AppleAuthentication.AppleAuthenticationScope.EMAIL],
      nonce: hashedNonce,
    });
  } catch (e) {
    if ((e as { code?: string }).code === "ERR_REQUEST_CANCELED") return "cancelled";
    throw e;
  }
  if (!credential.identityToken) throw new Error("Apple gav ingen token.");
  const { error } = await supabase.auth.signInWithIdToken({ provider: "apple", token: credential.identityToken, nonce: rawNonce });
  if (error) throw error;
  const name = [credential.fullName?.givenName, credential.fullName?.familyName].filter(Boolean).join(" ");
  if (name) await supabase.auth.updateUser({ data: { full_name: name } });
  return "ok";
}

/** Sign in with Apple kräver betalt Apple Developer-konto; se plugins/withAppleSignInSwitch.js. */
const appleEnabled = Constants.expoConfig?.extra?.appleSignIn === true;

export const appleAvailable = () =>
  Platform.OS === "ios" && appleEnabled ? AppleAuthentication.isAvailableAsync() : Promise.resolve(false);

const GOOGLE_IOS = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID;
const GOOGLE_WEB = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID;

/** Google visas bara när klient-id:n finns (se .env). */
export const googleConfigured = !!GOOGLE_WEB && (Platform.OS !== "ios" || !!GOOGLE_IOS);

export async function signInWithGoogle(): Promise<SignInResult> {
  // Laddas först här, så att appen fungerar i bygget även innan Google är inställt.
  const { GoogleSignin, isErrorWithCode, statusCodes } = await import("@react-native-google-signin/google-signin");
  GoogleSignin.configure({ webClientId: GOOGLE_WEB, iosClientId: GOOGLE_IOS });
  try {
    if (Platform.OS === "android") await GoogleSignin.hasPlayServices();
    const res = await GoogleSignin.signIn();
    if (res.type !== "success") return "cancelled";
    if (!res.data.idToken) throw new Error("Google gav ingen token.");
    const { error } = await supabase.auth.signInWithIdToken({ provider: "google", token: res.data.idToken });
    if (error) throw error;
    return "ok";
  } catch (e) {
    if (isErrorWithCode(e) && e.code === statusCodes.SIGN_IN_CANCELLED) return "cancelled";
    throw e;
  }
}
