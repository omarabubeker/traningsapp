// Lime-paletten, samma värden som webbens src/app/globals.css.
export const light = {
  bg: "#f2f3ef",
  text: "#121410",
  surface: "#ffffff",
  surface2: "#eceee8",
  muted: "#646a60",
  line: "#e2e5dd",
  primary: "#c8ec3c", // lime – fyllda ytor (knappar, hjältekort)
  primary2: "#9fd23a", // andra stoppet i lime-gradienten
  onPrimary: "#141a05",
  brand: "#1d7f33", // grön för text och linjer (ren lime syns inte på vitt)
  brandStrong: "#166a2a",
  danger: "#d23b3b",
  run: "#1c86d0",
  gym: "#dd760f",
  streak: "#e5541b",
  heart: "#d63a6e",
};

export type Colors = typeof light;

export const dark: Colors = {
  bg: "#0a0b0a",
  text: "#f3f5f0",
  surface: "#17181a",
  surface2: "#222427",
  muted: "#8d938b",
  line: "#2a2c2f",
  primary: "#d4f25a",
  primary2: "#a6e04a",
  onPrimary: "#141a05",
  brand: "#d4f25a",
  brandStrong: "#bfe03f",
  danger: "#ff6b6b",
  run: "#5ac8fa",
  gym: "#ff9f43",
  streak: "#ff7a45",
  heart: "#ff6b93",
};
