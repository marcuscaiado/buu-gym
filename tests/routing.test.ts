import { describe, expect, it } from 'vitest';
import { COLLECTION_HASH, parseToyHash, toyHash } from '../src/utils/routing';
import type { ToyId } from '../src/types/gym';

const PLAYABLE: ToyId[] = ['pullup', 'boxing', 'bench', 'cardio', 'candy'];

describe('hash routing', () => {
  it('resolves valid toy routes', () => {
    for (const id of PLAYABLE) {
      expect(parseToyHash(toyHash(id), PLAYABLE)).toBe(id);
    }
  });

  it('treats the collection and empty hashes as no toy', () => {
    expect(parseToyHash(COLLECTION_HASH, PLAYABLE)).toBeNull();
    expect(parseToyHash('', PLAYABLE)).toBeNull();
  });

  it('rejects unknown or malformed toy routes', () => {
    expect(parseToyHash('#/toy/random', PLAYABLE)).toBeNull();
    expect(parseToyHash('#/toy/unknown', PLAYABLE)).toBeNull();
    expect(parseToyHash('#/toy/boxing/extra', PLAYABLE)).toBeNull();
    expect(parseToyHash('#/toy/BOXING', PLAYABLE)).toBeNull();
    expect(parseToyHash('#toy/boxing', PLAYABLE)).toBeNull();
  });
});
