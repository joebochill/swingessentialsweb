import js from '@eslint/js';
import globals from 'globals';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import tseslint from 'typescript-eslint';
import eslintConfigPrettier from 'eslint-config-prettier/flat';

export default tseslint.config(
    { ignores: ['dist'] },
    {
        extends: [js.configs.recommended, ...tseslint.configs.recommended],
        files: ['**/*.{ts,tsx}'],
        languageOptions: {
            ecmaVersion: 2020,
            globals: globals.browser,
        },
        plugins: {
            'react-hooks': reactHooks,
            'react-refresh': reactRefresh,
        },
        rules: {
            'react-hooks/rules-of-hooks': 'error',
            'react-hooks/exhaustive-deps': 'off',
            'react-refresh/only-export-components': ['warn', { allowConstantExport: true }],
            'no-useless-assignment': 'off',
        },
    },
    // {
    //     ignores: ['dist'],
    //     rules: {
    //         'no-restricted-imports': [
    //             'error',
    //             {
    //                 paths: [
    //                     {
    //                         name: '@mui/material',
    //                         message: 'Import the module from @mui/material/module instead',
    //                     },
    //                 ],
    //             },
    //         ],
    //     },
    // },
    eslintConfigPrettier
);
