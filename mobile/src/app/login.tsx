import { useEffect, useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, View } from "react-native";
import { router } from "expo-router";
import { useTranslation } from "react-i18next";
import * as AppleAuthentication from "expo-apple-authentication";
import { Button } from "@/components/Button";
import { Text } from "@/components/Text";
import { TextField } from "@/components/TextField";
import { supabase } from "@/lib/supabase";
import { authErrorKey } from "@/lib/authErrors";
import { appleAvailable, googleConfigured, signInWithApple, signInWithGoogle } from "@/lib/socialSignIn";
import { radius, space, useTheme } from "@/theme";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Inloggning: e-postkod, Sign in with Apple (iOS) och Google (när den är inställd). */
export default function Login() {
  const { t } = useTranslation();
  const { colors, isDark } = useTheme();
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState<null | "email" | "apple" | "google">(null);
  const [error, setError] = useState<string | null>(null);
  const [apple, setApple] = useState(false);

  useEffect(() => {
    appleAvailable().then(setApple);
  }, []);

  async function sendCode() {
    const address = email.trim().toLowerCase();
    if (!EMAIL.test(address)) return setError(t("auth.badEmail"));
    setBusy("email");
    setError(null);
    const { error } = await supabase.auth.signInWithOtp({ email: address, options: { shouldCreateUser: true } });
    setBusy(null);
    if (error) return setError(t(authErrorKey(error)));
    router.push({ pathname: "/kod", params: { email: address } });
  }

  async function social(kind: "apple" | "google") {
    setBusy(kind);
    setError(null);
    try {
      await (kind === "apple" ? signInWithApple() : signInWithGoogle());
      // Vid lyckad inloggning byter layouten själv till flikarna.
    } catch (e) {
      setError(t(authErrorKey(e)));
    } finally {
      setBusy(null);
    }
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.bg }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ flexGrow: 1, justifyContent: "center", padding: space.xl, gap: space.xl }}
      >
        <View style={{ gap: space.sm }}>
          <View style={{ width: 56, height: 56, borderRadius: 18, borderCurve: "continuous", backgroundColor: colors.primary, marginBottom: space.sm }} />
          <Text variant="page" accessibilityRole="header">
            {t("auth.title")}
          </Text>
          <Text muted>{t("auth.tagline")}</Text>
        </View>

        <View style={{ gap: space.md }}>
          <TextField
            label={t("auth.emailLabel")}
            placeholder={t("auth.emailPlaceholder")}
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="email"
            textContentType="emailAddress"
            returnKeyType="send"
            onSubmitEditing={sendCode}
          />
          <Button title={busy === "email" ? t("auth.sending") : t("auth.sendCode")} loading={busy === "email"} disabled={!!busy || !email.trim()} onPress={sendCode} />
        </View>

        {(apple || googleConfigured) && (
          <View style={{ gap: space.md }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: space.md }}>
              <View style={{ flex: 1, height: 1, backgroundColor: colors.line }} />
              <Text variant="small" muted>
                {t("auth.or")}
              </Text>
              <View style={{ flex: 1, height: 1, backgroundColor: colors.line }} />
            </View>
            {apple && (
              <AppleAuthentication.AppleAuthenticationButton
                buttonType={AppleAuthentication.AppleAuthenticationButtonType.CONTINUE}
                buttonStyle={isDark ? AppleAuthentication.AppleAuthenticationButtonStyle.WHITE : AppleAuthentication.AppleAuthenticationButtonStyle.BLACK}
                cornerRadius={radius.pill}
                style={{ height: 50, opacity: busy ? 0.5 : 1 }}
                onPress={() => !busy && social("apple")}
              />
            )}
            {googleConfigured && <Button variant="secondary" title={t("auth.google")} loading={busy === "google"} disabled={!!busy} onPress={() => social("google")} />}
          </View>
        )}

        {error && (
          <Text variant="small" style={{ color: colors.danger }} accessibilityLiveRegion="polite">
            {error}
          </Text>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
