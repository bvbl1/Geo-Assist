import tseslint from "typescript-eslint";
import hooks from "eslint-plugin-react-hooks";
import boundaries from "eslint-plugin-boundaries";

/**
 * Architecture rules (see doc/frontend/architecture.md):
 *   app → features → entities → shared
 * - a feature never imports another feature;
 * - from outside, a feature is reachable only through its public entry points
 *   `index.ts` (model, events, api) and `pages.ts` (lazy-loaded screens);
 * - shared knows nothing about the layers above it;
 * - mocks (the fake backend) may only be wired in by the composition root.
 */
const FEATURE_PUBLIC = ["index.ts", "pages.ts"];
const ENTITY_PUBLIC = ["index.ts"];

export default tseslint.config(
  { ignores: ["src/shared/api/generated/**", "dist/**"] },
  ...tseslint.configs.recommended,
  {
    plugins: { "react-hooks": hooks },
    rules: {
      "react-hooks/rules-of-hooks": "error",
      "react-hooks/exhaustive-deps": "warn",
      "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_" }],
      "@typescript-eslint/consistent-type-imports": "error",
    },
  },
  {
    files: ["src/**/*.{ts,tsx}"],
    ignores: ["src/**/*.test.{ts,tsx}", "src/test/**"],
    plugins: { boundaries },
    settings: {
      "import/resolver": { typescript: { project: "./tsconfig.json" } },
      "boundaries/include": ["src/**/*"],
      "boundaries/legacy-warnings": false,
      "boundaries/elements": [
        { type: "main", pattern: "src/main.tsx", mode: "file" },
        { type: "app", pattern: "src/app" },
        { type: "feature", pattern: "src/features/*", capture: ["name"] },
        { type: "entity", pattern: "src/entities/*", capture: ["name"] },
        { type: "shared", pattern: "src/shared" },
        { type: "mocks", pattern: "src/mocks" },
      ],
    },
    rules: {
      "boundaries/no-unknown-files": "error",
      "boundaries/dependencies": [
        "error",
        {
          default: "disallow",
          message:
            "Architecture violation: {{ from.element.type }} → {{ to.element.type }} is not allowed (see doc/frontend/architecture.md)",
          policies: [
            { from: { element: { type: "main" } }, allow: { to: { element: { types: ["app", "mocks"] } } } },
            {
              from: { element: { type: "app" } },
              allow: {
                to: [
                  { element: { types: ["app", "entity", "shared"] } },
                  { element: { type: "feature", fileInternalPath: FEATURE_PUBLIC } },
                  { element: { type: "mocks", fileInternalPath: ["index.ts"] } },
                ],
              },
            },
            {
              from: { element: { type: "feature" } },
              allow: {
                to: [
                  { element: { type: "feature", captured: { name: "{{ from.element.captured.name }}" } } },
                  { element: { type: "entity", fileInternalPath: ENTITY_PUBLIC } },
                  { element: { type: "shared" } },
                ],
              },
            },
            {
              from: { element: { type: "entity" } },
              allow: {
                to: [
                  { element: { type: "entity", captured: { name: "{{ from.element.captured.name }}" } } },
                  { element: { type: "entity", fileInternalPath: ENTITY_PUBLIC } },
                  { element: { type: "shared" } },
                ],
              },
            },
            { from: { element: { type: "shared" } }, allow: { to: { element: { type: "shared" } } } },
            {
              from: { element: { type: "mocks" } },
              allow: {
                to: [
                  { element: { types: ["mocks", "shared"] } },
                  { element: { type: "entity", fileInternalPath: ENTITY_PUBLIC } },
                ],
              },
            },
          ],
        },
      ],
    },
  },
);
