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

## Inloggning: inställningar som görs en gång

Appen loggar in med e-postkod, Sign in with Apple (iOS) och Google. Webbens personliga länkar påverkas inte.

### 1. E-postkod (Supabase)

- **Authentication → Sign In / Providers → Email:** se till att *Allow new users to sign up* och *Email* är på.
- **Authentication → Emails → Templates:** lägg in koden `{{ .Token }}` i mallarna *Magic Link* och *Confirm signup*. Exempel: `Din kod är {{ .Token }}`. Länken kan tas bort.
- **Egen SMTP (krävs innan andra än du testar):** Supabase egen e-post skickar bara till medlemmar i Supabase-organisationen och bara några mejl i timmen. Koppla in en tjänst under *Authentication → Emails → SMTP Settings*, till exempel Resend med din supportdomän.

### 2. Sign in with Apple

- **Supabase → Authentication → Sign In / Providers → Apple:** slå på och skriv `com.omarabubeker.traning` under *Client IDs*. Inget hemligt behövs för inloggning i appen.
- Xcode lägger till Sign in with Apple själv när du bygger med ditt betalda utvecklarkonto. Ett gratis Personal Team stöder inte Sign in with Apple.

### 3. Google

1. **Google Cloud Console → APIs & Services → Credentials:** skapa två OAuth-klienter:
   - *iOS* med bundle-id `com.omarabubeker.traning`
   - *Web application* (används av Supabase för att kontrollera token)
2. **Supabase → Providers → Google:** slå på och skriv in webbklientens id och hemlighet. Lägg till iOS-klientens id under *Client IDs* (kommaseparerat) och slå på *Skip nonce checks*. iOS-biblioteket lägger in en egen nonce som appen inte kommer åt.
3. Skriv in båda klient-id:na i `mobile/.env` (`EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID` och `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID`). De är inte hemliga. Bygg sedan om med `npx expo run:ios --device`.

Google-knappen visas först när båda id:na finns.
