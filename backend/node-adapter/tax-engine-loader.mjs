import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * Node ESM resolve/load hook allowing Node 24's built-in type-stripping to import
 * TaxSphere/src/utils/indianTaxEngine.ts directly without modifying any frontend files
 * and without requiring npm dependencies.
 *
 * Why needed: indianTaxEngine.ts uses `import { CorporateData, ... } from '../types/finance'`
 * without a `.ts` extension or `type` keyword, so raw ESM linking expects runtime bindings.
 */
export async function resolve(specifier, context, nextResolve) {
  if (specifier === '../types/finance' && context.parentURL?.endsWith('indianTaxEngine.ts')) {
    const parentFile = fileURLToPath(context.parentURL);
    const typesFile = path.resolve(path.dirname(parentFile), '../types/finance.ts');
    return {
      url: `taxsphere-types://${encodeURIComponent(typesFile)}`,
      shortCircuit: true,
    };
  }
  return nextResolve(specifier, context);
}

export async function load(url, context, nextLoad) {
  if (url.startsWith('taxsphere-types://')) {
    const typesFile = decodeURIComponent(url.slice('taxsphere-types://'.length));
    const sourceText = fs.readFileSync(typesFile, 'utf8');
    const exportedNames = new Set();
    const regex = /^export\s+(?:type|interface)\s+([A-Za-z0-9_]+)/gm;
    let match;
    while ((match = regex.exec(sourceText)) !== null) {
      exportedNames.add(match[1]);
    }
    const stubModule = Array.from(exportedNames)
      .map((name) => `export const ${name} = undefined;`)
      .join('\n');
    return {
      format: 'module',
      shortCircuit: true,
      source: stubModule || 'export {};',
    };
  }
  return nextLoad(url, context);
}
