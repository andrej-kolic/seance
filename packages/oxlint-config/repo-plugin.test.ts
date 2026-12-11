import { RuleTester } from 'oxlint/plugins-dev';
import { describe, it } from 'vitest';
import plugin from './repo-plugin.ts';

RuleTester.describe = describe;
RuleTester.it = it;

const tester = new RuleTester({
  languageOptions: { parserOptions: { lang: 'ts' } },
});

const useInterface = [{ messageId: 'useInterface' }];

tester.run(
  'no-readonly-type-literal',
  plugin.rules['no-readonly-type-literal'],
  {
    valid: [
      'interface Transfer { readonly amount: bigint }',
      'type Levels = Readonly<Record<string, number>>;',
      'interface Named { a: string } type Frozen = Readonly<Named>;',
      'interface A { a: string } interface B { b: string } type AB = Readonly<A & B>;',
      "type Kind = Readonly<{ kind: 'a' }> | Readonly<{ kind: 'b' }>;",
      'function f(options: Readonly<{ a: string }>) { return options; }',
    ],
    invalid: [
      {
        code: 'type Transfer = Readonly<{ amount: bigint }>;',
        errors: useInterface,
      },
      {
        code: 'export type Box<T> = Readonly<{ value: T }>;',
        errors: useInterface,
      },
      {
        code: 'type Both = Readonly<{ a: string } & { b: number }>;',
        errors: useInterface,
      },
      {
        code: 'interface Named { a: string } type More = Readonly<Named & { b: number }>;',
        errors: useInterface,
      },
    ],
  },
);
