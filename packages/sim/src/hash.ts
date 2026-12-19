const FNV_OFFSET = 0x811c9dc5;
const FNV_PRIME = 0x01000193;

/**
 * FNV-1a 32-bit over the raw bytes of a Float64Array.
 * Hashing the bit pattern (not a rounded value) means any drift between
 * engines, however small, changes the hash.
 */
export function hashFloat64(values: Float64Array, seed: number = FNV_OFFSET): number {
  const bytes = new Uint8Array(values.buffer, values.byteOffset, values.byteLength);
  let h = seed >>> 0;
  for (let i = 0; i < bytes.length; i++) {
    h ^= bytes[i]!;
    h = Math.imul(h, FNV_PRIME) >>> 0;
  }
  return h;
}

export function hashToHex(h: number): string {
  return (h >>> 0).toString(16).padStart(8, '0');
}
