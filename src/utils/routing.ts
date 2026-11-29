import type { ToyId } from '../types/gym';

/**
 * Parses a location hash such as `#/toy/boxing` into a playable toy id.
 * Returns null for the collection route or any unknown / malformed hash.
 */
export function parseToyHash(hash: string, playable: readonly ToyId[]): ToyId | null {
  const match = hash.match(/^#\/toy\/([a-z]+)$/);
  if (!match) return null;
  const candidate = match[1] as ToyId;
  return playable.includes(candidate) ? candidate : null;
}

export function toyHash(id: ToyId): string {
  return `#/toy/${id}`;
}

export const COLLECTION_HASH = '#/';
