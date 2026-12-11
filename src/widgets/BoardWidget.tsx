import { Circle, HStack, Spacer, Text, VStack } from '@expo/ui/swift-ui';
import {
  background,
  containerBackground,
  font,
  foregroundStyle,
  frame,
  lineLimit,
  lineSpacing,
  opacity,
  padding,
  rotationEffect,
  shadow,
  shapes,
  widgetURL,
} from '@expo/ui/swift-ui/modifiers';
import { createWidget, type WidgetEnvironment } from 'expo-widgets';

export type BoardWidgetNote = {
  id: string;
  type: string;
  text: string;
  author: string;
  pinned: boolean;
  /** Note paper colour, ink, edge and shadow, resolved from the app theme. */
  paper: string;
  paperInk: string;
  paperShadow: string;
};

export type BoardWidgetBoard = {
  id: string;
  name: string;
  door: string;
  /** Slightly darker door colour for the background gradient. */
  doorDeep: string;
  ink: string;
  soft: string;
  /** Total live posts on the board (the widget carries at most three). */
  count: number;
  notes: BoardWidgetNote[];
};

export type BoardWidgetProps = {
  boards: BoardWidgetBoard[];
  /** Used when the widget configuration is "auto" (last opened fridge). */
  defaultBoardId?: string | null;
};

type BoardWidgetConfiguration = {
  board: string;
};

/**
 * Home-screen summary of one fridge. The whole widget opens that board; the
 * app pushes a snapshot of every fridge so each configured instance can pick
 * its own board from `environment.configuration.board`.
 *
 * Everything used here must live inside the function (the widget bundler
 * serialises only the function body), and only Expo UI components are
 * available at runtime.
 */
const BoardWidget = (
  props: BoardWidgetProps,
  environment: WidgetEnvironment<BoardWidgetConfiguration>,
) => {
  'widget';
  const boards = props.boards ?? [];
  const configuration = environment.configuration as
    | { board?: string }
    | undefined;
  const configured = configuration?.board;
  const auto = !configured || configured === 'auto';
  const requested = auto ? props.defaultBoardId : configured;
  const board =
    boards.find((item) => item.id === requested) ??
    (auto ? boards[0] : undefined);

  if (!board) {
    return (
      <VStack
        alignment="leading"
        spacing={6}
        modifiers={[
          containerBackground('#4E7A5C', 'widget'),
          padding({ all: 16 }),
          frame({
            maxWidth: Infinity,
            maxHeight: Infinity,
            alignment: 'leading',
          }),
        ]}
      >
        <Text
          modifiers={[
            font({ size: 15, weight: 'bold', design: 'rounded' }),
            foregroundStyle('#FFF8EA'),
          ]}
        >
          Fridge Board
        </Text>
        <Text
          modifiers={[
            font({ size: 12, design: 'rounded' }),
            foregroundStyle('#D8E4D8'),
          ]}
        >
          {auto
            ? 'Add a note in the app and it will show up here.'
            : 'This fridge is unavailable. Open the app to refresh.'}
        </Text>
      </VStack>
    );
  }

  const family = environment.widgetFamily;
  const small = family === 'systemSmall';
  const notes = board.notes ?? [];
  const head = notes.find((note) => note.pinned) ?? notes[0];
  // Small gets just the hero note; medium one more; large two more.
  const rest = notes
    .filter((note) => note.id !== head?.id)
    .slice(0, small ? 0 : family === 'systemLarge' ? 2 : 1);
  const count = board.count ?? notes.length;

  const noteCard = (
    note: BoardWidgetNote,
    index: number,
    compact: boolean,
  ) => (
    <VStack
      alignment="leading"
      spacing={compact ? 1 : 3}
      modifiers={[
        background(note.paper, shapes.roundedRectangle({ cornerRadius: 5 })),
        shadow({
          color: note.paperShadow,
          radius: compact ? 2 : 3,
          y: 2,
        }),
        rotationEffect(index === 0 ? -2.2 : index === 1 ? 1.6 : -1.1),
        padding({ all: compact ? 8 : 10 }),
        frame({ maxWidth: Infinity, alignment: 'leading' }),
      ]}
    >
      <Text
        modifiers={[
          font({
            family: 'BradleyHandITCTT-Bold',
            size: compact ? 12 : small ? 13 : 15,
          }),
          foregroundStyle(note.paperInk),
          lineLimit(compact ? 1 : small ? 2 : 3),
          lineSpacing(-1),
        ]}
      >
        {note.text || 'Note'}
      </Text>
      <HStack spacing={4}>
        {note.pinned ? (
          <Circle
            modifiers={[
              foregroundStyle('#D9533F'),
              frame({ width: 5, height: 5 }),
            ]}
          />
        ) : null}
        <Text
          modifiers={[
            font({ size: 9, weight: 'medium', design: 'rounded' }),
            foregroundStyle(note.paperInk),
            opacity(0.62),
            lineLimit(1),
          ]}
        >
          {note.pinned ? `Pinned · ${note.author}` : note.author}
        </Text>
      </HStack>
    </VStack>
  );

  return (
    <VStack
      alignment="leading"
      spacing={small ? 5 : 7}
      modifiers={[
        containerBackground(
          {
            type: 'linearGradient',
            colors: [board.door, board.doorDeep],
            startPoint: { x: 0, y: 0 },
            endPoint: { x: 0.55, y: 1 },
          },
          'widget',
        ),
        padding({ all: small ? 11 : 14 }),
        frame({
          maxWidth: Infinity,
          maxHeight: Infinity,
          alignment: 'leading',
        }),
        widgetURL(`fridgeboard://board/${board.id}`),
      ]}
    >
      <HStack spacing={6}>
        <Text
          modifiers={[
            font({ size: small ? 13 : 15, weight: 'bold', design: 'rounded' }),
            foregroundStyle(board.ink),
            lineLimit(1),
          ]}
        >
          {board.name}
        </Text>
        <Spacer />
        <Text
          modifiers={[
            font({ size: 10, weight: 'medium', design: 'rounded' }),
            foregroundStyle(board.soft),
          ]}
        >
          {count === 0 ? 'Empty' : `${count} ${count === 1 ? 'note' : 'notes'}`}
        </Text>
      </HStack>

      {head ? (
        noteCard(head, 0, false)
      ) : (
        <VStack
          alignment="leading"
          spacing={3}
          modifiers={[
            background(
              '#FFFDF7',
              shapes.roundedRectangle({ cornerRadius: 5 }),
            ),
            shadow({ color: 'rgba(120, 108, 88, 0.22)', radius: 3, y: 2 }),
            rotationEffect(-1.4),
            padding({ all: small ? 9 : 11 }),
            frame({ maxWidth: Infinity, alignment: 'leading' }),
          ]}
        >
          <Text
            modifiers={[
              font({
                family: 'BradleyHandITCTT-Bold',
                size: small ? 13 : 15,
              }),
              foregroundStyle('#3E362E'),
            ]}
          >
            No notes yet
          </Text>
          <Text
            modifiers={[
              font({ size: 9, weight: 'medium', design: 'rounded' }),
              foregroundStyle('#8A8178'),
              opacity(0.7),
            ]}
          >
            Tap to open this fridge
          </Text>
        </VStack>
      )}

      {rest.length > 0 ? (
        <VStack
          alignment="leading"
          spacing={small ? 4 : 6}
          modifiers={[frame({ maxWidth: Infinity, alignment: 'leading' })]}
        >
          {rest.map((note, index) => (
            <VStack
              key={note.id}
              modifiers={[frame({ maxWidth: Infinity, alignment: 'leading' })]}
            >
              {noteCard(note, index + 1, true)}
            </VStack>
          ))}
        </VStack>
      ) : null}
    </VStack>
  );
};

export default createWidget<BoardWidgetProps, BoardWidgetConfiguration>(
  'BoardWidget',
  BoardWidget,
  {
    defaultBoardId: 'preview',
    boards: [
      {
        id: 'preview',
        name: 'Our fridge',
        door: '#4E7A5C',
        doorDeep: '#3D6249',
        ink: '#FFF8EA',
        soft: '#D8E4D8',
        count: 2,
        notes: [
          {
            id: 'preview-pinned',
            type: 'note',
            text: 'Welcome to Fridge Board',
            author: 'Alex',
            pinned: true,
            paper: '#FFF3A6',
            paperInk: '#4A3E22',
            paperShadow: 'rgba(168, 143, 66, 0.28)',
          },
          {
            id: 'preview-newest',
            type: 'note',
            text: 'Milk, eggs, and something for Sunday',
            author: 'Sam',
            pinned: false,
            paper: '#F8DDE0',
            paperInk: '#53343C',
            paperShadow: 'rgba(188, 124, 136, 0.28)',
          },
        ],
      },
    ],
  },
);
