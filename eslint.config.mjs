import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const asArray = (value) => (Array.isArray(value) ? value : [value]);

const eslintConfig = [
  {
    ignores: [
      ".next/**",
      "node_modules/**",
      "terraform/**",
      "scripts/**",
      "public/**",
      "next-env.d.ts",
      "coverage/**",
      "playwright-report/**",
      "test-results/**",
      "dist/**",
    ],
  },
  ...asArray(nextVitals),
  ...asArray(nextTs),
  {
    rules: {
      // New React-Compiler-era rule from eslint-plugin-react-hooks v7. The app's
      // fetch-on-mount patterns (setLoading(true) at the start of a load effect,
      // theme/online-status init) are legitimate; demote to warn so lint stays a
      // hard CI gate while still surfacing refactor candidates.
      "react-hooks/set-state-in-effect": "warn",
      "@typescript-eslint/no-unused-vars": [
        "warn",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_" },
      ],
      "@typescript-eslint/no-explicit-any": "warn",
      "@typescript-eslint/no-require-imports": "off",
      "no-console": ["warn", { allow: ["warn", "error", "info"] }],
      "no-debugger": "error",
      "no-alert": "warn",
      "prefer-const": "error",
      "no-var": "error",
      eqeqeq: ["error", "always"],
      "no-eval": "error",
      "no-implied-eval": "error",
      "no-new-func": "error",
      "no-return-assign": "error",
      "no-self-compare": "error",
      "no-throw-literal": "error",
      "no-unused-expressions": "off",
      "@typescript-eslint/no-unused-expressions": "off",
      "no-useless-return": "error",
      curly: ["error", "multi-line"],
    },
  },
];

export default eslintConfig;
