import tseslint from "typescript-eslint";
export default [
  { ignores: ["**/*.sdPlugin/**", ".preview/**"] },
  ...tseslint.configs.recommended,
];
