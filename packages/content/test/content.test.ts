import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { ContentError, bundledContent, bundledContentFiles, loadContent, type ContentFile } from '../src/index.ts';

const LOCK = fileURLToPath(new URL('../ids.lock.json', import.meta.url));

describe('bundled content', () => {
  const content = bundledContent();

  it('has the five M1 gadgets and the bouncy ball', () => {
    expect(content.gadgets.map((g) => g.id)).toEqual([
      'gadget.ball',
      'gadget.ball-bouncy',
      'gadget.domino',
      'gadget.plank',
      'gadget.ramp',
      'gadget.trampoline',
    ]);
  });

  it('resolves extends and material use into flat gadgets', () => {
    const bouncy = content.gadget('gadget.ball-bouncy');
    expect(bouncy.colliders).toEqual(content.gadget('gadget.ball').colliders);
    expect(bouncy.meta.name).toBe('STUDSBOLL');
    // rubber friction kept, bounce and density overridden
    expect(bouncy.material).toEqual({ bounce: 0.9, friction: 0.8, density: 0.6 });
  });

  it('loads the same from disk as from the bundle', async () => {
    const { diskContent } = await import('../src/disk.ts');
    expect(diskContent().gadgets).toEqual(content.gadgets);
  });

  it('never drops or renames an id (ids.lock.json only grows)', () => {
    const lock: string[] = existsSync(LOCK) ? JSON.parse(readFileSync(LOCK, 'utf8')) : [];
    const ids = [...content.gadgets, ...content.materials].map((i) => i.id);
    const missing = lock.filter((id) => !ids.includes(id));
    expect(missing, 'ids in ids.lock.json that no longer exist').toEqual([]);
    const fresh = ids.filter((id) => !lock.includes(id));
    if (fresh.length && process.env['UPDATE_IDS_LOCK'] === '1') {
      writeFileSync(LOCK, JSON.stringify([...lock, ...fresh].sort(), null, 2) + '\n');
      return;
    }
    expect(fresh, 'new ids: add them with UPDATE_IDS_LOCK=1 pnpm test').toEqual([]);
  });
});

describe('loader errors', () => {
  const base = bundledContentFiles().filter((f) => f.path.includes('/materials/') || f.path.endsWith('/ball/manifest.json'));
  const gadget = (name: string, json: object): ContentFile => ({
    path: `items/gadgets/${name}/manifest.json`,
    json: { id: `gadget.${name}`, schemaVersion: 1, ...json },
  });

  it('reports a missing extends', () => {
    expect(() => loadContent([...base, gadget('x', { extends: 'gadget.nope' })])).toThrow(/missing gadget gadget.nope/);
  });

  it('reports a cyclic extends', () => {
    expect(() =>
      loadContent([...base, gadget('a', { extends: 'gadget.b' }), gadget('b', { extends: 'gadget.a' })]),
    ).toThrow(/cyclic extends/);
  });

  it('reports a missing material', () => {
    expect(() =>
      loadContent([...base, gadget('y', { extends: 'gadget.ball', material: { use: 'material.cheese' } })]),
    ).toThrow(/missing material material.cheese/);
  });

  it('reports schema problems with the file and field', () => {
    expect(() => loadContent([...base, gadget('z', { extends: 'gadget.ball', tags: ['metal'] })])).toThrow(
      /items\/gadgets\/z\/manifest.json: tags.0/,
    );
  });

  it('requires the id to match its folder', () => {
    expect(() =>
      loadContent([...base, { path: 'items/gadgets/q/manifest.json', json: { id: 'gadget.r', schemaVersion: 1, extends: 'gadget.ball' } }]),
    ).toThrow(ContentError);
  });
});
