import type { ConfigContext, ExpoConfig } from "expo/config";

// Bygger vidare på app.json. Google-inloggningens plugin behöver iOS-klientens id, så den
// läggs bara till när EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID finns (se .env och README).
export default ({ config }: ConfigContext): ExpoConfig => {
  const iosClientId = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID;
  const plugins = [...(config.plugins ?? [])];
  if (iosClientId) {
    const iosUrlScheme = `com.googleusercontent.apps.${iosClientId.replace(/\.apps\.googleusercontent\.com$/, "")}`;
    plugins.push(["@react-native-google-signin/google-signin", { iosUrlScheme }]);
  }
  return { ...(config as ExpoConfig), plugins };
};
