// Edge Function: upload-photo.
//
// The ONLY writer of board-photos bytes: the storage policy admits no direct
// client uploads. The app prepares a ≤2048px JPEG before upload; this function
// validates the JPEG structure, strips EXIF/XMP/IPTC/comments, parses the real
// dimensions, and decodes the exact bytes to prove they are genuinely image
// data. Non-JPEG or oversized payloads are rejected. The output is stored at
// the caller's live intent path and the intent's byte_size is recorded for the
// per-account storage quota.
//
// There is deliberately no full decode/resize/re-encode fallback: it exceeded
// the hosted edge CPU ceiling, and no client sends those inputs.
//
// Auth: caller JWT (verify_jwt on), intent must belong to the caller.
// Retryable: re-uploading to the same intent path overwrites (upsert).
import { createClient } from 'jsr:@supabase/supabase-js@2.116.0';
import { stripJpegMetadata } from '../_shared/jpeg.ts';

const BUCKET = 'board-photos';
const MAX_SIDE = 2048;
const MAX_INPUT_BYTES = 10 * 1024 * 1024;
const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function bad(message: string, status = 400): Response {
  return new Response(message, { status });
}

Deno.serve(async (req: Request) => {
  if (req.method !== 'POST') return bad('method not allowed', 405);

  const authHeader = req.headers.get('Authorization');
  if (!authHeader) return bad('missing authorization', 401);

  const anon = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
    global: { headers: { Authorization: authHeader } },
  });
  const {
    data: { user },
    error: authError,
  } = await anon.auth.getUser();
  if (authError || !user) return bad('not authenticated', 401);

  const contentType = req.headers.get('Content-Type') ?? '';
  if (!contentType.startsWith('multipart/form-data')) return bad('invalid_input');
  let path = '';
  let file: File | null = null;
  try {
    const form = await req.formData();
    const pathValue = form.get('path');
    if (typeof pathValue === 'string') path = pathValue;
    const fileValue = form.get('file');
    if (fileValue instanceof File) file = fileValue;
  } catch {
    return bad('invalid_input');
  }
  const parts = path.split('/');
  if (parts.length !== 3 || !UUID_RE.test(parts[0]) || !UUID_RE.test(parts[1]) || !parts[2].endsWith('.jpg')) {
    return bad('invalid_input');
  }

  // The intent must be live, unconsumed, and owned by the caller. The
  // service-role read below bypasses RLS; ownership is enforced here.
  const admin = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
  );
  const { data: intent, error: intentError } = await admin
    .from('photo_upload_intents')
    .select('path, board_id, item_id, user_id, consumed, expires_at')
    .eq('path', path)
    .maybeSingle();
  if (intentError) {
    console.error('upload-photo intent lookup failed:', intentError.message);
    return bad('could not upload photo', 500);
  }
  if (
    !intent ||
    intent.user_id !== user.id ||
    intent.consumed ||
    Date.parse(intent.expires_at) <= Date.now()
  ) {
    return bad('invalid_input');
  }

  // Caller must still be a member of the live board (membership may have
  // lapsed between intent issue and upload).
  const { data: membership } = await admin
    .from('board_members')
    .select('user_id, boards!inner(deleted_at)')
    .eq('board_id', intent.board_id)
    .eq('user_id', user.id)
    .maybeSingle();
  if (!membership || (membership.boards as unknown as { deleted_at: string | null }).deleted_at !== null) {
    return bad('not_member', 403);
  }

  if (!file) return bad('invalid_input');
  if (file.size <= 0 || file.size > MAX_INPUT_BYTES) return bad('invalid_input');

  const bytes = new Uint8Array(await file.arrayBuffer());

  // The client always sends a ≤2048px JPEG (preparePhoto does the resize and
  // encode). Keep only the cheap, safe path: validate the JPEG structure, strip
  // EXIF/XMP/IPTC/comments, parse the real dimensions, then decode the exact
  // bytes once to prove they are genuinely decodable. No full re-encode/resize
  // fallback — it burned the hosted CPU ceiling and no client sends those
  // inputs. Non-JPEG or oversized payloads are rejected.
  if (bytes.length <= 2 || bytes[0] !== 0xff || bytes[1] !== 0xd8) {
    return bad('invalid_input');
  }
  const fast = stripJpegMetadata(bytes);
  if (!fast || Math.max(fast.width, fast.height) > MAX_SIDE) {
    return bad('invalid_input');
  }

  // Dynamic import: a static CJS import trips a TDZ cycle
  // ("Cannot access 'jpeg' before initialization") under the edge bundler.
  const { default: jpeg } = await import('npm:jpeg-js@0.4.4');
  let decoded;
  try {
    // Client photos are ≤2048px (4.19MP, ~17MB RGBA). Cap both decoder
    // resolution and memory so a crafted file cannot force a huge allocation.
    decoded = jpeg.decode(fast.bytes, {
      maxResolutionInMP: 5,
      maxMemoryUsageInMB: 64,
    });
  } catch (e) {
    console.error('upload-photo decode failed:', (e as Error)?.message ?? String(e));
    return bad('invalid_input');
  }
  if (decoded.width !== fast.width || decoded.height !== fast.height) {
    console.error(
      `upload-photo SOF/decode dimension mismatch: sof=${fast.width}x${fast.height} decoded=${decoded.width}x${decoded.height}`,
    );
    return bad('invalid_input');
  }

  const { error: uploadError } = await admin.storage
    .from(BUCKET)
    .upload(path, fast.bytes, { contentType: 'image/jpeg', upsert: true });
  if (uploadError) {
    console.error('upload-photo storage write failed:', uploadError.message);
    return bad('could not upload photo', 500);
  }
  const { error: sizeError } = await admin
    .from('photo_upload_intents')
    .update({ byte_size: fast.bytes.length })
    .eq('path', path);
  if (sizeError) {
    console.error('upload-photo byte_size update failed:', sizeError.message);
    return bad('could not upload photo', 500);
  }
  return Response.json({ path, byte_size: fast.bytes.length });
});
