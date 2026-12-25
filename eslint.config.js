import tseslint from "typescript-eslint";
export default [
  { ignores: ["**/*.sdPlugin/**", ".preview/**", "dist/**"] },
  ...tseslint.configs.recommended,
];
