import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
  ]),
  {
    // wix-api/ is a boundary layer that maps dynamically-typed Wix REST
    // payloads onto our own models. The SDK types are incomplete for these
    // responses (and some endpoints, e.g. orders.searchOrders, are untyped),
    // so `any` is intentional here rather than a hole in application code.
    files: ["wix-api/**/*.ts"],
    rules: {
      "@typescript-eslint/no-explicit-any": "off",
    },
  },
]);

export default eslintConfig;
