import { Platform } from 'react-native';
import { getWidgetBoards } from './api';
import { recallBoard } from './lastBoard';
import { boardColors, doorInk, doorSoft, noteColors } from '../theme';
import type { BoardColor, ItemColor } from '../types';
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

function oneLine(value: string | null | undefined): string {
  return (value ?? '').replace(/\s+/g, ' ').trim();
}

function noteText(note: {
  type: string;
  text: string;
}): string {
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

function toWidgetBoard(row: {
  id: string;
  name: string;
  color: BoardColor;
  count: number;
  notes: {
    id: string;
    type: string;
    color: ItemColor;
    text: string;
    author: string;
    pinned: boolean;
  }[];
}): BoardWidgetBoard {
  const color = row.color in boardColors ? row.color : ('sage' as BoardColor);
  const door = boardColors[color];
  const notes: BoardWidgetNote[] = (row.notes ?? [])
    .slice(0, MAX_NOTES)
    .map((note) => {
      const paper = noteColors[note.color] ?? noteColors.paper;
      return {
        id: note.id,
        type: note.type,
        text: noteText(note),
        author: oneLine(note.author) || 'Someone',
        pinned: note.pinned === true,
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
      const visible = [...rows]
        .sort((a, b) => a.name.localeCompare(b.name))
        .slice(0, MAX_BOARDS);
      const boards = visible.map(toWidgetBoard);
      const props: BoardWidgetProps = {
        boards,
        defaultBoardId: lastId && boards.some((b) => b.id === lastId) ? lastId : boards[0]?.id ?? null,
      };
      BoardWidget.updateSnapshot(props);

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
    BoardWidget.updateSnapshot({ boards: [], defaultBoardId: null });
    BoardWidget.setConfigurationParameterEnum('board', [
      { name: 'Last opened', value: 'auto' },
    ]);
  } catch {
    // The widget may not exist in this build (Expo Go, web).
  }
}
