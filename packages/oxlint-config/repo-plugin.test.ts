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
      "type Kind = { kind: 'a' } | { kind: 'b' }; type Tagged = Readonly<Kind & { id: string }>;",
      'type Tagged<T> = Readonly<T & { id: string }>;',
      "import type { Named } from './named'; type More = Readonly<Named & { b: number }>;",
      'type More = Readonly<Global & { b: number }>;',
      'interface Named { a: string } type More = Named & { b: number };',
      'type Loose = Partial<{ a: string }>;',
      'type Tagged = Readonly<Record<string, unknown> & { id: string }>;',
      "interface A { a: string; b: string } type Slim = Readonly<Omit<A, 'b'> & { c: string }>;",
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
      {
        code: 'interface Named { a: string } type More = Named & Readonly<{ b: number }>;',
        errors: useInterface,
      },
      {
        code: 'class Base { a = 1 } type More = Readonly<Base & { b: number }>;',
        errors: useInterface,
      },
      {
        code: 'type Draft = Readonly<Partial<{ a: string }>>;',
        errors: useInterface,
      },
      {
        code: 'type Draft = Partial<Readonly<{ a: string }>>;',
        errors: useInterface,
      },
      {
        code: 'type Full = Required<Readonly<{ a?: string }>>;',
        errors: useInterface,
      },
      {
        code: 'type Nested = Readonly<{ a: string } & ({ b: number } & { c: number })>;',
        errors: useInterface,
      },
      {
        code: 'interface Named { a: string } type Outer = Readonly<Named & { b: number }> & { c: number };',
        errors: useInterface,
      },
    ],
  },
);
