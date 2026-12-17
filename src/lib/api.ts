import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { File, UploadType, type UploadResult } from 'expo-file-system';
import { supabase } from './supabase';
import { preparePhoto } from './photos';
import {
  Board,
  BoardColor,
  BoardMember,
  InviteLink,
  InvitePreview,
  ItemColor,
  ItemType,
  ItemWithAuthor,
  ListEntry,
  Magnet,
  MemberRole,
  Pack,
  PackArt,
  PackArtType,
  PackDetail,
  PackDetailPack,
  PackSpec,
  PackSpecDoor,
  PaperOption,
  ShopBundleItem,
  ShopCardArt,
  ShopCategory,
  ShopData,
  ShopPack,
  User,
} from '../types';
import { holderStylesForSpec } from '../utils/holders';

// ---------------------------------------------------------------------------
// Errors
// ---------------------------------------------------------------------------

/** Stable error codes raised by the database functions. */
export type ApiErrorCode =
  | 'not_authenticated'
  | 'account_gone'
  | 'not_member'
  | 'not_owner'
  | 'not_author'
  | 'not_found'
  | 'invalid_input'
  | 'version_conflict'
  | 'rate_limited'
  | 'invite_invalid'
  | 'not_allowed'
  | 'not_entitled'
  | 'board_full'
  | 'board_member_limit';

export class ApiError extends Error {
  constructor(
    public readonly code: ApiErrorCode | 'unknown' | 'network',
    message: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

/** Thrown when the user dismisses the auth browser. Callers should ignore it. */
export class AuthCancelledError extends Error {
  constructor() {
    super('auth_cancelled');
    this.name = 'AuthCancelledError';
  }
}

const CODES: ApiErrorCode[] = [
  'not_authenticated',
  'account_gone',
  'not_member',
  'not_owner',
  'not_author',
  'not_found',
  'invalid_input',
  'version_conflict',
  'rate_limited',
  'invite_invalid',
  'not_allowed',
  'not_entitled',
  'board_full',
  'board_member_limit',
];

function classify(message: string | undefined): ApiErrorCode | 'unknown' {
  const found = CODES.find((c) => (message ?? '').includes(c));
  return found ?? 'unknown';
}

/** Friendly copy for each failure the app can actually surface. */
export function friendlyMessage(error: unknown): string {
  if (!(error instanceof ApiError)) {
    return 'Something went wrong. Please try again.';
  }
  // Auth-server errors arrive as unknown codes; give a couple of useful ones
  // plain-English copy instead of the generic message.
  if (error.code === 'unknown') {
    if (/identity_already_exists/i.test(error.message)) {
      return 'That sign-in is already linked to another account.';
    }
    if (/signups? not allowed|user not found|otp_disabled|no user/i.test(error.message)) {
      return 'No account found for that email.';
    }
  }
  switch (error.code) {
    case 'not_authenticated':
      return 'Please try again in a moment.';
    case 'account_gone':
      return 'This account no longer exists.';
    case 'not_member':
    case 'not_found':
      return 'This is no longer available.';
    case 'not_owner':
      return 'Only the fridge owner can do that.';
    case 'not_author':
      return 'Only the person who wrote it can change the text.';
    case 'invalid_input':
      return 'That doesn\'t look right. Please check and try again.';
    case 'version_conflict':
      return 'Someone just changed this. Reloading the latest version.';
    case 'rate_limited':
      return 'You\'re doing that too quickly. Please wait a moment.';
    case 'invite_invalid':
      return 'That invite isn\'t working. Ask for a fresh link.';
    case 'not_allowed':
      return 'Only the person who put it there can take it off.';
    case 'not_entitled':
      return 'Someone on this fridge needs to unlock that pack first.';
    case 'board_full':
      return 'This fridge is full. Take one off to add another.';
    case 'board_member_limit':
      return 'This fridge already has the maximum number of people.';
    case 'network':
      return 'Can\'t reach the fridge. Check your connection.';
    default:
      return 'Something went wrong. Please try again.';
  }
}

function raise(error: { message?: string; code?: string } | null): never {
  const message = error?.message ?? 'unknown error';
  // Raw table CHECK / length violations become invalid_input rather than a
  // generic "something went wrong".
  if (
    error?.code === '23514' ||
    error?.code === '22001' ||
    /violates check constraint|value too long/i.test(message)
  ) {
    throw new ApiError('invalid_input', message);
  }
  throw new ApiError(classify(message), message);
}

// ---------------------------------------------------------------------------
// Row mapping
// ---------------------------------------------------------------------------

type ProfileRow = {
  id: string;
  display_name: string;
  avatar_path: string | null;
  created_at: string;
};

function mapUser(row: ProfileRow): User {
  return {
    id: row.id,
    displayName: row.display_name,
    avatarPath: row.avatar_path,
    createdAt: row.created_at,
  };
}

function firstProfile(value: ProfileRow | ProfileRow[] | null): User | null {
  if (!value) return null;
  const row = Array.isArray(value) ? value[0] : value;
  return row ? mapUser(row) : null;
}

function mapBoard(row: any): Board {
  return {
    id: row.id,
    name: row.name,
    color: row.color as BoardColor,
    timezone: row.timezone,
    themePack: row.theme_pack ?? 'starter',
    doorPack: row.door_pack ?? null,
    createdBy: row.created_by,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    deletedAt: row.deleted_at,
  };
}

function mapItem(row: any): ItemWithAuthor {
  const author = firstProfile(row.author ?? row.profiles ?? null);
  return {
    id: row.id,
    boardId: row.board_id,
    type: row.type as ItemType,
    color: row.color as ItemColor,
    paperStyle: (row.paper_style as string | null) ?? null,
    body: row.body,
    title: row.title,
    eventAt: row.event_at,
    place: row.place,
    photoPath: row.photo_path,
    sharedFromApp: row.shared_from_app ?? null,
    sharedFromAuthor: row.shared_from_author ?? null,
    layout:
      row.layout && typeof row.layout.x === 'number' && typeof row.layout.y === 'number'
        ? { x: row.layout.x, y: row.layout.y, manual: row.layout.manual === true }
        : null,
    pinned: row.pinned,
    keepUntil: row.keep_until,
    doneAt: row.done_at,
    doneBy: row.done_by,
    createdBy: row.created_by,
    updatedBy: row.updated_by,
    deletedAt: row.deleted_at,
    deletedBy: row.deleted_by,
    version: row.version,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    author,
  };
}

/** Content-free removal tombstone: enough for catch-up to drop the post. */
function mapRemoval(row: any): ItemWithAuthor {
  return {
    id: row.item_id,
    boardId: row.board_id,
    type: 'note',
    color: 'butter',
    paperStyle: null,
    body: null,
    title: null,
    eventAt: null,
    place: null,
    photoPath: null,
    sharedFromApp: null,
    sharedFromAuthor: null,
    layout: null,
    pinned: false,
    keepUntil: null,
    doneAt: null,
    doneBy: null,
    createdBy: null,
    updatedBy: null,
    deletedAt: row.deleted_at,
    deletedBy: null,
    version: 1,
    createdAt: row.updated_at,
    updatedAt: row.updated_at,
    author: null,
  };
}

function mapEntry(row: any): ListEntry {
  return {
    id: row.id,
    itemId: row.item_id,
    boardId: row.board_id,
    text: row.text,
    position: row.position,
    checkedAt: row.checked_at,
    checkedBy: row.checked_by,
    createdBy: row.created_by,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

const ITEM_SELECT = '*, author:profiles!items_created_by_fkey(*)';

function mapMagnet(row: any): Magnet {
  return {
    id: row.id,
    boardId: row.board_id,
    artId: row.art_id,
    packId: row.pack_id,
    itemId: row.item_id ?? null,
    x: row.x,
    y: row.y,
    rotation: row.rotation ?? 0,
    z: row.z,
    placedBy: row.placed_by ?? null,
    giftNote: row.gift_note ?? null,
    version: row.version ?? 1,
    createdAt: row.created_at,
    updatedAt: row.updated_at ?? row.created_at,
  };
}

function mapPackArt(row: any): PackArt {
  return {
    artId: row.art_id,
    packId: row.pack_id,
    kind: row.kind,
    label: row.label,
    path: row.path,
    w: row.w ?? null,
    h: row.h ?? null,
    status: row.status ?? 'live',
    sort: row.sort ?? 100,
    type: (row.type as PackArtType) ?? 'object',
  };
}

function mapPack(row: any): Pack {
  return {
    id: row.id,
    kind: row.kind,
    name: row.name,
    blurb: row.blurb ?? null,
    priceLabel: row.price_label ?? null,
    availableUntil: row.available_until ?? null,
    status: row.status,
    spec: (row.spec && typeof row.spec === 'object' ? row.spec : {}) as PackSpec,
  };
}

// ---------------------------------------------------------------------------
// Reads
// ---------------------------------------------------------------------------

/** One row of the home-screen widget feed (migration 20261211000039). */
export type WidgetBoardRow = {
  id: string;
  name: string;
  color: BoardColor;
  timezone: string;
  doorPack: string | null;
  count: number;
  updatedAt: string;
  notes: {
    id: string;
    type: ItemType;
    color: ItemColor;
    text: string;
    title: string | null;
    body: string | null;
    eventAt: string | null;
    place: string | null;
    photoPath: string | null;
    author: string;
    pinned: boolean;
    createdAt: string;
    entryCount: number;
    checkedCount: number;
    entries: { text: string; checked: boolean }[];
  }[];
};

export async function getWidgetBoards(): Promise<WidgetBoardRow[]> {
  const { data, error } = await supabase.rpc('get_widget_boards');
  if (error) raise(error);
  if (!Array.isArray(data)) return [];
  return data as WidgetBoardRow[];
}

export async function getMyBoards(): Promise<Board[]> {
  // One embedded count instead of a getMembers() request per fridge. RLS
  // already limits both to boards the caller belongs to.
  const { data, error } = await supabase
    .from('boards')
    .select('*, board_members(count)')
    .is('deleted_at', null)
    .order('created_at', { ascending: true });
  if (error) raise(error);
  return (data ?? []).map((row) => {
    const board = mapBoard(row);
    const embedded = (row as { board_members?: { count: number }[] | null }).board_members;
    const count = embedded?.[0]?.count;
    return typeof count === 'number' ? { ...board, memberCount: count } : board;
  });
}

export async function getBoard(boardId: string): Promise<Board | null> {
  const { data, error } = await supabase
    .from('boards')
    .select('*')
    .eq('id', boardId)
    .maybeSingle();
  if (error) raise(error);
  if (!data) return null;
  const board = mapBoard(data);
  return board.deletedAt ? null : board;
}

export async function getMembers(boardId: string): Promise<BoardMember[]> {
  const { data, error } = await supabase
    .from('board_members')
    .select('*, profiles!board_members_user_id_fkey(*)')
    .eq('board_id', boardId)
    .order('joined_at', { ascending: true });
  if (error) raise(error);
  return (data ?? []).map((row: any) => {
    const nickname =
      typeof row.nickname === 'string' && row.nickname.trim()
        ? row.nickname.trim()
        : null;
    const profile = firstProfile(row.profiles) ?? {
      id: row.user_id,
      displayName: 'Former member',
      avatarPath: null,
      createdAt: row.joined_at,
    };
    return {
      boardId: row.board_id,
      userId: row.user_id,
      role: row.role as MemberRole,
      joinedAt: row.joined_at,
      nickname,
      user: {
        ...profile,
        displayName: nickname ?? profile.displayName,
      },
    };
  });
}

/** Set (or clear) the caller's own name on one fridge. */
export async function setBoardNickname(
  boardId: string,
  nickname: string | null,
): Promise<void> {
  const { error } = await supabase.rpc('set_board_nickname' as never, {
    p_board_id: boardId,
    p_nickname: nickname,
  } as never);
  if (error) raise(error);
}

/** Full board content: live items (not deleted, not expired) + all entries. */
export async function getBoardContent(
  boardId: string,
): Promise<{ items: ItemWithAuthor[]; entries: ListEntry[] }> {
  // Live = not deleted AND (no expiry OR expiry in the future). The `now`
  // must be evaluated per call, and the two conditions are AND-ed — an `.or()`
  // over all three would resurrect a removed-but-unexpired post.
  const nowIso = new Date().toISOString();
  const [items, entries] = await Promise.all([
    supabase
      .from('items')
      .select(ITEM_SELECT)
      .eq('board_id', boardId)
      .is('deleted_at', null)
      .or(`keep_until.is.null,keep_until.gt.${nowIso}`)
      .order('created_at', { ascending: true }),
    getEntries(boardId),
  ]);
  if (items.error) raise(items.error);
  return { items: (items.data ?? []).map(mapItem), entries };
}

/** Items changed since a cursor, plus content-free removal tombstones. Live
 *  rows are the only readable `items` rows (RLS); a removed/expired post is
 *  represented by its `item_removals` row so catch-up can drop it without
 *  regaining its text or photo path. */
export async function getItemsSince(boardId: string, since: string): Promise<ItemWithAuthor[]> {
  const [items, removals] = await Promise.all([
    supabase
      .from('items')
      .select(ITEM_SELECT)
      .eq('board_id', boardId)
      .gt('updated_at', since)
      .order('created_at', { ascending: true }),
    supabase
      .from('item_removals')
      .select('item_id, board_id, deleted_at, updated_at')
      .eq('board_id', boardId)
      .gt('updated_at', since),
  ]);
  if (items.error) raise(items.error);
  if (removals.error) raise(removals.error);
  return [
    ...(items.data ?? []).map(mapItem),
    ...(removals.data ?? []).map(mapRemoval),
  ];
}

const ENTRIES_PAGE = 1000;

/** All live list entries for a board. RLS already scopes this to live parent
 *  items (removed/expired lists are excluded); pages keep PostgREST's
 *  `max_rows = 1000` from silently truncating a large board. */
export async function getEntries(boardId: string): Promise<ListEntry[]> {
  const all: ListEntry[] = [];
  for (let from = 0; ; from += ENTRIES_PAGE) {
    const { data, error } = await supabase
      .from('list_entries')
      .select('*')
      .eq('board_id', boardId)
      .order('position', { ascending: true })
      .order('id', { ascending: true })
      .range(from, from + ENTRIES_PAGE - 1);
    if (error) raise(error);
    const rows = data ?? [];
    all.push(...rows.map(mapEntry));
    if (rows.length < ENTRIES_PAGE) break;
  }
  return all;
}

export async function getRemovedItems(boardId: string): Promise<ItemWithAuthor[]> {
  const { data, error } = await supabase.rpc('list_removed_items', { p_board_id: boardId });
  if (error) raise(error);
  return (data ?? []).map(mapItem);
}

// ---------------------------------------------------------------------------
// Decorations (magnets) and pack catalogue
// ---------------------------------------------------------------------------

/** All magnets (door- and note-anchored) for a board. */
export async function getDecorations(boardId: string): Promise<{ magnets: Magnet[] }> {
  const { data, error } = await supabase
    .from('board_magnets')
    .select('*')
    .eq('board_id', boardId)
    .order('z', { ascending: true });
  if (error) raise(error);
  return { magnets: (data ?? []).map(mapMagnet) };
}

/** Live pack artwork (magnets, stickers, papers, …) for the shop and tray. */
export async function getPackArt(): Promise<PackArt[]> {
  const { data, error } = await supabase.from('pack_art').select('*');
  if (error) raise(error);
  return (data ?? []).map(mapPackArt);
}

/** Live packs in shop order. */
export async function getPacks(): Promise<Pack[]> {
  const { data, error } = await supabase
    .from('pack_catalog')
    .select('*')
    .order('sort', { ascending: true })
    .order('name', { ascending: true });
  if (error) raise(error);
  return (data ?? []).map(mapPack);
}

/** Every paper a live theme pack offers, with a board-usable flag. Used by the
 *  composer picker and by the board to resolve a note's stored paper key.
 *  Unavailable papers stay in the list so existing notes keep rendering. */
export async function getPaperOptions(boardId: string): Promise<PaperOption[]> {
  const { data, error } = await supabase
    .from('pack_catalog')
    .select('id, name, spec, sort')
    // Retired packs stay available to owners and their boards; RLS decides
    // which rows the caller can actually read. Drafts stay out of the picker.
    .in('status', ['live', 'retired'])
    .eq('kind', 'theme')
    .order('sort', { ascending: true })
    .order('name', { ascending: true });
  if (error) raise(error);

  const rows = (data ?? []).filter((row: any) => row.id !== 'starter');
  // Let an ownership-check failure reject the whole load so usePapers keeps
  // its previous cache instead of persisting successful pack checks as
  // unavailable for the cache TTL. One batched RPC instead of one per pack.
  const usable = rows.length > 0
    ? await boardCanUseMany(boardId, rows.map((row: any) => String(row.id)))
    : {};

  const options: PaperOption[] = [];
  rows.forEach((row: any) => {
    const papers = Array.isArray(row.spec?.papers) ? row.spec.papers : [];
    papers.forEach((paper: any) => {
      if (!paper || typeof paper !== 'object' || typeof paper.bg !== 'string') return;
      if (typeof paper.id !== 'string' || !paper.id) return;
      const paperId = paper.id;
      options.push({
        key: `${row.id}:${paperId}`,
        packId: row.id,
        packName: String(row.name ?? row.id),
        paperId,
        name: String(paper.name ?? paperId),
        bg: paper.bg,
        ink: typeof paper.ink === 'string' ? paper.ink : '#3E362E',
        texture: typeof paper.texture === 'string' ? paper.texture : undefined,
        header: typeof paper.header === 'string' ? paper.header : undefined,
        holders: holderStylesForSpec(row.spec),
        fastener: typeof paper.fastener === 'string' ? paper.fastener : undefined,
        available: usable[String(row.id)] === true,
      });
    });
  });
  return options;
}

function mapShopCardArt(row: any): ShopCardArt {
  return {
    artId: String(row?.artId ?? ''),
    packId: String(row?.packId ?? ''),
    kind: row?.kind as ShopCardArt['kind'],
    label: String(row?.label ?? ''),
    path: String(row?.path ?? ''),
  };
}

function mapShopBundleItem(row: any): ShopBundleItem {
  return {
    id: String(row?.id ?? ''),
    name: String(row?.name ?? ''),
    kind: row?.kind as ShopBundleItem['kind'],
    storeProductId: row?.storeProductId ?? null,
    saleStoreProductId: row?.saleStoreProductId ?? null,
    cardArt: Array.isArray(row?.cardArt) ? row.cardArt.map(mapShopCardArt) : [],
    owned: row?.owned === true,
  };
}

function mapShopCategory(row: any): ShopCategory {
  return {
    id: String(row?.id ?? ''),
    title: String(row?.title ?? ''),
    chipLabel: row?.chipLabel ?? null,
    cardTag: row?.cardTag ?? null,
    layout: row?.layout === 'row' ? 'row' : 'grid',
  };
}

function mapShopPack(row: any): ShopPack {
  return {
    id: String(row?.id ?? ''),
    categoryId: row?.categoryId ?? null,
    kind: row?.kind as ShopPack['kind'],
    name: String(row?.name ?? ''),
    blurb: row?.blurb ?? null,
    storeProductId: row?.storeProductId ?? null,
    saleStoreProductId: row?.saleStoreProductId ?? null,
    saleUntil: row?.saleUntil ?? null,
    saleLabel: row?.saleLabel ?? null,
    priceLabel: row?.priceLabel ?? null,
    availableUntil: row?.availableUntil ?? null,
    badgeText: row?.badgeText ?? null,
    cardArt: Array.isArray(row?.cardArt) ? row.cardArt.map(mapShopCardArt) : [],
    cardBg: row?.cardBg ?? null,
    cardTag: row?.cardTag ?? null,
    itemCount: Number(row?.itemCount ?? 0),
    bundleOf: Array.isArray(row?.bundleOf)
      ? row.bundleOf.filter((id: unknown): id is string => typeof id === 'string')
      : null,
    bundleItems: Array.isArray(row?.bundleItems) ? row.bundleItems.map(mapShopBundleItem) : [],
    featured: row?.featured === true,
    hidden: row?.hidden === true,
    owned: row?.owned === true,
  };
}

/**
 * Server-filtered shop catalogue (docs/SHOP.md §3). `renderer` is the highest
 * pack renderer this build understands; `region` is an ISO country code.
 */
export async function getShop(
  renderer: number,
  region: string | null,
  boardId: string | null = null,
): Promise<ShopData> {
  const { data, error } = await supabase.rpc('get_shop', {
    p_renderer: renderer,
    p_region: region,
    p_board_id: boardId,
  } as never);
  if (error) raise(error);
  const row = (data ?? {}) as any;
  return {
    categories: Array.isArray(row.categories) ? row.categories.map(mapShopCategory) : [],
    packs: Array.isArray(row.packs) ? row.packs.map(mapShopPack) : [],
    hiddenForUpdate: Number(row.hiddenForUpdate ?? 0),
  };
}

function mapPackArtJson(row: any): PackArt {
  return {
    artId: String(row?.artId ?? ''),
    packId: String(row?.packId ?? ''),
    kind: row?.kind as PackArt['kind'],
    label: String(row?.label ?? ''),
    path: String(row?.path ?? ''),
    w: row?.w ?? null,
    h: row?.h ?? null,
    status: row?.status ?? 'live',
    sort: row?.sort ?? 100,
    type: (row?.type as PackArtType) ?? 'object',
  };
}

function mapSpec(value: unknown): PackSpec {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as PackSpec)
    : {};
}

/** One pack's detail: same visibility/ownership as the shop, plus spec + art. */
export async function getPackDetail(
  packId: string,
  renderer: number,
  region: string | null,
  boardId: string | null = null,
): Promise<PackDetail | null> {
  const { data, error } = await supabase.rpc('get_pack_detail', {
    p_pack_id: packId,
    p_renderer: renderer,
    p_region: region,
    p_board_id: boardId,
  } as never);
  if (error) raise(error);
  if (!data || typeof data !== 'object') return null;
  const row = data as any;
  if (!row.pack) return null;
  const pack: PackDetailPack = {
    ...mapShopPack(row.pack),
    spec: mapSpec(row.pack.spec),
  };
  const seen = new Set<string>();
  const art: PackArt[] = (Array.isArray(row.art) ? row.art.map(mapPackArtJson) : []).filter(
    (item: PackArt) => {
      if (!item.artId || seen.has(item.artId)) return false;
      seen.add(item.artId);
      return true;
    },
  );
  return { pack, art };
}

/** Ask the sync-purchases Edge Function to reconcile this caller's RevenueCat
 *  purchases into server entitlements (recovery for a missed webhook). */
export async function syncPurchases(): Promise<void> {
  const { error, response } = await supabase.functions.invoke('sync-purchases', {
    method: 'POST',
  });
  if (error) {
    let body = '';
    try {
      body = response instanceof Response ? await response.text() : '';
    } catch {
      // Unreadable body — fall back to status classification below.
    }
    raise(functionError(error, response, body));
  }
}

export type NewMagnet = {
  boardId: string;
  artId: string;
  x: number;
  y: number;
  itemId?: string | null;
  rotation?: number;
  giftNote?: string | null;
};

export async function placeMagnet(input: NewMagnet): Promise<Magnet> {
  const { data, error } = await supabase.rpc('place_magnet', {
    p_board_id: input.boardId,
    p_art_id: input.artId,
    p_x: input.x,
    p_y: input.y,
    p_item_id: input.itemId ?? null,
    p_rotation: input.rotation ?? 0,
    p_gift_note: input.giftNote ?? null,
  } as never);
  if (error) raise(error);
  return mapMagnet(data);
}

export async function moveMagnet(
  id: string,
  x: number,
  y: number,
  itemId: string | null,
  version: number,
): Promise<Magnet> {
  const { data, error } = await supabase.rpc('move_magnet', {
    p_id: id,
    p_x: x,
    p_y: y,
    p_item_id: itemId,
    p_expected_version: version,
  } as never);
  if (error) raise(error);
  return mapMagnet(data);
}

export async function removeMagnet(id: string): Promise<void> {
  const { error } = await supabase.rpc('remove_magnet', { p_id: id });
  if (error) raise(error);
}

/** True when the pack is free or any current member holds a live entitlement. */
export async function boardCanUse(boardId: string, packId: string): Promise<boolean> {
  const { data, error } = await supabase.rpc('board_can_use', {
    p_board_id: boardId,
    p_pack_id: packId,
  } as never);
  if (error) raise(error);
  return Boolean(data);
}

/** Batched board_can_use: one RPC for the shop poll, tray and paper picker. */
export async function boardCanUseMany(
  boardId: string,
  packIds: string[],
): Promise<Record<string, boolean>> {
  const ids = [...new Set(packIds.filter((id) => Boolean(id)))];
  if (ids.length === 0) return {};
  const { data, error } = await supabase.rpc('board_can_use_many' as never, {
    p_board_id: boardId,
    p_pack_ids: ids,
  } as never);
  if (error) raise(error);
  const row = (data && typeof data === 'object' ? data : {}) as Record<string, unknown>;
  const out: Record<string, boolean> = {};
  for (const id of ids) out[id] = row[id] === true;
  return out;
}

/** Owner-only door theme (H-1). */
export async function setBoardTheme(boardId: string, packId: string): Promise<void> {
  const { error } = await supabase.rpc('set_board_theme', {
    p_board_id: boardId,
    p_pack_id: packId,
  });
  if (error) raise(error);
}

export type DoorOption = {
  id: string;
  name: string;
  door: PackSpecDoor;
  owned: boolean;
  premium: boolean;
};

/** Door finishes for the settings picker: owned/free plus premium to preview. */
export async function getDoorOptions(boardId: string): Promise<DoorOption[]> {
  const { data, error } = await supabase.rpc('get_door_options' as never, {
    p_board_id: boardId,
  } as never);
  if (error) raise(error);
  return Array.isArray(data) ? (data as DoorOption[]) : [];
}

/** Owner-only door finish. `null` restores the plain board colour. */
export async function setBoardDoor(
  boardId: string,
  packId: string | null,
): Promise<void> {
  const { error } = await supabase.rpc('set_board_door' as never, {
    p_board_id: boardId,
    p_pack_id: packId,
  } as never);
  if (error) raise(error);
}

/** Owner-only: select a plain board colour and clear any pack door finish. */
export async function setBoardPlainDoor(
  boardId: string,
  color: BoardColor,
): Promise<void> {
  const { error } = await supabase.rpc('set_board_plain_door' as never, {
    p_board_id: boardId,
    p_color: color,
  } as never);
  if (error) raise(error);
}

/** Public URL for a pack-art Storage path (the `packs` bucket is public). */
export function packArtUrl(path: string): string {
  // pack_art.path already names the bucket (`packs/<pack>/v<n>/...`), but
  // getPublicUrl adds the bucket itself — strip it so the CDN path isn't
  // doubled into /public/packs/packs/...
  const objectPath = path.replace(/^\/?packs\//, '');
  return supabase.storage.from('packs').getPublicUrl(objectPath).data.publicUrl;
}

// ---------------------------------------------------------------------------
// Profile / account
// ---------------------------------------------------------------------------

export async function updateProfile(
  displayName: string,
  avatarPath?: string | null,
  clearAvatar = false,
): Promise<User> {
  const { data, error } = await supabase.rpc('update_profile', {
    p_display_name: displayName,
    p_avatar_path: avatarPath ?? null,
    p_clear_avatar: clearAvatar,
  } as never);
  if (error) raise(error);
  return mapUser(data as unknown as ProfileRow);
}

// ---------------------------------------------------------------------------
// Boards
// ---------------------------------------------------------------------------

export async function createBoard(
  name: string,
  color: BoardColor,
  timezone: string,
): Promise<Board> {
  const { data, error } = await supabase.rpc('create_board', {
    p_name: name,
    p_color: color,
    p_timezone: timezone,
  });
  if (error) raise(error);
  return mapBoard(data);
}

export async function renameBoard(id: string, name: string, color: BoardColor): Promise<void> {
  const { error } = await supabase.rpc('rename_board', { p_board_id: id, p_name: name, p_color: color });
  if (error) raise(error);
}

export async function deleteBoard(id: string): Promise<void> {
  const { error } = await supabase.rpc('delete_board', { p_board_id: id });
  if (error) raise(error);
}

export async function leaveBoard(id: string): Promise<void> {
  const { error } = await supabase.rpc('leave_board', { p_board_id: id });
  if (error) raise(error);
}

export async function removeMember(boardId: string, userId: string): Promise<void> {
  const { error } = await supabase.rpc('remove_member', { p_board_id: boardId, p_user_id: userId });
  if (error) raise(error);
}

export type BlockedMember = { userId: string; displayName: string; blockedAt: string };

function mapBlocked(row: any): BlockedMember {
  return { userId: row.user_id, displayName: row.display_name, blockedAt: row.blocked_at };
}

export async function blockMember(boardId: string, userId: string): Promise<void> {
  const { error } = await supabase.rpc('block_member', { p_board_id: boardId, p_user_id: userId });
  if (error) raise(error);
}

export async function unblockMember(boardId: string, userId: string): Promise<void> {
  const { error } = await supabase.rpc('unblock_member', { p_board_id: boardId, p_user_id: userId });
  if (error) raise(error);
}

export async function getBlocked(boardId: string): Promise<BlockedMember[]> {
  const { data, error } = await supabase.rpc('list_blocked', { p_board_id: boardId });
  if (error) raise(error);
  return (data ?? []).map(mapBlocked);
}

export async function reportPost(itemId: string, reason?: string | null): Promise<void> {
  const { error } = await supabase.rpc('report_post', {
    p_item_id: itemId,
    p_reason: reason ?? null,
  } as never);
  if (error) raise(error);
}

export type ReportedItem = ItemWithAuthor & {
  reportCount: number;
  reasons: string[];
  /** Display name of the post author (null when the author left). */
  authorName: string | null;
};

function mapReported(row: any): ReportedItem {
  const base = mapItem(row);
  const authorName =
    typeof row.author_name === 'string' && row.author_name ? row.author_name : null;
  return {
    ...base,
    authorName,
    reportCount: row.report_count ?? 0,
    reasons: Array.isArray(row.reasons) ? row.reasons.filter((r: unknown) => typeof r === 'string') : [],
  };
}

export async function removeAndBlock(itemId: string): Promise<void> {
  const { error } = await supabase.rpc('remove_and_block', { p_item_id: itemId });
  if (error) raise(error);
}

export async function getReportedItems(boardId: string): Promise<ReportedItem[]> {
  const { data, error } = await supabase.rpc('list_reported_items', { p_board_id: boardId });
  if (error) raise(error);
  return (data ?? []).map(mapReported);
}

export async function dismissReports(itemId: string): Promise<void> {
  const { error } = await supabase.rpc('dismiss_reports', { p_item_id: itemId });
  if (error) raise(error);
}

// ---------------------------------------------------------------------------
// Items
// ---------------------------------------------------------------------------

export type NewItem = {
  id: string;
  boardId: string;
  type: ItemType;
  color: ItemColor;
  /** Composer paper pick as '<pack_id>:<paper_id>'; null/absent = plain colour. */
  paperStyle?: string | null;
  body?: string | null;
  title?: string | null;
  eventAt?: string | null;
  place?: string | null;
  photoPath?: string | null;
  pinned?: boolean;
  entries?: { id: string; text: string }[];
  /** Share-extension attribution ("Shared from WhatsApp · Paul"). */
  sharedFromApp?: string | null;
  sharedFromAuthor?: string | null;
};

export async function postItem(input: NewItem): Promise<ItemWithAuthor> {
  // The generated arg types mark nullable columns as non-null strings; cast
  // the payload since the SQL functions accept NULL.
  if (input.paperStyle) {
    const { data, error } = await supabase.rpc('post_item_with_paper' as never, {
      p_id: input.id,
      p_board_id: input.boardId,
      p_type: input.type,
      p_color: input.color,
      p_body: input.body ?? null,
      p_title: input.title ?? null,
      p_event_at: input.eventAt ?? null,
      p_place: input.place ?? null,
      p_photo_path: input.photoPath ?? null,
      p_pinned: input.pinned ?? false,
      p_entries: (input.entries ?? null) as never,
      p_paper_style: input.paperStyle,
    } as never);
    if (error) raise(error);
    return mapItem(data);
  }
  const { data, error } = await supabase.rpc('post_item', {
    p_id: input.id,
    p_board_id: input.boardId,
    p_type: input.type,
    p_color: input.color,
    p_body: input.body ?? null,
    p_title: input.title ?? null,
    p_event_at: input.eventAt ?? null,
    p_place: input.place ?? null,
    p_photo_path: input.photoPath ?? null,
    p_pinned: input.pinned ?? false,
    p_entries: (input.entries ?? null) as never,
  } as never);
  if (error) raise(error);
  return mapItem(data);
}

export async function postSharedItem(input: NewItem): Promise<ItemWithAuthor> {
  const { data, error } = await supabase.rpc('post_shared_item', {
    p_id: input.id,
    p_board_id: input.boardId,
    p_type: input.type,
    p_color: input.color,
    p_body: input.body ?? null,
    p_title: input.title ?? null,
    p_event_at: input.eventAt ?? null,
    p_place: input.place ?? null,
    p_photo_path: input.photoPath ?? null,
    p_pinned: input.pinned ?? false,
    p_entries: (input.entries ?? null) as never,
    p_shared_from_app: input.sharedFromApp ?? null,
    p_shared_from_author: input.sharedFromAuthor ?? null,
  } as never);
  if (error) raise(error);
  return mapItem(data);
}

export type ItemEdit = {
  body?: string | null;
  title?: string | null;
  eventAt?: string | null;
  place?: string | null;
  color?: ItemColor;
};

/**
 * edit_item overwrites every field, so merge the patch with the item first —
 * otherwise editing just the text would blank the title/place/date and reset
 * the colour.
 */
export async function editItem(current: ItemWithAuthor, patch: ItemEdit): Promise<void> {
  const { error } = await supabase.rpc('edit_item', {
    p_id: current.id,
    p_expected_version: current.version,
    p_body: patch.body !== undefined ? patch.body : current.body,
    p_title: patch.title !== undefined ? patch.title : current.title,
    p_event_at: patch.eventAt !== undefined ? patch.eventAt : current.eventAt,
    p_place: patch.place !== undefined ? patch.place : current.place,
    p_color: patch.color ?? current.color,
  } as never);
  if (error) raise(error);
}

export type ListEditBatch = {
  title?: string | null;
  color?: ItemColor;
  /** The list's notes body. */
  body?: string | null;
  adds?: { id: string; text: string }[];
  edits?: { id: string; text: string }[];
  removes?: string[];
};

/** Atomic list edit: title/body/colour and every entry change in one RPC, so a
 *  partial failure can't duplicate or drop rows. */
export async function editList(item: ItemWithAuthor, batch: ListEditBatch): Promise<void> {
  const { error } = await supabase.rpc('edit_list', {
    p_item_id: item.id,
    p_expected_version: item.version,
    p_title: batch.title !== undefined ? batch.title : item.title,
    p_color: batch.color ?? item.color,
    p_body: batch.body !== undefined ? batch.body : item.body,
    p_adds: (batch.adds ?? []) as never,
    p_edits: (batch.edits ?? []) as never,
    p_removes: (batch.removes ?? []) as never,
  } as never);
  if (error) raise(error);
}

export async function setPinned(id: string, pinned: boolean): Promise<void> {
  const { error } = await supabase.rpc('set_pinned', { p_id: id, p_pinned: pinned });
  if (error) raise(error);
}

export async function setDone(id: string, done: boolean): Promise<void> {
  const { error } = await supabase.rpc('set_done', { p_id: id, p_done: done });
  if (error) raise(error);
}

export async function setItemPosition(id: string, x: number | null, y: number | null): Promise<void> {
  const { error } = await supabase.rpc('set_item_position', { p_id: id, p_x: x, p_y: y } as never);
  if (error) raise(error);
}

export async function keepLonger(id: string): Promise<void> {
  // keep_cycle extends +7d like keep_longer, but wraps back to the type's
  // standard lifetime once a full +7d step no longer fits under the cap,
  // so repeated Keep taps repeat the same cycle instead of dead-ending.
  const { error } = await supabase.rpc('keep_cycle', { p_id: id });
  if (error) raise(error);
}

export async function removeItem(id: string): Promise<void> {
  const { error } = await supabase.rpc('remove_item', { p_id: id });
  if (error) raise(error);
}

export async function restoreItem(id: string): Promise<void> {
  const { error } = await supabase.rpc('restore_item', { p_id: id });
  if (error) raise(error);
}

// ---------------------------------------------------------------------------
// List entries (ids are client-generated so retries are safe)
// ---------------------------------------------------------------------------

export async function addEntry(id: string, itemId: string, text: string): Promise<ListEntry> {
  const { data, error } = await supabase.rpc('add_entry', { p_id: id, p_item_id: itemId, p_text: text });
  if (error) raise(error);
  return mapEntry(data);
}

export async function setEntryChecked(id: string, checked: boolean): Promise<void> {
  const { error } = await supabase.rpc('set_entry_checked', { p_id: id, p_checked: checked });
  if (error) raise(error);
}

export async function editEntry(id: string, text: string): Promise<void> {
  const { error } = await supabase.rpc('edit_entry', { p_id: id, p_text: text });
  if (error) raise(error);
}

export async function removeEntry(id: string): Promise<void> {
  const { error } = await supabase.rpc('remove_entry', { p_id: id });
  if (error) raise(error);
}

// ---------------------------------------------------------------------------
// Invites
// ---------------------------------------------------------------------------

export async function getInviteLink(boardId: string): Promise<InviteLink> {
  const { data, error } = await supabase.rpc('get_invite_link', { p_board_id: boardId });
  if (error) raise(error);
  const row = data?.[0];
  if (!row) raise({ message: 'invite_invalid' });
  return { token: row!.token, code: row!.code, expiresAt: row!.expires_at };
}

export async function resetInviteLink(boardId: string): Promise<void> {
  const { error } = await supabase.rpc('reset_invite_link', { p_board_id: boardId });
  if (error) raise(error);
}

/** Pre-auth preview for the invite landing screen: link tokens only. */
export async function previewInviteToken(token: string): Promise<InvitePreview | null> {
  const { data, error } = await supabase.rpc('preview_invite_token', { p_token: token });
  if (error) raise(error);
  const row = data?.[0];
  if (!row) return null;
  return {
    boardName: row.board_name,
    invitedBy: row.invited_by,
    memberFirstNames: row.member_first_names ?? [],
    memberCount: row.member_count,
  };
}

export async function previewInvite(tokenOrCode: string): Promise<InvitePreview | null> {
  const { data, error } = await supabase.rpc('preview_invite', { p_token_or_code: tokenOrCode });
  if (error) raise(error);
  const row = data?.[0];
  if (!row) return null;
  return {
    boardName: row.board_name,
    invitedBy: row.invited_by,
    memberFirstNames: row.member_first_names ?? [],
    memberCount: row.member_count,
  };
}

export async function acceptInvite(
  tokenOrCode: string,
  nickname?: string | null,
): Promise<string | null> {
  const { data, error } = await supabase.rpc('accept_invite', {
    p_token_or_code: tokenOrCode,
    p_display_name: nickname ?? undefined,
  });
  if (error) raise(error);
  return data ?? null;
}

// ---------------------------------------------------------------------------
// Account lifecycle & linking (docs/plan.md §8 step 4, §5 delete_account)
// ---------------------------------------------------------------------------

export async function deleteAccount(): Promise<void> {
  // The `delete-account` Edge Function runs `delete_account()` as the user
  // (board cleanup) and then removes the auth user. Calling the RPC here too
  // would leave the caller's boards tidy but the account alive if the function
  // then failed, so the app only invokes the function.
  const { error, response } = await supabase.functions.invoke('delete-account', {
    method: 'POST',
  });
  if (error) {
    // Functions errors carry a generic message ("Edge Function returned a
    // non-2xx status code"), so read the real signal first: the function
    // body's own error text (our functions return stable strings like
    // `not authenticated` / `could not delete account`).
    let body = '';
    try {
      body = response instanceof Response ? await response.text() : '';
    } catch {
      // Unreadable body — fall back to status-based classification below.
    }
    raise(functionError(error, response, body));
  }
  await supabase.auth.signOut();
}

/**
 * Translate an Edge Function invocation failure into something raise() can
 * classify. A missing response means the request never reached the function
 * (not served, offline) — a network failure, not a mystery.
 */
function functionError(
  error: { message?: string; name?: string },
  response?: { status?: number } | Response | null,
  body = '',
): { message?: string; code?: string } {
  const status =
    response instanceof Response
      ? response.status
      : typeof response?.status === 'number'
        ? response.status
        : undefined;
  if (status === 410) return { message: 'account_gone' };
  if (status === 401 || status === 403 || status === 404) return { message: 'not_authenticated' };
  // Our functions answer failures as plain text (`could not delete account`);
  // a JSON body is the gateway talking (e.g. Kong's 503 `{"message":"name
  // resolution failed"}` when the function isn't served) — not usable signal.
  if (body.trim() && !looksLikeGatewayJson(body)) return { message: body.trim().slice(0, 200) };
  if (error?.name === 'FunctionsFetchError' || status === undefined) {
    throw new ApiError('network', error?.message ?? 'fetch failed');
  }
  if (status >= 500) {
    throw new ApiError('network', `function unreachable (HTTP ${status})`);
  }
  return error;
}

/** True when the body parses as a `{message: string}` JSON envelope — the
 *  gateway/proxy error shape, never our functions' plain-text errors. */
function looksLikeGatewayJson(body: string): boolean {
  try {
    const parsed: unknown = JSON.parse(body);
    return (
      typeof parsed === 'object' &&
      parsed !== null &&
      typeof (parsed as { message?: unknown }).message === 'string'
    );
  } catch {
    return false;
  }
}

type OAuthProvider = 'apple' | 'google';

/** True while an in-app OAuth flow is exchanging a code. The `/auth` route
 *  checks this so Android (where the redirect can also land in the app) doesn't
 *  exchange the same PKCE code twice. */
let authFlowActive = false;
export function isAuthFlowActive(): boolean {
  return authFlowActive;
}

/** Shared native OAuth flow for `linkIdentity` / `signInWithOAuth`. In RN the
 *  call returns the provider URL instead of redirecting, so we open it in an
 *  auth session and exchange the returned code. Throws `AuthCancelledError`
 *  when the user dismisses the browser; raises the provider error otherwise. */
async function oauthFlow(mode: 'link' | 'signin', provider: OAuthProvider): Promise<void> {
  authFlowActive = true;
  try {
    const redirectTo = Linking.createURL('auth');
    const options = { redirectTo, skipBrowserRedirect: true };
    const { data, error } =
      mode === 'link'
        ? await supabase.auth.linkIdentity({ provider, options })
        : await supabase.auth.signInWithOAuth({ provider, options });
    if (error) raise(error);
    if (!data?.url) return;
    const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
    if (result.type !== 'success' || !result.url) throw new AuthCancelledError();
    const url = new URL(result.url);
    const providerError =
      url.searchParams.get('error_description') || url.searchParams.get('error');
    if (providerError) raise({ message: providerError });
    const code = url.searchParams.get('code');
    if (code) {
      const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
      if (exchangeError) raise(exchangeError);
    }
    // Confirm the change actually took effect before reporting success.
    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();
    if (userError || !user) raise({ message: userError?.message ?? 'not_authenticated' });
  } finally {
    authFlowActive = false;
  }
}

/** Add a sign-in method to the current (anonymous) account. */
export async function linkProvider(provider: OAuthProvider): Promise<void> {
  await oauthFlow('link', provider);
}

/** Sign in to an existing account (restores its boards on a new device). */
export async function signInProvider(provider: OAuthProvider): Promise<void> {
  await oauthFlow('signin', provider);
}

/** True when the error means the identity already belongs to another account
 *  (linking it here would orphan one side or the other — no merging in v1). */
export function isIdentityConflict(error: unknown): boolean {
  const message =
    error instanceof ApiError
      ? error.message
      : String((error as { message?: string })?.message ?? error);
  return /identity_already_exists|email_exists/i.test(message);
}

/** The signed-in account's email and provider, for the profile screen. */
export async function myAccount(): Promise<{ email: string | null; provider: string | null }> {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const identities = (user as { identities?: { provider?: string }[] } | null)?.identities;
  return { email: user?.email ?? null, provider: identities?.[0]?.provider ?? null };
}

/** Send a 6-digit sign-in/up code. Creates the account if it doesn't exist —
 *  one flow, no separate sign-up vs sign-in. No redirect: the code works even
 *  when the email is opened on another device. */
export async function sendSignupCode(email: string, captchaToken?: string): Promise<void> {
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: { shouldCreateUser: true, captchaToken },
  });
  if (error) raise(error);
}

/** Redeem a 6-digit code from sendSignupCode. */
export async function verifySignupCode(email: string, token: string): Promise<void> {
  const { error } = await supabase.auth.verifyOtp({ email, token, type: 'email' });
  if (error) raise(error);
  // Confirm a session actually exists before reporting success.
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();
  if (userError || !user) raise({ message: userError?.message ?? 'not_authenticated' });
}

/** Start attaching an email to the current (guest) account; the code that
 *  arrives confirms it via confirmEmailChange. */
export async function requestEmailChange(email: string): Promise<void> {
  const { error } = await supabase.auth.updateUser({ email });
  if (error) raise(error);
}

/** Confirm a pending email change with its 6-digit code. */
export async function confirmEmailChange(email: string, token: string): Promise<void> {
  const { error } = await supabase.auth.verifyOtp({ email, token, type: 'email_change' });
  if (error) raise(error);
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();
  if (userError || !user) raise({ message: userError?.message ?? 'not_authenticated' });
}

// ---------------------------------------------------------------------------
// Storage (signed URLs for private buckets)
// ---------------------------------------------------------------------------

/** Signed URL for a private board photo. Kept short (15 minutes) so a URL
 *  copied off the device (or held by someone removed from the board) expires
 *  quickly; the app downloads into its own local cache and renders that file
 *  instead of keeping the URL. */
export async function signedPhotoUrl(path: string, expiresIn = 900): Promise<string | null> {
  const { data, error } = await supabase.storage.from('board-photos').createSignedUrl(path, expiresIn);
  if (error || !data?.signedUrl) return null;
  return data.signedUrl;
}

export async function uploadPhoto(boardId: string, itemId: string, fileUri: string): Promise<string> {
  // Every upload is bound to a server-issued intent, and the bytes go through
  // the upload-photo Edge Function — never a direct storage write. The
  // function decodes the image (rejecting non-images), downsizes, re-encodes
  // as JPEG (stripping EXIF/GPS), and stores it at the intent path. Client-
  // side preparePhoto still runs first so oversized originals never cross the
  // network; the server re-validates regardless.
  const { data: path, error: intentError } = await supabase.rpc('start_photo_upload', {
    p_board_id: boardId,
    p_item_id: itemId,
  });
  if (intentError) raise(intentError);
  if (!path) raise({ message: 'invalid_input' });
  const preparedUri = await preparePhoto(fileUri);
  // The bytes travel via expo-file-system's native multipart upload, NOT via
  // fetch + FormData: React Native's fetch rejects the `{ uri, name, type }`
  // file-part convention ("Unsupported FormDataPart implementation"), so
  // functions.invoke can never send the file from a device.
  const functionsUrl = `${(process.env.EXPO_PUBLIC_SUPABASE_URL ?? '').replace(/\/+$/, '')}/functions/v1/upload-photo`;
  const {
    data: { session },
  } = await supabase.auth.getSession();
  let result: UploadResult;
  try {
    result = await new File(preparedUri).upload(functionsUrl, {
      uploadType: UploadType.MULTIPART,
      fieldName: 'file',
      mimeType: 'image/jpeg',
      parameters: { path },
      headers: {
        apikey: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '',
        ...(session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : {}),
      },
    });
  } catch (e) {
    // The native transfer failed before any HTTP response (offline, DNS,
    // unreadable file) — the same network signal the fetch path produced.
    throw new ApiError('network', (e as { message?: string })?.message ?? 'upload failed');
  }
  if (result.status < 200 || result.status >= 300) {
    // Same error translation as delete-account: the function answers
    // failures as stable plain-text strings (`invalid_input`, `not_member`,
    // `could not upload photo`).
    const bodyText = result.body ?? '';
    console.error('[uploadPhoto] upload failed:', {
      status: result.status,
      body: bodyText.slice(0, 200),
    });
    raise(functionError({ message: 'upload failed' }, { status: result.status }, bodyText));
  }
  return path;
}
