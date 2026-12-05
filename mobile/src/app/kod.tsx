import { useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, View } from "react-native";
import { Redirect, router, useLocalSearchParams } from "expo-router";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/Button";
import { Text } from "@/components/Text";
import { TextField } from "@/components/TextField";
import { supabase } from "@/lib/supabase";
import { authErrorKey } from "@/lib/authErrors";
import { space, useTheme } from "@/theme";

/** Andra steget i e-postinloggningen: koden från mejlet. */
export default function Code() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { email = "" } = useLocalSearchParams<{ email: string }>();
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState<null | "verify" | "resend">(null);
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null);
  const digits = code.replace(/\D/g, "");

  // Utan e-postadress (t.ex. om appen öppnas direkt på den här skärmen) börjar vi om.
  if (!email) return <Redirect href="/login" />;

  async function verify() {
    if (digits.length < 6) return;
    setBusy("verify");
    setMessage(null);
    const { error } = await supabase.auth.verifyOtp({ email, token: digits, type: "email" });
    setBusy(null);
    // Vid lyckad inloggning byter layouten själv till flikarna.
    if (error) setMessage({ text: t(authErrorKey(error)), error: true });
  }

  async function resend() {
    setBusy("resend");
    setMessage(null);
    const { error } = await supabase.auth.signInWithOtp({ email, options: { shouldCreateUser: true } });
    setBusy(null);
    setMessage(error ? { text: t(authErrorKey(error)), error: true } : { text: t("auth.resent"), error: false });
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.bg }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView contentInsetAdjustmentBehavior="automatic" keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: space.xl, gap: space.xl }}>
        <View style={{ gap: space.sm }}>
          <Text variant="page" accessibilityRole="header">
            {t("auth.codeTitle")}
          </Text>
          <Text muted>{t("auth.codeSent", { email })}</Text>
        </View>
        <TextField
          label={t("auth.codeLabel")}
          value={code}
          onChangeText={(v) => setCode(v.replace(/\D/g, "").slice(0, 10))}
          keyboardType="number-pad"
          textContentType="oneTimeCode"
          autoComplete="one-time-code"
          autoFocus
          maxLength={10}
          onSubmitEditing={verify}
          style={{ fontSize: 24, letterSpacing: 6, textAlign: "center" }}
        />
        <Button title={busy === "verify" ? t("auth.verifying") : t("auth.verify")} loading={busy === "verify"} disabled={!!busy || digits.length < 6} onPress={verify} />
        {message && (
          <Text variant="small" style={{ color: message.error ? colors.danger : colors.brand }} accessibilityLiveRegion="polite">
            {message.text}
          </Text>
        )}
        <View style={{ gap: space.xs }}>
          <Button variant="plain" title={t("auth.resend")} loading={busy === "resend"} disabled={!!busy} onPress={resend} />
          <Button variant="plain" title={t("auth.changeEmail")} disabled={!!busy} onPress={() => (router.canGoBack() ? router.back() : router.replace("/login"))} />
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
