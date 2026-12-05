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
  common: {
    comingSoon: "Kommer snart",
  },
};

/** Samma form som svenskan, men alla värden är strängar. */
type Shape<T> = { [K in keyof T]: T[K] extends string ? string : Shape<T[K]> };
export type Strings = Shape<typeof sv>;
