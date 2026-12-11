import type { RuleTester } from 'oxlint/plugins-dev';

type Rule = Parameters<RuleTester['run']>[1];

/**
 * Fails a read-only object type written as a type alias, which
 * `consistent-type-definitions` misses: `type X = Readonly<{ a: A }>` must be
 * `interface X { readonly a: A }`, and `Readonly<Named & { b: B }>` must be
 * `interface X extends Named { readonly b: B }`. `Readonly<Named>` and
 * `Readonly<Record<…>>` stay allowed.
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
        const type = node.typeAnnotation;
        if (
          type.type !== 'TSTypeReference' ||
          type.typeName.type !== 'Identifier' ||
          type.typeName.name !== 'Readonly'
        ) {
          return;
        }
        const argument = type.typeArguments?.params[0];
        const hasLiteral =
          argument?.type === 'TSTypeLiteral' ||
          (argument?.type === 'TSIntersectionType' &&
            argument.types.some((part) => part.type === 'TSTypeLiteral'));
        if (hasLiteral) {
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
