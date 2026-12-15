// Unit tests for chunked encrypted JSON snapshots. Regression: raw slices of
// a JSON document are not valid JSON, so LargeSecureStore deleted every chunk
// and large boards never restored their offline copy.
const { describe, it } = require('node:test');
const assert = require('node:assert/strict');

const BUILD = process.env.TEST_BUILD;
if (!BUILD) throw new Error('TEST_BUILD env var is required (see scripts/run-unit-tests.cjs)');
const {
  splitJsonChunks,
  encodeJsonChunk,
  decodeJsonChunk,
  joinJsonChunks,
} = require(`${BUILD}/lib/jsonChunks.js`);

describe('jsonChunks', () => {
  it('round-trips a large JSON document split across multiple chunks', () => {
    const value = JSON.stringify({
      board: { id: 'board-1' },
      items: Array.from({ length: 12000 }, (_, i) => ({ id: i, text: `note ${i} 😀` })),
    });
    assert.ok(value.length > 100_000);
    const chunks = splitJsonChunks(value, 100_000);
    assert.ok(chunks.length > 1);
    const encoded = chunks.map(encodeJsonChunk);
    for (const chunk of encoded) {
      assert.doesNotThrow(() => JSON.parse(chunk), 'each stored chunk is valid JSON');
      assert.equal(typeof JSON.parse(chunk), 'string');
    }
    const joined = joinJsonChunks(encoded);
    assert.equal(joined, value);
    assert.deepEqual(JSON.parse(joined), JSON.parse(value));
  });

  it('rejects a corrupt or non-string chunk', () => {
    assert.equal(decodeJsonChunk('not json'), null);
    assert.equal(decodeJsonChunk(JSON.stringify({ a: 1 })), null);
    assert.equal(decodeJsonChunk(null), null);
    assert.equal(joinJsonChunks([encodeJsonChunk('abc'), null]), null);
  });
});
