// Strömbrytare för Sign in with Apple på iOS. expo-apple-authentication lägger alltid till
// "com.apple.developer.applesignin", men ett gratis Personal Team i Xcode kan inte signera appen
// med den. Med { enabled: false } tas den bort och knappen på inloggningen döljs (se
// src/lib/socialSignIn.ts). Slå på (enabled: true) när ett betalt Apple Developer-konto finns.
// Måste stå först bland pluginerna i app.json, så att borttagningen körs sist.
const { withEntitlementsPlist } = require("expo/config-plugins");

module.exports = function withAppleSignInSwitch(config, { enabled = false } = {}) {
  config.extra = { ...config.extra, appleSignIn: !!enabled };
  return withEntitlementsPlist(config, (c) => {
    if (!enabled) delete c.modResults["com.apple.developer.applesignin"];
    return c;
  });
};
