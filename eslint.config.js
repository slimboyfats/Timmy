import tseslint from 'typescript-eslint';

/**
 * Determinism rules for the kernel and behaviour modules (REQUIREMENTS §3).
 * Do not disable these; add a table or a kernel API instead.
 */
const TRANSCENDENTAL = [
  'random', 'sin', 'cos', 'tan', 'asin', 'acos', 'atan', 'atan2',
  'sinh', 'cosh', 'tanh', 'asinh', 'acosh', 'atanh',
  'exp', 'expm1', 'log', 'log1p', 'log2', 'log10', 'pow', 'cbrt', 'hypot',
];

export default tseslint.config(
  { ignores: ['**/node_modules/**', '**/dist/**'] },
  ...tseslint.configs.recommended,
  {
    rules: {
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_', destructuredArrayIgnorePattern: '^_' },
      ],
    },
  },
  {
    files: ['packages/sim/src/**/*.ts'],
    rules: {
      'no-restricted-properties': [
        'error',
        ...TRANSCENDENTAL.map((property) => ({
          object: 'Math',
          property,
          message: 'Not deterministic across engines. Use the run PRNG or the angle table.',
        })),
      ],
      'no-restricted-globals': [
        'error',
        { name: 'Date', message: 'Time is the tick counter.' },
        { name: 'performance', message: 'Time is the tick counter.' },
        { name: 'window', message: 'No DOM in the kernel.' },
        { name: 'document', message: 'No DOM in the kernel.' },
      ],
      'no-restricted-syntax': [
        'error',
        { selector: 'ForInStatement', message: 'Iterate arrays only.' },
        {
          selector: "ForOfStatement > CallExpression.right[callee.property.name=/^(keys|values|entries)$/]",
          message: 'Iterate arrays only.',
        },
        { selector: "NewExpression[callee.name='Set']", message: 'Iterate arrays only.' },
        { selector: "NewExpression[callee.name='Map']", message: 'Iterate arrays only.' },
      ],
    },
  },
  {
    // Only the physics adapter may import Rapier.
    files: ['packages/**/*.ts'],
    ignores: ['packages/sim/src/physics.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        { patterns: [{ group: ['@dimforge/*'], message: 'Rapier stays behind @timmy/sim.' }] },
      ],
    },
  },
);
