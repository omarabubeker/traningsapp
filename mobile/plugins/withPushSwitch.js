// Strömbrytare för push på iOS. expo-notifications lägger alltid till "aps-environment",
// men ett gratis Personal Team i Xcode kan inte signera appen med den. Med { enabled: false }
// tas den bort, så att appen går att bygga utan betalt Apple Developer-konto.
// Slå på (enabled: true) när kontot finns – då fungerar push direkt.
const { withEntitlementsPlist } = require("expo/config-plugins");

module.exports = function withPushSwitch(config, { enabled = false } = {}) {
  config.extra = { ...config.extra, push: !!enabled };
  return withEntitlementsPlist(config, (c) => {
    if (!enabled) delete c.modResults["aps-environment"];
    return c;
  });
};
