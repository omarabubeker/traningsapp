import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // shared/ används av både webben och native-appen: bara ren TypeScript.
  {
    files: ["shared/**/*.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            { group: ["@/*", "next", "next/*", "server-only", "react", "react-*", "node:*"], message: "shared/ ska vara ren logik som fungerar i både webben och appen." },
          ],
        },
      ],
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Kopierade tredjepartsfiler (MediaPipe WASM) och service worker.
    "public/**",
    // Native-appen har egen lint (npx expo lint i mobile/).
    "mobile/**",
  ]),
]);

export default eslintConfig;
