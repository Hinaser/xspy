import js from "@eslint/js";
import stylistic from "@stylistic/eslint-plugin";
import {defineConfig, globalIgnores} from "eslint/config";
import globals from "globals";
import tseslint from "typescript-eslint";

export default defineConfig([
  globalIgnores([
    "dist/",
    "docs/",
    "test/coverage/",
    "test/dist/",
    // Browser test specs and the shared test config are plain ES5 scripts.
    "test/specs/",
    "test.config.js",
  ]),
  {
    files: ["src/**/*.ts"],
    extends: [js.configs.recommended, tseslint.configs.recommended],
    languageOptions: {
      globals: globals.browser,
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    plugins: {
      "@stylistic": stylistic,
    },
    rules: {
      "@typescript-eslint/array-type": ["error", {default: "array-simple"}],
      "@typescript-eslint/consistent-type-assertions": "error",
      "dot-notation": "off",
      "@typescript-eslint/dot-notation": "warn",
      "@typescript-eslint/naming-convention": [
        "error",
        {
          selector: "variable",
          format: ["camelCase", "PascalCase", "UPPER_CASE"],
          leadingUnderscore: "allow",
        },
        {
          selector: "typeLike",
          format: ["PascalCase"],
        },
        {
          selector: "memberLike",
          modifiers: ["private"],
          format: ["camelCase"],
          leadingUnderscore: "require",
        },
      ],
      "no-empty-function": "off",
      "@typescript-eslint/no-empty-function": "error",
      "@typescript-eslint/no-empty-object-type": ["error", {allowInterfaces: "always"}],
      "@typescript-eslint/no-explicit-any": "off",
      "@typescript-eslint/no-this-alias": ["error", {allowDestructuring: true}],
      "@typescript-eslint/no-unused-vars": ["error", {args: "none", caughtErrors: "none"}],
      "@typescript-eslint/prefer-function-type": "error",
      "@typescript-eslint/triple-slash-reference": ["error", {path: "always", types: "prefer-import", lib: "always"}],
      "@typescript-eslint/unified-signatures": "error",
      "no-shadow": "off",
      "@typescript-eslint/no-shadow": ["error", {hoist: "all"}],

      "@stylistic/indent": [
        "error",
        2,
        {
          SwitchCase: 1,
          ObjectExpression: "first",
          FunctionDeclaration: {parameters: "first"},
          FunctionExpression: {parameters: "first"},
          ignoredNodes: ["TSTypeParameterInstantiation"],
        },
      ],
      "@stylistic/max-len": ["error", {ignorePattern: "//|^import |^export ", code: 140}],
      "@stylistic/new-parens": "error",
      "@stylistic/no-trailing-spaces": ["error", {ignoreComments: true, skipBlankLines: true}],
      "@stylistic/quote-props": ["error", "as-needed"],
      "@stylistic/quotes": ["error", "double"],
      "@stylistic/space-in-parens": ["error", "never"],
      "@stylistic/spaced-comment": ["error", "always", {markers: ["/"]}],

      "constructor-super": "error",
      eqeqeq: ["error", "smart"],
      "guard-for-in": "error",
      "no-bitwise": "error",
      "no-caller": "error",
      "no-cond-assign": "error",
      "no-debugger": "error",
      "no-duplicate-case": "error",
      "no-duplicate-imports": "error",
      "no-empty": "error",
      "no-eval": "error",
      "no-extra-bind": "error",
      "no-new-func": "error",
      "no-new-wrappers": "error",
      "no-sequences": "error",
      "no-sparse-arrays": "error",
      "no-template-curly-in-string": "error",
      "no-throw-literal": "error",
      "no-undef-init": "error",
      "no-unsafe-finally": "error",
      "no-unused-labels": "error",
      "no-var": "error",
      "one-var": ["error", "never"],
      "prefer-const": "error",
      "prefer-object-spread": "error",
      radix: "error",
      "use-isnan": "error",
      "valid-typeof": "error",
    },
  },
  {
    // Build and test tooling, run by Node.
    files: ["**/*.mjs"],
    extends: [js.configs.recommended],
    languageOptions: {
      globals: globals.node,
    },
  },
  {
    // Functions passed to page.evaluate() run in the browser.
    files: ["test/bin/run.mjs"],
    languageOptions: {
      globals: globals.browser,
    },
  },
]);
