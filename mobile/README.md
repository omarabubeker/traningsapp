# Träning – native-appen (Expo)

React Native med Expo SDK 58 och Expo Router. En kodbas för iOS och Android.

- Skärmar: `src/app/` (varje fil är en skärm, `_layout.tsx` styr navigeringen).
- Tema (lime-paletten, ljust/mörkt): `src/theme/`.
- Texter på svenska och engelska: `src/i18n/sv.ts` och `src/i18n/en.ts`. Skriv aldrig text direkt i komponenter.
- Logik som delas med webben: `../shared/`, importeras som `@shared/<modul>`.

## Köra på din iPhone (Mac med Xcode)

Första gången:

1. Koppla in iPhonen med kabel och slå på Utvecklarläge (Inställningar → Integritet och säkerhet → Utvecklarläge).
2. I Xcode: Inställningar → Accounts, logga in med ditt Apple-ID.
3. Kör i den här mappen:

   ```bash
   npm install
   npx expo run:ios --device
   ```

   Välj din iPhone i listan. Om Xcode frågar efter team: välj ditt (Personal Team räcker för att testa).

Efter det räcker `npx expo start` så länge du inte lagt till nya paket med native kod. Appen på telefonen hämtar då koden från datorn.

Mappen `ios/` skapas automatiskt och ska inte checkas in eller ändras för hand.

## Kontroller

```bash
npx tsc --noEmit
npx expo lint
```
