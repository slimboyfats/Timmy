/// <reference types="vite/client" />
/**
 * The content that ships: every manifest under items/, found by folder.
 * Adding a folder registers the item. Works in Vite and Vitest; plain Node
 * uses diskContent() instead.
 */
import { loadContent, type Content, type ContentFile } from './load.ts';

export function bundledContentFiles(): ContentFile[] {
  const modules = import.meta.glob<{ default: unknown }>('../items/*/*/manifest.json', { eager: true });
  return Object.keys(modules)
    .sort()
    .map((path) => ({ path: path.replace(/^\.\.\//, ''), json: modules[path]!.default }));
}

let cached: Content | undefined;

export function bundledContent(): Content {
  cached ??= loadContent(bundledContentFiles());
  return cached;
}
