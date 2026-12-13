import { HStack, Image, Rectangle, Spacer, Text, VStack } from '@expo/ui/swift-ui';
import {
  aspectRatio,
  background,
  clipShape,
  containerBackground,
  font,
  foregroundStyle,
  frame,
  lineLimit,
  opacity,
  padding,
  resizable,
  shadow,
  shapes,
  strikethrough,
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
  /** Plain note text / caption, used by the large detail. */
  text: string;
  /** Big hero title (and compact row title). */
  title: string;
  /** "Today", "Tomorrow", "Sat", "Pinned", "List", "Photo"... */
  chipLabel: string;
  /** "Fri 2 Oct" for a dated note; empty otherwise. */
  dateLine: string;
  /** "9:00 AM" for a dated note; "2 left" for a list; empty otherwise. */
  heroMeta: string;
  /** Right-hand value in the "After that" rows. */
  afterValue: string;
  entries: BoardWidgetListEntry[];
  entryCount: number;
  checkedCount: number;
  /** Local shared-container URI for a photo note; empty when not prepared. */
  photoUri: string;
  /** The note's paper colour is the chip colour. */
  paper: string;
  paperInk: string;
};

export type BoardWidgetBoard = {
  id: string;
  name: string;
  door: string;
  /** Slightly darker door colour for the background gradient. */
  doorDeep: string;
  ink: string;
  soft: string;
  /** Total live posts on the board. */
  count: number;
  /** Newest post/entry update, for the large footer. */
  updatedAtMs: number;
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
  const large = family === 'systemLarge';
  const notes = board.notes ?? [];
  const hero = notes[0];
  const after = notes.slice(1, 4);
  // Large goes deeper on the first list after the hero; otherwise on the
  // next note. This matches the design's "Groceries" detail.
  const detail = after.find((note) => note.type === 'list') ?? after[0];
  // The bundled preview sample has a fake board id; tapping it must not try
  // to open a real board. Real boards deep-link normally.
  const boardUrl =
    board.id === 'preview' ? 'fridgeboard://' : `fridgeboard://board/${board.id}`;
  const doorBackground = {
    type: 'linearGradient' as const,
    colors: [board.door, board.doorDeep || board.door],
    startPoint: { x: 0, y: 0 },
    endPoint: { x: 0.45, y: 1 },
  };

  const divider = (vertical: boolean) => (
    <Rectangle
      modifiers={[
        foregroundStyle(board.ink),
        opacity(0.3),
        ...(vertical
          ? [frame({ width: 1 }), frame({ maxHeight: Infinity })]
          : [frame({ maxWidth: Infinity, minHeight: 1, maxHeight: 1 })]),
      ]}
    />
  );

  const chip = (note: BoardWidgetNote) => (
    <Text
      modifiers={[
        font({
          size: small ? 10 : 11,
          weight: 'bold',
          design: 'rounded',
        }),
        foregroundStyle(note.paperInk),
        padding({
          horizontal: small ? 8 : 8,
          vertical: 4,
        }),
        background(note.paper, shapes.roundedRectangle({ cornerRadius: 7 })),
        shadow({ color: 'rgba(0, 0, 0, 0.16)', radius: 2, y: 1 }),
      ]}
    >
      {note.chipLabel}
    </Text>
  );

  const heroTitle = (size: number) => (
    <Text
      modifiers={[
        font({ size, weight: 'heavy', design: 'rounded' }),
        foregroundStyle(board.ink),
        lineLimit(small ? 2 : large ? 1 : 2),
      ]}
    >
      {hero?.title || 'No notes yet'}
    </Text>
  );

  const heroDateLine = hero?.dateLine ? (
    <Text
      modifiers={[
        font({ size: small ? 12 : 13, weight: 'semibold', design: 'rounded' }),
        foregroundStyle(board.soft),
      ]}
    >
      {hero.dateLine}
    </Text>
  ) : null;

  const heroMeta = hero?.heroMeta ? (
    <Text
      modifiers={[
        font({ size: small ? 20 : large ? 24 : 20, weight: 'heavy', design: 'rounded' }),
        foregroundStyle(board.ink),
      ]}
    >
      {hero.heroMeta}
    </Text>
  ) : null;

  const listMeta = (size: number) =>
    hero?.heroMeta ? (
      <Text
        modifiers={[
          font({ size, weight: 'semibold', design: 'rounded' }),
          foregroundStyle(board.soft),
        ]}
      >
        {hero.heroMeta}
      </Text>
    ) : null;

  /** A list hero shows a few real items, not just the count. */
  const heroList = (max: number, size: number) => {
    if (hero?.type !== 'list' || hero.entries.length === 0) return null;
    return (
      <VStack
        alignment="leading"
        spacing={3}
        modifiers={[padding({ top: 3 })]}
      >
        {hero.entries.slice(0, max).map((entry, index) => (
          <HStack key={index} spacing={6}>
            <Image
              systemName={entry.checked ? 'checkmark.square.fill' : 'square'}
              size={size - 1}
              color={board.ink}
            />
            <Text
              modifiers={[
                font({ size, weight: 'heavy', design: 'rounded' }),
                foregroundStyle(board.ink),
                opacity(entry.checked ? 0.5 : 1),
                strikethrough({
                  isActive: entry.checked,
                  pattern: 'solid',
                  color: board.ink,
                }),
                lineLimit(1),
              ]}
            >
              {entry.text}
            </Text>
          </HStack>
        ))}
        {hero.entryCount > max ? (
          <Text
            modifiers={[
              font({ size: 10, weight: 'medium', design: 'rounded' }),
              foregroundStyle(board.soft),
            ]}
          >
            +{hero.entryCount - max} more
          </Text>
        ) : null}
      </VStack>
    );
  };

  const heroPhoto = (height: number, captionSize: number) =>
    hero?.type === 'photo' && hero.photoUri ? (
      <VStack alignment="leading" spacing={3} modifiers={[padding({ top: 7 })]}>
        <Image
          uiImage={hero.photoUri}
          modifiers={[
            resizable(),
            aspectRatio({ contentMode: 'fill' }),
            frame({ maxWidth: Infinity, minHeight: height, maxHeight: height }),
            clipShape('roundedRectangle', 6),
          ]}
        />
        {hero.text && hero.text !== 'Photo' ? (
          <Text
            modifiers={[
              font({ size: captionSize, weight: 'heavy', design: 'rounded' }),
              foregroundStyle(board.ink),
              lineLimit(1),
            ]}
          >
            {hero.text}
          </Text>
        ) : null}
      </VStack>
    ) : null;

  const updatedLabel = (() => {
    if (!board.updatedAtMs) return '';
    const now = environment.date ? environment.date.getTime() : Date.now();
    const mins = Math.max(0, Math.floor((now - board.updatedAtMs) / 60000));
    if (mins < 1) return 'Updated just now';
    if (mins < 60) return `Updated ${mins} min ago`;
    if (mins < 24 * 60) return `Updated ${Math.floor(mins / 60)}h ago`;
    return `Updated ${Math.floor(mins / (24 * 60))}d ago`;
  })();

  const footer = (showUpdated: boolean) => (
    <HStack spacing={6}>
      <Text
        modifiers={[
          font({ size: 9, weight: 'semibold', design: 'rounded' }),
          foregroundStyle(board.soft),
          lineLimit(1),
        ]}
      >
        {board.name}
      </Text>
      <Spacer />
      {showUpdated && updatedLabel ? (
        <Text
          modifiers={[
            font({ size: 9, weight: 'semibold', design: 'rounded' }),
            foregroundStyle(board.soft),
            lineLimit(1),
          ]}
        >
          {updatedLabel}
        </Text>
      ) : null}
    </HStack>
  );

  if (small) {
    return (
      <VStack
        alignment="leading"
        spacing={0}
        modifiers={[
          containerBackground(doorBackground, 'widget'),
          padding({ horizontal: 14, vertical: 13 }),
          frame({
            maxWidth: Infinity,
            maxHeight: Infinity,
            alignment: 'leading',
          }),
          widgetURL(boardUrl),
        ]}
      >
        {hero && hero.type !== 'list' ? chip(hero) : null}
        {hero?.type === 'photo' && hero.photoUri ? (
          heroPhoto(64, 11)
        ) : (
          <VStack alignment="leading" spacing={2} modifiers={[padding({ top: 7 })]}>
            {heroDateLine}
            {heroTitle(hero?.type === 'list' ? 24 : 27)}
            {hero?.type === 'list' ? (
              <VStack alignment="leading" spacing={2}>
                {listMeta(12)}
                {heroList(2, 11)}
              </VStack>
            ) : (
              heroMeta
            )}
          </VStack>
        )}
        <Spacer />
        {footer(false)}
      </VStack>
    );
  }

  if (!large) {
    return (
      <VStack
        alignment="leading"
        spacing={0}
        modifiers={[
          containerBackground(doorBackground, 'widget'),
          padding({ horizontal: 16, vertical: 14 }),
          frame({
            maxWidth: Infinity,
            maxHeight: Infinity,
            alignment: 'leading',
          }),
          widgetURL(boardUrl),
        ]}
      >
        <HStack
          alignment="top"
          spacing={0}
          modifiers={[frame({ maxWidth: Infinity })]}
        >
        <VStack
          alignment="leading"
          spacing={0}
          modifiers={[frame({ maxWidth: Infinity, alignment: 'leading' })]}
        >
          {hero && hero.type !== 'list' ? chip(hero) : null}
          {hero?.type === 'photo' && hero.photoUri ? (
            heroPhoto(70, 11)
          ) : (
            <VStack alignment="leading" spacing={2} modifiers={[padding({ top: 7 })]}>
              {heroDateLine}
              {heroTitle(hero?.type === 'list' ? 24 : 26)}
              {hero?.type === 'list' ? (
                <VStack alignment="leading" spacing={2}>
                  {listMeta(13)}
                  {heroList(2, 12)}
                </VStack>
              ) : (
                heroMeta
              )}
            </VStack>
          )}
        </VStack>

        {divider(true)}

        <VStack
          alignment="leading"
          spacing={0}
          modifiers={[
            frame({ maxWidth: Infinity, maxHeight: Infinity, alignment: 'leading' }),
            padding({ leading: 12 }),
          ]}
        >
          <Text
            modifiers={[
              font({ size: 11, weight: 'semibold', design: 'rounded' }),
              foregroundStyle(board.soft),
            ]}
          >
            After that
          </Text>
          <VStack
            alignment="leading"
            spacing={0}
            modifiers={[padding({ top: 8 })]}
          >
            {after.slice(0, 3).map((note, index) => (
              <VStack key={note.id} alignment="leading" spacing={0}>
                <HStack spacing={6} modifiers={[padding({ vertical: 6 })]}>
                  <Text
                    modifiers={[
                      font({ size: 14, weight: 'heavy', design: 'rounded' }),
                      foregroundStyle(board.ink),
                      lineLimit(1),
                    ]}
                  >
                    {note.title || 'Note'}
                  </Text>
                  <Spacer />
                  {note.afterValue ? (
                    <Text
                      modifiers={[
                        font({ size: 13, weight: 'heavy', design: 'rounded' }),
                        foregroundStyle(board.ink),
                        opacity(0.82),
                        lineLimit(1),
                      ]}
                    >
                      {note.afterValue}
                    </Text>
                  ) : null}
                </HStack>
                {index < Math.min(after.length, 3) - 1 ? divider(false) : null}
              </VStack>
            ))}
          </VStack>
        </VStack>
        </HStack>
        <Spacer />
        {footer(false)}
      </VStack>
    );
  }

  return (
    <VStack
      alignment="leading"
      spacing={0}
      modifiers={[
        containerBackground(doorBackground, 'widget'),
        padding({ horizontal: 17, vertical: 16 }),
        frame({
          maxWidth: Infinity,
          maxHeight: Infinity,
          alignment: 'leading',
        }),
        widgetURL(boardUrl),
      ]}
    >
      {hero && hero.type !== 'list' ? chip(hero) : null}
      {hero?.type === 'photo' && hero.photoUri ? (
        heroPhoto(100, 13)
      ) : (
        <VStack alignment="leading" spacing={1} modifiers={[padding({ top: 7 })]}>
          {heroDateLine}
          <HStack spacing={8} modifiers={[frame({ maxWidth: Infinity })]}>
            {heroTitle(hero?.type === 'list' ? 28 : 30)}
            <Spacer />
            {hero?.heroMeta ? (
              <Text
                modifiers={[
                  font({
                    size: hero.type === 'list' ? 18 : 24,
                    weight: 'heavy',
                    design: 'rounded',
                  }),
                  foregroundStyle(board.ink),
                  lineLimit(1),
                ]}
              >
                {hero.heroMeta}
              </Text>
            ) : null}
          </HStack>
          {hero?.type === 'list' ? heroList(4, 14) : null}
        </VStack>
      )}

      <VStack alignment="leading" spacing={0} modifiers={[padding({ top: 6 })]}>
        {divider(false)}
        <VStack
          alignment="leading"
          spacing={4}
          modifiers={[padding({ top: 9 })]}
        >
          {detail ? (
            detail.type === 'list' ? (
              <VStack alignment="leading" spacing={7}>
                <Text
                  modifiers={[
                    font({ size: 14, weight: 'heavy', design: 'rounded' }),
                    foregroundStyle(board.ink),
                    lineLimit(1),
                  ]}
                >
                  {detail.title || 'List'}
                  {detail.entryCount > 0
                    ? ` · ${Math.max(0, detail.entryCount - detail.checkedCount)} left`
                    : ''}
                </Text>
                {detail.entries.slice(0, 4).map((entry, index) => (
                  <HStack key={index} spacing={8}>
                    <Image
                      systemName={entry.checked ? 'checkmark.square.fill' : 'square'}
                      size={16}
                      color={board.ink}
                    />
                    <Text
                      modifiers={[
                        font({ size: 15, weight: 'heavy', design: 'rounded' }),
                        foregroundStyle(board.ink),
                        opacity(entry.checked ? 0.5 : 1),
                        strikethrough({
                          isActive: entry.checked,
                          pattern: 'solid',
                          color: board.ink,
                        }),
                        lineLimit(1),
                      ]}
                    >
                      {entry.text}
                    </Text>
                  </HStack>
                ))}
              </VStack>
            ) : detail.type === 'date' ? (
              <VStack alignment="leading" spacing={1}>
                <Text
                  modifiers={[
                    font({ size: 11, weight: 'semibold', design: 'rounded' }),
                    foregroundStyle(board.soft),
                  ]}
                >
                  {detail.dateLine}
                </Text>
                <HStack spacing={8}>
                  <Text
                    modifiers={[
                      font({ size: 18, weight: 'heavy', design: 'rounded' }),
                      foregroundStyle(board.ink),
                      lineLimit(1),
                    ]}
                  >
                    {detail.title || 'Date'}
                  </Text>
                  <Spacer />
                  <Text
                    modifiers={[
                      font({ size: 15, weight: 'heavy', design: 'rounded' }),
                      foregroundStyle(board.ink),
                      lineLimit(1),
                    ]}
                  >
                    {detail.heroMeta}
                  </Text>
                </HStack>
              </VStack>
            ) : detail.type === 'photo' ? (
              <VStack alignment="leading" spacing={4}>
                {detail.photoUri ? (
                  <Image
                    uiImage={detail.photoUri}
                    modifiers={[
                      resizable(),
                      aspectRatio({ contentMode: 'fill' }),
                      frame({
                        maxWidth: Infinity,
                        minHeight: 118,
                        maxHeight: 118,
                      }),
                      clipShape('roundedRectangle', 6),
                    ]}
                  />
                ) : null}
                {detail.text && detail.text !== 'Photo' ? (
                  <Text
                    modifiers={[
                      font({ size: 13, weight: 'heavy', design: 'rounded' }),
                      foregroundStyle(board.ink),
                      lineLimit(2),
                    ]}
                  >
                    {detail.text}
                  </Text>
                ) : null}
              </VStack>
            ) : (
              <Text
                modifiers={[
                  font({ size: 15, weight: 'heavy', design: 'rounded' }),
                  foregroundStyle(board.ink),
                  lineLimit(4),
                ]}
              >
                {detail.text || 'Note'}
              </Text>
            )
          ) : null}
        </VStack>
      </VStack>

      <Spacer />
      {footer(true)}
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
        name: "Jack's Family",
        door: '#4E7A5C',
        doorDeep: '#497356',
        ink: '#FFF8EA',
        soft: '#D8E4D8',
        count: 4,
        updatedAtMs: Date.now() - 2 * 60 * 1000,
        notes: [
          {
            id: 'preview-dentist',
            type: 'date',
            text: 'Dentist',
            title: 'Dentist',
            chipLabel: 'Today',
            dateLine: 'Fri 2 Oct',
            heroMeta: '9:00 AM',
            afterValue: 'Today',
            entries: [],
            entryCount: 0,
            checkedCount: 0,
            photoUri: '',
            paper: '#FFFDF7',
            paperInk: '#3E362E',
          },
          {
            id: 'preview-trash',
            type: 'date',
            text: 'Trash out',
            title: 'Trash out',
            chipLabel: 'Tonight',
            dateLine: 'Fri 2 Oct',
            heroMeta: '8:00 PM',
            afterValue: 'Tonight',
            entries: [],
            entryCount: 0,
            checkedCount: 0,
            photoUri: '',
            paper: '#FFF3A6',
            paperInk: '#4A3E22',
          },
          {
            id: 'preview-groceries',
            type: 'list',
            text: 'Groceries',
            title: 'Groceries',
            chipLabel: 'List',
            dateLine: '',
            heroMeta: '2 left',
            afterValue: '2 left',
            entries: [
              { text: 'Milk', checked: true },
              { text: 'Bread', checked: false },
              { text: 'Chicken', checked: true },
              { text: 'Coffee', checked: false },
            ],
            entryCount: 4,
            checkedCount: 2,
            photoUri: '',
            paper: '#DDF3D5',
            paperInk: '#2E4330',
          },
          {
            id: 'preview-grandma',
            type: 'date',
            text: 'Grandma',
            title: 'Grandma',
            chipLabel: 'Sat',
            dateLine: 'Sat 3 Oct',
            heroMeta: '2:00 PM',
            afterValue: 'Sat',
            entries: [],
            entryCount: 0,
            checkedCount: 0,
            photoUri: '',
            paper: '#F8DDE0',
            paperInk: '#53343C',
          },
        ],
      },
    ],
  },
);
