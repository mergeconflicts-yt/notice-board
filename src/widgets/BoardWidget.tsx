import { Circle, HStack, Image, Spacer, Text, VStack } from '@expo/ui/swift-ui';
import {
  aspectRatio,
  background,
  clipShape,
  containerBackground,
  font,
  foregroundStyle,
  frame,
  lineLimit,
  lineSpacing,
  opacity,
  padding,
  resizable,
  rotationEffect,
  shadow,
  shapes,
  widgetURL,
} from '@expo/ui/swift-ui/modifiers';
import { createWidget, type WidgetEnvironment } from 'expo-widgets';

export type BoardWidgetListEntry = {
  text: string;
  checked: boolean;
};

export type BoardWidgetNote = {
  id: string;
  type: string;
  text: string;
  /** One-line label used by compact secondary cards. */
  summary: string;
  author: string;
  pinned: boolean;
  /** List fields. */
  title: string;
  entries: BoardWidgetListEntry[];
  entryCount: number;
  checkedCount: number;
  /** Date fields, already formatted in the board's timezone. */
  eventMonth: string;
  eventDay: string;
  eventTime: string;
  /** Local shared-container URI for a photo note; empty when not prepared. */
  photoUri: string;
  /** Note paper colour, ink and shadow, resolved from the app theme. */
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
  defaultBoardId?: string;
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

  const compactBody = (note: BoardWidgetNote) => (
    <HStack spacing={5}>
      {note.type === 'list' ? (
        <Image systemName="list.bullet" size={10} color={note.paperInk} />
      ) : note.type === 'date' ? (
        <Image systemName="calendar" size={10} color={note.paperInk} />
      ) : note.type === 'photo' ? (
        <Image systemName="photo" size={10} color={note.paperInk} />
      ) : null}
      <Text
        modifiers={[
          font({ family: 'BradleyHandITCTT-Bold', size: 12 }),
          foregroundStyle(note.paperInk),
          lineLimit(1),
        ]}
      >
        {note.summary}
      </Text>
    </HStack>
  );

  const heroBody = (note: BoardWidgetNote) => {
    if (note.type === 'list') {
      return (
        <VStack alignment="leading" spacing={3}>
          <Text
            modifiers={[
              font({
                family: 'BradleyHandITCTT-Bold',
                size: small ? 15 : 17,
              }),
              foregroundStyle(note.paperInk),
              lineLimit(1),
            ]}
          >
            {note.title || 'List'}
          </Text>
          {note.entries.slice(0, small ? 3 : 4).map((entry, index) => (
            <HStack key={index} spacing={5}>
              <Image
                systemName={entry.checked ? 'checkmark.square.fill' : 'square'}
                size={10}
                color={note.paperInk}
              />
              <Text
                modifiers={[
                  font({
                    family: 'BradleyHandITCTT-Bold',
                    size: small ? 12 : 13,
                  }),
                  foregroundStyle(note.paperInk),
                  opacity(entry.checked ? 0.45 : 1),
                  lineLimit(1),
                ]}
              >
                {entry.text}
              </Text>
            </HStack>
          ))}
          {note.entryCount > (small ? 3 : 4) ? (
            <Text
              modifiers={[
                font({ size: 9, weight: 'medium', design: 'rounded' }),
                foregroundStyle(note.paperInk),
                opacity(0.55),
              ]}
            >
              +{note.entryCount - (small ? 3 : 4)} more
            </Text>
          ) : null}
        </VStack>
      );
    }

    if (note.type === 'date') {
      return (
        <HStack spacing={small ? 7 : 9}>
          <VStack
            alignment="center"
            spacing={0}
            modifiers={[
              background(
                '#FFFDF7',
                shapes.roundedRectangle({ cornerRadius: 4 }),
              ),
              padding({
                horizontal: small ? 6 : 7,
                vertical: small ? 4 : 5,
              }),
            ]}
          >
            <Text
              modifiers={[
                font({ size: 8, weight: 'bold', design: 'rounded' }),
                foregroundStyle(note.paperInk),
                opacity(0.6),
              ]}
            >
              {note.eventMonth}
            </Text>
            <Text
              modifiers={[
                font({
                  size: small ? 18 : 20,
                  weight: 'bold',
                  design: 'rounded',
                }),
                foregroundStyle(note.paperInk),
              ]}
            >
              {note.eventDay}
            </Text>
          </VStack>
          <VStack alignment="leading" spacing={2}>
            <Text
              modifiers={[
                font({
                  family: 'BradleyHandITCTT-Bold',
                  size: small ? 15 : 17,
                }),
                foregroundStyle(note.paperInk),
                lineLimit(2),
              ]}
            >
              {note.title || 'Date'}
            </Text>
            {note.eventTime ? (
              <Text
                modifiers={[
                  font({ size: 9, weight: 'medium', design: 'rounded' }),
                  foregroundStyle(note.paperInk),
                  opacity(0.65),
                ]}
              >
                {note.eventTime}
              </Text>
            ) : null}
          </VStack>
        </HStack>
      );
    }

    if (note.type === 'photo') {
      return (
        <VStack alignment="leading" spacing={3}>
          {note.photoUri ? (
            <Image
              uiImage={note.photoUri}
              modifiers={[
                resizable(),
                aspectRatio({ contentMode: 'fill' }),
                frame({
                  maxWidth: Infinity,
                  minHeight: small ? 56 : 80,
                  maxHeight: small ? 56 : 80,
                }),
                clipShape('roundedRectangle', 3),
              ]}
            />
          ) : (
            <HStack spacing={4}>
              <Image systemName="photo" size={12} color={note.paperInk} />
              <Text
                modifiers={[
                  font({ size: 9, weight: 'medium', design: 'rounded' }),
                  foregroundStyle(note.paperInk),
                  opacity(0.7),
                ]}
              >
                Photo
              </Text>
            </HStack>
          )}
          {note.text ? (
            <Text
              modifiers={[
                font({
                  family: 'BradleyHandITCTT-Bold',
                  size: small ? 12 : 13,
                }),
                foregroundStyle(note.paperInk),
                lineLimit(2),
              ]}
            >
              {note.text}
            </Text>
          ) : null}
        </VStack>
      );
    }

    return (
      <Text
        modifiers={[
          font({
            family: 'BradleyHandITCTT-Bold',
            size: small ? 14 : 15,
          }),
          foregroundStyle(note.paperInk),
          lineLimit(small ? 5 : 3),
          lineSpacing(-1),
        ]}
      >
        {note.text || 'Note'}
      </Text>
    );
  };

  const noteCard = (
    note: BoardWidgetNote,
    index: number,
    compact: boolean,
    fill: boolean,
  ) => (
    <VStack
      alignment="leading"
      spacing={compact ? 1 : 3}
      modifiers={[
        padding({ all: compact ? 8 : small ? 9 : 10 }),
        frame({
          maxWidth: Infinity,
          maxHeight: fill ? Infinity : undefined,
          alignment: 'leading',
        }),
        background(note.paper, shapes.roundedRectangle({ cornerRadius: 4 })),
        shadow({
          color: note.paperShadow,
          radius: compact ? 2 : 3,
          y: 2,
        }),
        rotationEffect(index === 0 ? (small ? -1.4 : -2.2) : index === 1 ? 1.6 : -1.1),
      ]}
    >
      {compact ? compactBody(note) : heroBody(note)}
      <Spacer />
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
        frame({
          maxWidth: Infinity,
          maxHeight: Infinity,
          alignment: 'leading',
        }),
        padding({ all: small ? 4 : 8 }),
        widgetURL(`fridgeboard://board/${board.id}`),
      ]}
    >
      {head ? (
        noteCard(head, 0, false, small)
      ) : (
        <VStack
          alignment="leading"
          spacing={3}
          modifiers={[
            padding({ all: small ? 9 : 11 }),
            frame({
              maxWidth: Infinity,
              maxHeight: small ? Infinity : undefined,
              alignment: 'leading',
            }),
            background(
              '#FFFDF7',
              shapes.roundedRectangle({ cornerRadius: 4 }),
            ),
            shadow({ color: 'rgba(120, 108, 88, 0.22)', radius: 3, y: 2 }),
            rotationEffect(-1.4),
          ]}
        >
          <Text
            modifiers={[
              font({
                family: 'BradleyHandITCTT-Bold',
                size: small ? 14 : 15,
              }),
              foregroundStyle('#3E362E'),
            ]}
          >
            No notes yet
          </Text>
          <Spacer />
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
              {noteCard(note, index + 1, true, false)}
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
            summary: 'Welcome to Fridge Board',
            author: 'Alex',
            pinned: true,
            title: '',
            entries: [],
            entryCount: 0,
            checkedCount: 0,
            eventMonth: '',
            eventDay: '',
            eventTime: '',
            photoUri: '',
            paper: '#FFF3A6',
            paperInk: '#4A3E22',
            paperShadow: 'rgba(168, 143, 66, 0.28)',
          },
          {
            id: 'preview-newest',
            type: 'note',
            text: 'Milk, eggs, and something for Sunday',
            summary: 'Milk, eggs, and something for Sunday',
            author: 'Sam',
            pinned: false,
            title: '',
            entries: [],
            entryCount: 0,
            checkedCount: 0,
            eventMonth: '',
            eventDay: '',
            eventTime: '',
            photoUri: '',
            paper: '#F8DDE0',
            paperInk: '#53343C',
            paperShadow: 'rgba(188, 124, 136, 0.28)',
          },
        ],
      },
    ],
  },
);
