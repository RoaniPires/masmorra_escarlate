import tseslint from "typescript-eslint";
import ecs from "./architecture/rules.mjs";

export default [
  { ignores: ["dist/**", "node_modules/**"] },
  // An eslint-disable comment has no effect in this project.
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
