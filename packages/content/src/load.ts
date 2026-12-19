/**
 * Content loader: validate every manifest, then resolve references into flat
 * gadgets (REQUIREMENTS §2.3). Missing or cyclic references are errors.
 */
import {
  GadgetSchema,
  GadgetSourceSchema,
  MaterialManifestSchema,
  type Gadget,
  type GadgetSource,
  type Material,
  type MaterialManifest,
} from '@timmy/shared';

export type ContentFile = { readonly path: string; readonly json: unknown };

export type Content = {
  /** Sorted by id, so iteration order never depends on file order. */
  readonly gadgets: readonly Gadget[];
  readonly materials: readonly MaterialManifest[];
  gadget(id: string): Gadget;
};

export class ContentError extends Error {
  constructor(messages: string[]) {
    super(`content failed to load:\n  ${messages.join('\n  ')}`);
  }
}

const byId = <T extends { id: string }>(a: T, b: T) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

export function loadContent(files: readonly ContentFile[]): Content {
  const errors: string[] = [];
  const sources: GadgetSource[] = [];
  const materials: MaterialManifest[] = [];

  for (const file of files) {
    const kind = /(^|\/)items\/(gadgets|materials)\//.exec(file.path)?.[2];
    const schema = kind === 'materials' ? MaterialManifestSchema : GadgetSourceSchema;
    const parsed = schema.safeParse(file.json);
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        errors.push(`${file.path}: ${issue.path.join('.') || '(root)'}: ${issue.message}`);
      }
      continue;
    }
    const folder = /\/([^/]+)\/manifest\.json$/.exec(file.path)?.[1];
    const item = parsed.data as GadgetSource | MaterialManifest;
    if (folder && item.id.split('.')[1] !== folder) {
      errors.push(`${file.path}: id ${item.id} does not match its folder "${folder}"`);
    }
    if (kind === 'materials') materials.push(item as MaterialManifest);
    else sources.push(item as GadgetSource);
  }

  const seen = new Set<string>();
  for (const item of [...sources, ...materials]) {
    if (seen.has(item.id)) errors.push(`duplicate id ${item.id}`);
    seen.add(item.id);
  }
  if (errors.length) throw new ContentError(errors);

  const materialById = new Map(materials.map((m) => [m.id, m.material]));
  const sourceById = new Map(sources.map((s) => [s.id, s]));

  function flatten(id: string, chain: string[]): GadgetSource {
    if (chain.includes(id)) throw new ContentError([`cyclic extends: ${[...chain, id].join(' -> ')}`]);
    const src = sourceById.get(id);
    if (!src) throw new ContentError([`${chain[chain.length - 1]} extends missing gadget ${id}`]);
    if (!src.extends) return src;
    const parent = flatten(src.extends, [...chain, id]);
    const merged: GadgetSource = { ...parent, ...src };
    delete merged.extends;
    return merged;
  }

  function material(owner: string, m: GadgetSource['material']): Material | undefined {
    if (!m || !('use' in m)) return m;
    const base = materialById.get(m.use);
    if (!base) {
      errors.push(`${owner}: uses missing material ${m.use}`);
      return undefined;
    }
    const { use: _use, ...overrides } = m;
    const defined = Object.fromEntries(Object.entries(overrides).filter(([, v]) => v !== undefined));
    return { ...base, ...defined };
  }

  const gadgets: Gadget[] = [];
  for (const src of sources) {
    let flat: GadgetSource;
    try {
      flat = flatten(src.id, []);
    } catch (e) {
      errors.push(e instanceof Error ? e.message : String(e));
      continue;
    }
    const resolved = GadgetSchema.safeParse({ ...flat, material: material(src.id, flat.material) });
    if (!resolved.success) {
      for (const issue of resolved.error.issues) {
        errors.push(`${src.id} (resolved): ${issue.path.join('.') || '(root)'}: ${issue.message}`);
      }
      continue;
    }
    const g = resolved.data;
    for (const part of g.look.parts) {
      if (part.collider !== undefined && part.collider >= g.colliders.length) {
        errors.push(`${g.id}: look part ${part.part} draws collider ${part.collider}, which does not exist`);
      }
    }
    gadgets.push(g);
  }
  if (errors.length) throw new ContentError(errors);

  gadgets.sort(byId);
  materials.sort(byId);
  const index = new Map(gadgets.map((g) => [g.id, g]));
  return {
    gadgets,
    materials,
    gadget(id) {
      const g = index.get(id);
      if (!g) throw new Error(`unknown gadget ${id}`);
      return g;
    },
  };
}
