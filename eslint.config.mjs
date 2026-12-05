// ESLint with the strict type-aware TypeScript rules (npm run lint).
// The type checker already reports unused code (tsconfig), so ESLint adds
// the checks it cannot do. Rules turned off say why.
import js from '@eslint/js';
import { defineConfig } from 'eslint/config';
import tseslint from 'typescript-eslint';

export default defineConfig(
    { ignores: ['node_modules/', 'extension/dist/', 'web-ext-artifacts/'] },
    js.configs.recommended,
    tseslint.configs.strictTypeChecked,
    {
        languageOptions: {
            parserOptions: {
                projectService: { allowDefaultProject: ['*.mjs'] },
                tsconfigRootDir: import.meta.dirname,
            },
        },
        rules: {
            // noUncheckedIndexedAccess makes every table and array lookup possibly undefined; `!` marks the
            // lookups the code has already made sure of
            '@typescript-eslint/no-non-null-assertion': 'off',
            // the DOM types call things non-null that real pages leave null (document.body in an XML document),
            // and flags changed inside a callback look constant to the checker
            '@typescript-eslint/no-unnecessary-condition': 'off',
            // `x => doSomething(x)` returning nothing is clear enough
            '@typescript-eslint/no-confusing-void-expression': 'off',
            '@typescript-eslint/restrict-template-expressions': ['error', { allowNumber: true }],
            // no-break and thin spaces are part of the formatting the add-on writes and reads
            'no-irregular-whitespace': ['error', { skipRegExps: true, skipTemplates: true }],
        },
    },
    {
        files: ['**/test/**/*.ts'],
        rules: {
            // describe() and test() from node:test return promises that the runner awaits itself
            '@typescript-eslint/no-floating-promises': 'off',
            // test names and messages may show any value, undefined included
            '@typescript-eslint/restrict-template-expressions': 'off',
            '@typescript-eslint/restrict-plus-operands': 'off',
        },
    },
);
