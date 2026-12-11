import type { RuleTester } from 'oxlint/plugins-dev';

type Rule = Parameters<RuleTester['run']>[1];
type Context = Parameters<NonNullable<Rule['create']>>[0];
type Visitor = ReturnType<NonNullable<Rule['create']>>;
type AliasNode = Parameters<NonNullable<Visitor['TSTypeAliasDeclaration']>>[0];
type TSType = AliasNode['typeAnnotation'];

const WRAPPERS = new Set(['Readonly', 'Partial', 'Required']);

/**
 * Strips the `Readonly`, `Partial` and `Required` wrappers around a type, and
 * says whether one of them was `Readonly`: `Readonly<Partial<{ a: A }>>` gives
 * `{ inner: { a: A }, readonly: true }`.
 */
function unwrap(type: TSType) {
  let inner = type;
  let readonly = false;
  while (
    inner.type === 'TSTypeReference' &&
    inner.typeName.type === 'Identifier' &&
    WRAPPERS.has(inner.typeName.name)
  ) {
    const argument = inner.typeArguments?.params[0];
    if (!argument) {
      break;
    }
    readonly ||= inner.typeName.name === 'Readonly';
    inner = argument;
  }
  return { inner, readonly };
}

interface Part {
  inner: TSType;
  readonly: boolean;
}

/**
 * Splits a type into the parts of its intersections, nested ones included,
 * each unwrapped and marked read-only when a `Readonly` wraps it at any level:
 * `Readonly<Named & ({ b: B } & { c: C })>` gives `Named`, `{ b: B }` and
 * `{ c: C }`, all read-only.
 */
function intersectionParts(type: TSType, readonly = false): Part[] {
  const part = unwrap(type);
  const isReadonly = readonly || part.readonly;
  return part.inner.type === 'TSIntersectionType'
    ? part.inner.types.flatMap((inner) => intersectionParts(inner, isReadonly))
    : [{ inner: part.inner, readonly: isReadonly }];
}

/**
 * Whether an interface can extend the type: true only for a name declared in
 * the same file as an interface or a class. An imported name, a union alias or
 * a type parameter gives false, because `interface X extends Union` is TS2312
 * and the rule can't see what an import is.
 */
function isLocalInterfaceOrClass(type: TSType, context: Context): boolean {
  if (type.type !== 'TSTypeReference' || type.typeName.type !== 'Identifier') {
    return false;
  }
  const { name } = type.typeName;
  for (
    let scope: ReturnType<Context['sourceCode']['getScope']> | null =
      context.sourceCode.getScope(type);
    scope;
    scope = scope.upper
  ) {
    const variable = scope.set.get(name);
    if (variable) {
      return variable.defs.some(
        (def) =>
          def.node.type === 'TSInterfaceDeclaration' ||
          def.node.type === 'ClassDeclaration',
      );
    }
  }
  return false;
}

/**
 * Fails a read-only object type written as a type alias, which
 * `consistent-type-definitions` misses: `type X = Readonly<{ a: A }>` must be
 * `interface X { readonly a: A }`. `Named & Readonly<{ b: B }>` must be
 * `interface X extends Named { readonly b: B }`, and `Readonly<Named & { b: B
 * }>` must be `interface X extends Readonly<Named> { readonly b: B }`.
 * `Partial` and `Required` around or inside `Readonly` count too.
 *
 * An intersection fails only when an interface can extend every named part,
 * which the rule knows only for an interface or class in the same file. So
 * `Readonly<Imported & { b: B }>`, `Readonly<Union & { b: B }>` and
 * `Readonly<T & { b: B }>` pass, as do `Readonly<Named>` and
 * `Readonly<Record<…>>`.
 */
const noReadonlyTypeLiteral: Rule = {
  meta: {
    type: 'suggestion',
    messages: {
      useInterface:
        'Use an interface with readonly fields, not Readonly<{ … }>.',
    },
    schema: [],
  },
  create(context) {
    return {
      TSTypeAliasDeclaration(node) {
        const parts = intersectionParts(node.typeAnnotation);
        const hasReadonlyLiteral = parts.some(
          (part) => part.inner.type === 'TSTypeLiteral' && part.readonly,
        );
        const allExtendable = parts.every(
          (part) =>
            part.inner.type === 'TSTypeLiteral' ||
            isLocalInterfaceOrClass(part.inner, context),
        );
        if (hasReadonlyLiteral && allExtendable) {
          context.report({ node, messageId: 'useInterface' });
        }
      },
    };
  },
};

/** The repo's own lint rules, loaded from `base.ts` as `repo/<rule>`. */
export default {
  meta: { name: 'repo' },
  rules: { 'no-readonly-type-literal': noReadonlyTypeLiteral },
};
