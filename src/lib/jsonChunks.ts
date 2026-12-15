/** Helpers for storing one JSON string across several JSON-valued rows.
 *
 *  LargeSecureStore only accepts/decrypts plaintext that is valid JSON, so an
 *  arbitrary slice of a larger JSON document cannot be stored raw: it would
 *  fail JSON.parse on read and be deleted as corrupt. Each chunk is therefore
 *  JSON-encoded as a string literal, and decoded/joined on read. */

export function splitJsonChunks(json: string, chunkSize: number): string[] {
  if (!(chunkSize > 0)) throw new Error('chunkSize must be positive');
  const chunks: string[] = [];
  for (let offset = 0; offset < json.length; offset += chunkSize) {
    chunks.push(json.slice(offset, offset + chunkSize));
  }
  return chunks.length > 0 ? chunks : [''];
}

export function encodeJsonChunk(chunk: string): string {
  return JSON.stringify(chunk);
}

export function decodeJsonChunk(stored: string | null): string | null {
  if (stored == null) return null;
  try {
    const parsed: unknown = JSON.parse(stored);
    return typeof parsed === 'string' ? parsed : null;
  } catch {
    return null;
  }
}

export function joinJsonChunks(encoded: (string | null)[]): string | null {
  let out = '';
  for (const part of encoded) {
    const chunk = decodeJsonChunk(part);
    if (chunk === null) return null;
    out += chunk;
  }
  return out;
}
