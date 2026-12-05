# shared/

Ren TypeScript-logik som delas mellan webbappen (`src/`) och native-appen (`mobile/`):
prognos, form, klädtips, mål, challenger, löpning, gym, planmatchning och klockpassens format.

Regler (kontrolleras av ESLint):

- Inga importer från `@/` (webbappen), `next`, `react`, `server-only` eller `node:*`.
- Inga webbläsar-API:er (`window`, `localStorage`) och inga `process.env`.
- Supabase-anrop är okej om klienten skickas in som parameter (se `challengesData.ts`).

Importeras som `@shared/<modul>`. Tester ligger bredvid koden och körs med `npm test`.
