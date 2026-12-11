import { HStack, Spacer, Text, VStack } from '@expo/ui/swift-ui';
import {
  background,
  containerBackground,
  font,
  foregroundStyle,
  frame,
  lineLimit,
  padding,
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
};

export type BoardWidgetBoard = {
  id: string;
  name: string;
  door: string;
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
  const board = boards.find((item) => item.id === requested) ?? (auto ? boards[0] : undefined);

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

  const small = environment.widgetFamily === 'systemSmall';
  const notes = board.notes ?? [];
  const head = notes.find((note) => note.pinned) ?? notes[0];
  const rest = notes
    .filter((note) => note.id !== head?.id)
    .slice(0, small ? 1 : 2);
  const count = board.count ?? notes.length;

  return (
    <VStack
      alignment="leading"
      spacing={small ? 6 : 8}
      modifiers={[
        containerBackground(board.door, 'widget'),
        padding({ all: small ? 12 : 16 }),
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
        <VStack
          alignment="leading"
          spacing={small ? 2 : 4}
          modifiers={[
            background('#FFFDF7', shapes.roundedRectangle({ cornerRadius: 8 })),
            padding({ all: small ? 8 : 10 }),
            frame({ maxWidth: Infinity, alignment: 'leading' }),
          ]}
        >
          <Text
            modifiers={[
              font({
                size: small ? 12 : 13,
                weight: 'semibold',
                design: 'rounded',
              }),
              foregroundStyle('#3E362E'),
              lineLimit(small ? 2 : 3),
            ]}
          >
            {head.text || 'Note'}
          </Text>
          <Text
            modifiers={[
              font({ size: 9, weight: 'medium', design: 'rounded' }),
              foregroundStyle('#8A8178'),
              lineLimit(1),
            ]}
          >
            {head.pinned ? `Pinned · ${head.author}` : head.author}
          </Text>
        </VStack>
      ) : (
        <VStack
          alignment="leading"
          modifiers={[
            background('#FFFDF7', shapes.roundedRectangle({ cornerRadius: 8 })),
            padding({ all: small ? 8 : 10 }),
            frame({ maxWidth: Infinity, alignment: 'leading' }),
          ]}
        >
          <Text
            modifiers={[
              font({ size: 12, weight: 'medium', design: 'rounded' }),
              foregroundStyle('#3E362E'),
            ]}
          >
            No notes yet
          </Text>
          <Text
            modifiers={[
              font({ size: 9, design: 'rounded' }),
              foregroundStyle('#8A8178'),
            ]}
          >
            Tap to open this fridge
          </Text>
        </VStack>
      )}

      {rest.length > 0 ? (
        <VStack
          alignment="leading"
          spacing={4}
          modifiers={[frame({ maxWidth: Infinity, alignment: 'leading' })]}
        >
          {rest.map((note) => (
            <HStack key={note.id} spacing={6}>
              <Text
                modifiers={[
                  font({ size: 10, design: 'rounded' }),
                  foregroundStyle(board.soft),
                ]}
              >
                •
              </Text>
              <Text
                modifiers={[
                  font({
                    size: small ? 10 : 11,
                    weight: 'medium',
                    design: 'rounded',
                  }),
                  foregroundStyle(board.ink),
                  lineLimit(1),
                ]}
              >
                {note.text || 'Note'}
              </Text>
              <Spacer />
              <Text
                modifiers={[
                  font({ size: 9, design: 'rounded' }),
                  foregroundStyle(board.soft),
                  lineLimit(1),
                ]}
              >
                {note.author}
              </Text>
            </HStack>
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
          },
          {
            id: 'preview-newest',
            type: 'note',
            text: 'Milk, eggs, and something for Sunday',
            author: 'Sam',
            pinned: false,
          },
        ],
      },
    ],
  },
);
