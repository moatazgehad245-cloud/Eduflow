// Node ESM loader for resolving the extensionless imports used by Metro.
import { access } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

export async function resolve(specifier, context, nextResolve) {
  if (specifier.startsWith('.') && !/\.[a-z0-9]+$/i.test(specifier)) {
    try {
      const candidate = new URL(`${specifier}.js`, context.parentURL);
      await access(fileURLToPath(candidate));
      return nextResolve(candidate.href, context);
    } catch {}
  }
  return nextResolve(specifier, context);
}
