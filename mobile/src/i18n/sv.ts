// Svenska är grundspråket. Alla texter i appen ska ligga här (och i en.ts), aldrig direkt i komponenter.
export const sv = {
  tabs: {
    home: "Översikt",
    run: "Löpning",
    gym: "Gym",
    coach: "Coach",
    profile: "Profil",
  },
  home: {
    title: "Översikt",
    hello: "Hej!",
    intro: "Här kommer veckans ringar, dagens pass och din svit.",
    sharedDemo: "Tempo 5 km på 27:30",
  },
  run: {
    title: "Löpning",
    intro: "Här kommer dina löppass från Apple Hälsa.",
  },
  gym: {
    title: "Gym",
    intro: "Här kommer gymloggen.",
  },
  coach: {
    title: "Coach",
    intro: "Här kommer coachen och veckoplanen.",
  },
  profile: {
    title: "Profil",
    intro: "Här kommer dina inställningar.",
    language: "Språk",
  },
  auth: {
    title: "Träning",
    tagline: "Löpning, gym och en coach som hänger med.",
    emailLabel: "E-post",
    emailPlaceholder: "du@exempel.se",
    sendCode: "Skicka kod",
    sending: "Skickar…",
    or: "eller",
    google: "Fortsätt med Google",
    codeTitle: "Ange koden",
    codeSent: "Vi har skickat en kod till {{email}}. Den gäller i en timme.",
    codeLabel: "Kod",
    verify: "Logga in",
    verifying: "Loggar in…",
    resend: "Skicka en ny kod",
    resent: "En ny kod är skickad.",
    changeEmail: "Byt e-postadress",
    badEmail: "Skriv en giltig e-postadress.",
    badCode: "Koden stämmer inte eller har gått ut. Försök igen eller skicka en ny.",
    tooMany: "För många försök. Vänta en stund och försök igen.",
    failed: "Det gick inte att logga in. Försök igen om en stund.",
    signOut: "Logga ut",
    signedInAs: "Inloggad som {{email}}",
  },
  common: {
    comingSoon: "Kommer snart",
  },
};

/** Samma form som svenskan, men alla värden är strängar. */
type Shape<T> = { [K in keyof T]: T[K] extends string ? string : Shape<T[K]> };
export type Strings = Shape<typeof sv>;
