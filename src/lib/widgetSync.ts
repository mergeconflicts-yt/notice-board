import { Platform } from 'react-native';
import { Directory, File } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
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

const MAX_BOARDS = 20;
const MAX_NOTES = 4;
const MAX_TEXT = 140;
/** WidgetKit rejects archives with images over ~1Mpx. */
const WIDGET_PHOTO_MAX_SIDE = 600;
const PHOTO_PREFIX = 'board-photo-v2-';

function oneLine(value: string | null | undefined): string {
  return (value ?? '').replace(/\s+/g, ' ').trim();
}

function noteText(note: { type: string; text: string }): string {
  const text = oneLine(note.text);
  if (text) return text.slice(0, MAX_TEXT);
  if (note.type === 'photo') return 'Photo';
  return '';
}

/** Very subtle darkening for the widget background gradient. */
function doorShade(hex: string): string {
  const value = hex.replace('#', '');
  if (!/^[0-9a-f]{6}$/i.test(value)) return hex;
  const n = parseInt(value, 16);
  const channel = (shift: number) =>
    Math.max(0, Math.round((((n >> shift) & 0xff) * 0.94)));
  const r = channel(16).toString(16).padStart(2, '0');
  const g = channel(8).toString(16).padStart(2, '0');
  const b = channel(0).toString(16).padStart(2, '0');
  return `#${r}${g}${b}`;
}

type EventParts = {
  chip: string;
  dateLine: string;
  time: string;
  value: string;
};

function eventParts(
  eventAt: string | null,
  timezone: string | null,
): EventParts | null {
  if (!eventAt) return null;
  const date = new Date(eventAt);
  if (Number.isNaN(date.getTime())) return null;
  const timeZone = timezone || undefined;
  try {
    const dateKey = new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
    const now = new Date();
    const nowKey = dateKey.format(now);
    const eventKey = dateKey.format(date);
    const tomorrowKey = dateKey.format(
      new Date(now.getTime() + 24 * 60 * 60 * 1000),
    );
    const weekday = new Intl.DateTimeFormat(undefined, {
      weekday: 'short',
      timeZone,
    }).format(date);
    const day = new Intl.DateTimeFormat(undefined, {
      day: 'numeric',
      timeZone,
    }).format(date);
    const month = new Intl.DateTimeFormat(undefined, {
      month: 'short',
      timeZone,
    }).format(date);
    const time = new Intl.DateTimeFormat(undefined, {
      hour: '2-digit',
      minute: '2-digit',
      timeZone,
    }).format(date);
    const dateLine = `${weekday} ${day} ${month}`;

    let chip = 'Upcoming';
    let value = `${day} ${month}`;
    if (eventKey === nowKey) {
      const hour = Number(
        new Intl.DateTimeFormat('en-GB', {
          hour: 'numeric',
          hour12: false,
          timeZone,
        }).format(date),
      );
      chip = 'Today';
      value = hour >= 17 ? 'Tonight' : 'Today';
    } else if (eventKey === tomorrowKey) {
      chip = 'Tomorrow';
      value = 'Tomorrow';
    } else {
      const days = Math.round(
        (Date.parse(`${eventKey}T00:00:00Z`) -
          Date.parse(`${nowKey}T00:00:00Z`)) /
          (24 * 60 * 60 * 1000),
      );
      if (days >= 0 && days < 7) {
        chip = weekday;
        value = weekday;
      } else if (days < 0) {
        chip = 'Past';
      }
    }
    return { chip, dateLine, time, value };
  } catch {
    return null;
  }
}

function photoFileName(photoPath: string): string {
  let hash = 5381;
  for (let i = 0; i < photoPath.length; i += 1) {
    hash = ((hash * 33) ^ photoPath.charCodeAt(i)) >>> 0;
  }
  return `${PHOTO_PREFIX}${hash.toString(36)}.jpg`;
}

/** WidgetKit rejects archives with images over ~1Mpx, so downscale first. */
async function widgetSizedPhoto(local: string): Promise<string> {
  try {
    const probe = await ImageManipulator.manipulate(local).renderAsync();
    const width = probe.width ?? 0;
    const height = probe.height ?? 0;
    const longest = Math.max(width, height);
    if (!width || !height || longest <= WIDGET_PHOTO_MAX_SIDE) return local;
    const scale = WIDGET_PHOTO_MAX_SIDE / longest;
    const resized = ImageManipulator.manipulate(local).resize({
      width: Math.round(width * scale),
      height: Math.round(height * scale),
    });
    const image = await resized.renderAsync();
    const saved = await image.saveAsync({
      compress: 0.8,
      format: SaveFormat.JPEG,
    });
    return saved.uri;
  } catch (e) {
    console.warn('[widgetPhoto] resize failed', e);
    return local;
  }
}

const activePhotos = new Set<string>();

async function sharedPhotoUri(photoPath: string): Promise<string | null> {
  if (Platform.OS !== 'ios') return null;
  try {
    const cached = await cachedPhotoUri(photoPath);
    if (!cached) return null;
    const local = await widgetSizedPhoto(cached);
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
      if (
        entry.name.startsWith('board-photo') &&
        !activePhotos.has(entry.name)
      ) {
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

function noteTitle(note: WidgetBoardRow['notes'][number]): string {
  if (note.type === 'date') return oneLine(note.title) || 'Date';
  if (note.type === 'list') return oneLine(note.title) || 'List';
  if (note.type === 'photo') return oneLine(note.body) || 'Photo';
  return oneLine(note.text) || 'Note';
}

async function toWidgetBoard(row: WidgetBoardRow): Promise<BoardWidgetBoard> {
  const color = row.color in boardColors ? row.color : ('sage' as BoardColor);
  const door = boardColors[color];
  const rawNotes = (row.notes ?? []).slice(0, MAX_NOTES);
  const photoTargets = rawNotes
    .slice(0, 2)
    .filter((note) => note.type === 'photo' && note.photoPath);
  const photoUris = new Map(
    await Promise.all(
      photoTargets.map(async (note) => {
        const uri = note.photoPath
          ? await sharedPhotoUri(note.photoPath)
          : null;
        return [note.id, uri ?? ''] as const;
      }),
    ),
  );

  const notes: BoardWidgetNote[] = rawNotes.map((note) => {
    const paper = noteColors[note.color] ?? noteColors.paper;
    const event = eventParts(note.eventAt, row.timezone);
    const remaining = Math.max(0, note.entryCount - note.checkedCount);
    const title = noteTitle(note);
    let chipLabel = 'New';
    if (note.type === 'date' && event) chipLabel = event.chip;
    else if (note.pinned) chipLabel = 'Pinned';
    else if (note.type === 'list') chipLabel = 'List';
    else if (note.type === 'photo') chipLabel = 'Photo';

    let heroMeta = '';
    let afterValue = '';
    if (note.type === 'date') {
      heroMeta = event?.time ?? '';
      afterValue = event?.value ?? '';
    } else if (note.type === 'list') {
      heroMeta = note.entryCount > 0 ? (remaining > 0 ? `${remaining} left` : 'Done') : '';
      afterValue = note.entryCount > 0 ? (remaining > 0 ? `${remaining} left` : 'Done') : '';
    } else if (note.type === 'photo' || note.type === 'note') {
      afterValue = 'New';
    }

    return {
      id: note.id,
      type: note.type,
      text: noteText(note),
      title,
      chipLabel,
      dateLine: event?.dateLine ?? '',
      heroMeta,
      afterValue,
      entries: (note.entries ?? []).map((entry) => ({
        text: oneLine(entry.text),
        checked: entry.checked === true,
      })),
      entryCount: Number.isFinite(note.entryCount) ? note.entryCount : 0,
      checkedCount: Number.isFinite(note.checkedCount) ? note.checkedCount : 0,
      photoUri: photoUris.get(note.id) ?? '',
      paper: paper.bg,
      paperInk: paper.ink,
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
    updatedAtMs: Date.parse(row.updatedAt) || 0,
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
