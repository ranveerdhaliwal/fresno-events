import ts from "typescript-eslint";
import hooks from "eslint-plugin-react-hooks";

export default [
  {
    files: ["apps/*/src/**/*.{ts,tsx}", "packages/*/src/**/*.ts", "workers/*/src/**/*.ts"],
    languageOptions: { parser: ts.parser },
    plugins: { "react-hooks": hooks, "@typescript-eslint": ts.plugin },
    rules: {
      "no-debugger": "error",
      "no-dupe-keys": "error",
      "no-duplicate-case": "error",
      "no-unsafe-finally": "error",
      "@typescript-eslint/no-explicit-any": "error"
    }
  },
  {
    files: ["apps/web/src/**/*.{ts,tsx}"],
    rules: { "react-hooks/rules-of-hooks": "error" }
  }
];
