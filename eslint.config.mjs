import tseslint from "typescript-eslint";
import ecs from "./arquitetura/regras.mjs";

export default [
  { ignores: ["dist/**", "node_modules/**"] },
  // Comentário eslint-disable não vale neste projeto.
  { linterOptions: { noInlineConfig: true } },
  ...tseslint.configs.strict.map((c) => ({ ...c, files: ["src/**/*.ts"] })),
  {
    files: ["src/**/*.ts"],
    rules: {
      "@typescript-eslint/ban-ts-comment": ["error", { "ts-expect-error": true, "ts-ignore": true, "ts-nocheck": true }],
    },
  },
  ...ecs,
];
