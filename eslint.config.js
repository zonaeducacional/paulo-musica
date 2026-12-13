import ts from "typescript-eslint";
export default [
  {
    files: ["src/**/*.{js,ts,tsx}", "scripts/*.mjs", "tools/estudio/*.js"],
    languageOptions: {
      parser: ts.parser,
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
    rules: {
      "no-unreachable": "error",
      "no-dupe-keys": "error",
      "no-constant-condition": "error",
      "no-fallthrough": "error",
      "no-unsafe-finally": "error",
      "no-empty": ["error", { allowEmptyCatch: true }],
    },
  },
];
