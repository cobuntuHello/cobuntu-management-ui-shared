/**
 * A 32-bit string hash that is the same in every runtime and release.
 *
 * Listing fallbacks are picked from it (the old gradient and the made covers),
 * so it can never change: if it did, every listing without a picture would
 * change its look at once.
 */
export function stableHash(str: string): number {
  let h = 0;
  for (let i = 0; i < str.length; i++) h = (Math.imul(31, h) + str.charCodeAt(i)) | 0;
  return h >>> 0;
}
