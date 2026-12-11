import { Platform } from 'react-native';
import { Directory, File } from 'expo-file-system';
import { getWidgetBoards, type WidgetBoardRow } from './api';
import { cachedPhotoUri } from './photoCache';
import { recallBoard } from './lastBoard';
import { boardColors, doorInk, doorSoft, noteColors } from '../theme';
import type { BoardColor } from '../types';
import type {
  BoardWidgetBoard,
  BoardWidgetNote,
  BoardWidgetProps,
} from '../widgets/BoardWidget';
import type { WidgetConfigurationEnum } from 'expo-widgets';

/** Keep the payload small enough for a widget timeline snapshot. */
const MAX_BOARDS = 20;
const MAX_NOTES = 3;
const MAX_TEXT = 140;
/** Only the hero note per board gets a shared photo file. */
const PHOTO_PREFIX = 'board-photo-';

function oneLine(value: string | null | undefined): string {
  return (value ?? '').replace(/\s+/g, ' ').trim();
}

function noteText(note: { type: string; text: string }): string {
  const text = oneLine(note.text);
  if (text) return text.slice(0, MAX_TEXT);
  if (note.type === 'photo') return 'Photo';
  return '';
}

/** Darken a #rrggbb door colour for the widget's soft gradient. */
function doorShade(hex: string): string {
  const value = hex.replace('#', '');
  if (!/^[0-9a-f]{6}$/i.test(value)) return hex;
  const n = parseInt(value, 16);
  const channel = (shift: number) =>
    Math.max(0, Math.round((((n >> shift) & 0xff) * 0.86)));
  const r = channel(16).toString(16).padStart(2, '0');
  const g = channel(8).toString(16).padStart(2, '0');
  const b = channel(0).toString(16).padStart(2, '0');
  return `#${r}${g}${b}`;
}

type EventParts = { month: string; day: string; time: string };

/** Format an event in the board's timezone, not the device's. */
function eventParts(
  eventAt: string | null,
  timezone: string | null,
): EventParts | null {
  if (!eventAt) return null;
  const date = new Date(eventAt);
  if (Number.isNaN(date.getTime())) return null;
  const timeZone = timezone || undefined;
  try {
    return {
      month: new Intl.DateTimeFormat(undefined, {
        month: 'short',
        timeZone,
      }).format(date),
      day: new Intl.DateTimeFormat(undefined, {
        day: 'numeric',
        timeZone,
      }).format(date),
      time: new Intl.DateTimeFormat(undefined, {
        hour: '2-digit',
        minute: '2-digit',
        timeZone,
      }).format(date),
    };
  } catch {
    return null;
  }
}

function summaryFor(
  note: WidgetBoardRow['notes'][number],
  event: EventParts | null,
): string {
  if (note.type === 'list') {
    const title = oneLine(note.title) || 'List';
    return note.entryCount > 0
      ? `${title} · ${note.checkedCount}/${note.entryCount}`
      : title;
  }
  if (note.type === 'date') {
    const title = oneLine(note.title) || 'Date';
    return event ? `${event.day} ${event.month} · ${title}` : title;
  }
  if (note.type === 'photo') return oneLine(note.body) || 'Photo';
  return oneLine(note.text) || 'Note';
}

/** Stable filename for a storage path, so repeated syncs reuse the copy. */
function photoFileName(photoPath: string): string {
  let hash = 5381;
  for (let i = 0; i < photoPath.length; i += 1) {
    hash = ((hash * 33) ^ photoPath.charCodeAt(i)) >>> 0;
  }
  return `${PHOTO_PREFIX}${hash.toString(36)}.jpg`;
}

/** Names written during the current sync, used to sweep stale copies. */
const activePhotos = new Set<string>();

async function sharedPhotoUri(photoPath: string): Promise<string | null> {
  if (Platform.OS !== 'ios') return null;
  try {
    const local = await cachedPhotoUri(photoPath);
    if (!local) return null;
    const { widgetsDirectory } = await import('expo-widgets');
    if (!widgetsDirectory) return null;
    const name = photoFileName(photoPath);
    activePhotos.add(name);
    const destination = new File(widgetsDirectory, name);
    if (destination.exists) return destination.uri;
    await new File(local).copy(destination);
    return destination.uri;
  } catch {
    return null;
  }
}

async function pruneSharedPhotos(): Promise<void> {
  if (Platform.OS !== 'ios') return;
  try {
    const { widgetsDirectory } = await import('expo-widgets');
    if (!widgetsDirectory) return;
    for (const entry of new Directory(widgetsDirectory).list()) {
      if (entry.name.startsWith(PHOTO_PREFIX) && !activePhotos.has(entry.name)) {
        try {
          entry.delete();
        } catch {
          // Best-effort cleanup only.
        }
      }
    }
  } catch {
    // The widget directory may not exist in this build.
  }
}

async function toWidgetBoard(row: WidgetBoardRow): Promise<BoardWidgetBoard> {
  const color = row.color in boardColors ? row.color : ('sage' as BoardColor);
  const door = boardColors[color];
  const rawNotes = (row.notes ?? []).slice(0, MAX_NOTES);
  const head = rawNotes.find((note) => note.pinned) ?? rawNotes[0];
  const photoUri =
    head?.type === 'photo' && head.photoPath
      ? await sharedPhotoUri(head.photoPath)
      : null;

  const notes: BoardWidgetNote[] = rawNotes.map((note) => {
    const paper = noteColors[note.color] ?? noteColors.paper;
    const event = eventParts(note.eventAt, row.timezone);
    return {
      id: note.id,
      type: note.type,
      text: noteText(note),
      summary: summaryFor(note, event),
      author: oneLine(note.author) || 'Someone',
      pinned: note.pinned === true,
      title: oneLine(note.title),
      entries: (note.entries ?? []).map((entry) => ({
        text: oneLine(entry.text),
        checked: entry.checked === true,
      })),
      entryCount: Number.isFinite(note.entryCount) ? note.entryCount : 0,
      checkedCount: Number.isFinite(note.checkedCount) ? note.checkedCount : 0,
      eventMonth: event?.month ?? '',
      eventDay: event?.day ?? '',
      eventTime: event?.time ?? '',
      photoUri: (note.id === head?.id ? photoUri : null) ?? '',
      paper: paper.bg,
      paperInk: paper.ink,
      paperShadow: paper.shadow,
    };
  });

  return {
    id: row.id,
    name: oneLine(row.name) || 'Our fridge',
    door,
    doorDeep: doorShade(door),
    ink: doorInk(color),
    soft: doorSoft(color),
    count: Number.isFinite(row.count) ? row.count : notes.length,
    notes,
  };
}

async function widget() {
  if (Platform.OS !== 'ios') return null;
  const module = await import('../widgets/BoardWidget');
  return module.default;
}

let inFlight: Promise<void> | null = null;
let rerun = false;

/**
 * Refresh the widget snapshot and fridge picker from the server. Coalesces
 * concurrent calls and always ends on the newest read. Widget updates are
 * best-effort: a missing build/extension, a signed-out session or an
 * un-migrated backend must never surface an error in the app.
 */
export function syncWidgets(): Promise<void> {
  if (inFlight) {
    rerun = true;
    return inFlight;
  }
  inFlight = (async () => {
    try {
      const BoardWidget = await widget();
      if (!BoardWidget) return;
      const [rows, lastId] = await Promise.all([
        getWidgetBoards(),
        recallBoard().catch(() => null),
      ]);
      activePhotos.clear();
      const visible = [...rows]
        .sort((a, b) => a.name.localeCompare(b.name))
        .slice(0, MAX_BOARDS);
      const boards = await Promise.all(visible.map(toWidgetBoard));
      const props: BoardWidgetProps = {
        boards,
        defaultBoardId:
          lastId && boards.some((board) => board.id === lastId)
            ? lastId
            : (boards[0]?.id ?? ''),
      };
      BoardWidget.updateSnapshot(props);
      await pruneSharedPhotos();

      const options: WidgetConfigurationEnum[] = [
        { name: 'Last opened', value: 'auto' },
        ...boards.map((board) => ({ name: board.name, value: board.id })),
      ];
      BoardWidget.setConfigurationParameterEnum('board', options);
    } catch {
      // Keep the last good snapshot. The widget is optional.
    } finally {
      inFlight = null;
      if (rerun) {
        rerun = false;
        void syncWidgets();
      }
    }
  })();
  return inFlight;
}

/** Remove all fridge data from the widget (sign-out / account deletion). */
export async function clearWidgets(): Promise<void> {
  try {
    const BoardWidget = await widget();
    if (!BoardWidget) return;
    BoardWidget.updateSnapshot({ boards: [], defaultBoardId: '' });
    BoardWidget.setConfigurationParameterEnum('board', [
      { name: 'Last opened', value: 'auto' },
    ]);
  } catch {
    // The widget may not exist in this build (Expo Go, web).
  }
}
