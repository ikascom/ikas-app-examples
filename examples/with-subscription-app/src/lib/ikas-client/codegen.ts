import type { CodegenConfig } from '@graphql-codegen/cli';
import { preset } from '@ikas/admin-api-client';

/**
 * The ikas preset does not emit enums that are only selected inside list fields (e.g. `listOrder.data.status`),
 * which leaves undeclared types in the generated file. This wrapper appends the missing ones.
 */
const presetWithListEnums: typeof preset = {
  ...preset,
  buildGeneratesSection: async (options) => {
    const sections = await preset.buildGeneratesSection(options);
    return sections.map((section) => {
      const pluginMap = Object.fromEntries(
        Object.entries(section.pluginMap).map(([name, codegenPlugin]) => {
          const plugin: typeof codegenPlugin.plugin = async (schema, documents, config, info) => {
            const output = await codegenPlugin.plugin(schema, documents, config, info);
            if (typeof output !== 'string') return output;

            const missingEnums = Object.values(schema.getTypeMap()).flatMap((type) => {
              if (!('getValues' in type) || output.includes(`export enum ${type.name} {`)) return [];
              if (!new RegExp(`\\b${type.name}\\b`).test(output)) return [];
              const values = type.getValues().map((value) => `  ${value.name} = "${value.name}"`);
              return [`export enum ${type.name} {\n${values.join(',\n')}\n}\n`];
            });
            return [output, ...missingEnums].join('\n');
          };
          return [name, { ...codegenPlugin, plugin }];
        }),
      );
      return { ...section, pluginMap };
    });
  },
};

const config: CodegenConfig = {
  schema: {
    'https://api.myikas.com/api/v2/admin/graphql': {
      headers: {
        'Content-Type': 'application/json',
      },
    },
  },
  documents: ['src/lib/ikas-client/**/*.ts'],
  generates: {
    'src/lib/ikas-client/generated/graphql.ts': {
      preset: presetWithListEnums,
      plugins: [],
      presetConfig: {
        gqlTagName: 'gql',
      },
    },
  },
};

export default config;
