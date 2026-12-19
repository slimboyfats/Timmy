/** Permanent ids: `<kind>.<name>`, lowercase, digits and dashes. */
export const ID_KINDS = ['gadget', 'part', 'material', 'sensor', 'effect'] as const;
export type IdKind = (typeof ID_KINDS)[number];

const ID_RE = /^(gadget|part|material|sensor|effect)\.[a-z0-9]+(-[a-z0-9]+)*$/;

export function isId(value: string, kind?: IdKind): boolean {
  return ID_RE.test(value) && (kind === undefined || value.startsWith(kind + '.'));
}
