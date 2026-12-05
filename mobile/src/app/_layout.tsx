import "@/i18n";
import { useEffect } from "react";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import * as SystemUI from "expo-system-ui";
import { StatusBar } from "expo-status-bar";
import { useFonts, Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold, Inter_800ExtraBold } from "@expo-google-fonts/inter";
import { AuthProvider, useAuth } from "@/lib/auth";
import { usePushSetup } from "@/lib/usePushSetup";
import { useTheme } from "@/theme";

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  return (
    <AuthProvider>
      <App />
    </AuthProvider>
  );
}

function App() {
  const { colors, isDark } = useTheme();
  const { session, loading } = useAuth();
  usePushSetup(!!session);
  const [loaded, error] = useFonts({ Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold, Inter_800ExtraBold });

  useEffect(() => {
    SystemUI.setBackgroundColorAsync(colors.bg);
  }, [colors.bg]);

  useEffect(() => {
    // Visa appen även om typsnittet inte gick att ladda (systemtypsnittet tar över).
    if ((loaded || error) && !loading) SplashScreen.hideAsync();
  }, [loaded, error, loading]);

  if ((!loaded && !error) || loading) return null;

  return (
    <>
      <StatusBar style={isDark ? "light" : "dark"} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }}>
        {/* Inloggad: flikarna. Utloggad: inloggningen. Byter automatiskt när sessionen ändras. */}
        <Stack.Protected guard={!!session}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="gym/[id]" options={{ headerShown: true, title: "", headerBackButtonDisplayMode: "minimal", headerShadowVisible: false, headerStyle: { backgroundColor: colors.bg }, headerTintColor: colors.text }} />
          <Stack.Screen name="gym/ovning/[id]" options={{ headerShown: true, title: "", headerBackButtonDisplayMode: "minimal", headerShadowVisible: false, headerStyle: { backgroundColor: colors.bg }, headerTintColor: colors.text }} />
          <Stack.Screen name="lopning/[id]" options={{ headerShown: true, title: "", headerBackButtonDisplayMode: "minimal", headerShadowVisible: false, headerStyle: { backgroundColor: colors.bg }, headerTintColor: colors.text }} />
          <Stack.Screen name="mal" options={{ headerShown: true, title: "", headerBackButtonDisplayMode: "minimal", headerShadowVisible: false, headerStyle: { backgroundColor: colors.bg }, headerTintColor: colors.text }} />
          <Stack.Screen name="chatt" options={{ headerShown: true, title: "", headerBackButtonDisplayMode: "minimal", headerShadowVisible: false, headerStyle: { backgroundColor: colors.bg }, headerTintColor: colors.text }} />
          <Stack.Screen name="plan" options={{ headerShown: true, title: "", headerBackButtonDisplayMode: "minimal", headerShadowVisible: false, headerStyle: { backgroundColor: colors.bg }, headerTintColor: colors.text }} />
          <Stack.Screen name="minne" options={{ headerShown: true, title: "", headerBackButtonDisplayMode: "minimal", headerShadowVisible: false, headerStyle: { backgroundColor: colors.bg }, headerTintColor: colors.text }} />
        </Stack.Protected>
        <Stack.Protected guard={!session}>
          <Stack.Screen name="login" />
          <Stack.Screen name="kod" options={{ headerShown: true, title: "", headerTransparent: true, headerBackButtonDisplayMode: "minimal" }} />
        </Stack.Protected>
      </Stack>
    </>
  );
}
