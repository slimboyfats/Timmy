/** Load content from the items/ folder on disk, for Node scripts outside Vite. */
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { loadContent, type Content, type ContentFile } from './load.ts';

const ITEMS = fileURLToPath(new URL('../items/', import.meta.url));

export function diskContent(): Content {
  const files: ContentFile[] = [];
  for (const kind of readdirSync(ITEMS).sort()) {
    for (const name of readdirSync(ITEMS + kind).sort()) {
      const path = `items/${kind}/${name}/manifest.json`;
      files.push({ path, json: JSON.parse(readFileSync(ITEMS + `${kind}/${name}/manifest.json`, 'utf8')) });
    }
  }
  return loadContent(files);
}
