import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Keyboard,
  Modal,
  View,
  Text,
  TextInput,
  Pressable,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
  type ScrollViewInstance,
  type TextInputInstance,
} from 'react-native';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { DateTimePopup } from './DateTimePopup';
import { PaperTexture } from './NotePaper';
import { PaperPreviewModal } from './shop/PaperPreviewModal';
import { pickHolder } from '../utils/holders';
import { colors, fonts, noteColorNames, noteColors, noteColorKeys } from '../theme';
import { usePapers } from '../store/papers';
import { ItemColor, ItemType, ItemWithAuthor, PaperOption } from '../types';
import { leaveBoardCopy, parseListItems, projectedLeaveMs } from '../utils/note';
import { randomId } from '../hooks/useBoard';

type ComposerTab = 'note' | 'photo' | 'list' | 'date';

const TABS: { id: ComposerTab; label: string; icon: keyof typeof MaterialCommunityIcons.glyphMap }[] = [
  { id: 'note', label: 'Note', icon: 'note-text-outline' },
  { id: 'photo', label: 'Photo', icon: 'image-outline' },
  { id: 'list', label: 'List', icon: 'format-list-bulleted' },
  { id: 'date', label: 'Date', icon: 'calendar-month-outline' },
];

/** Mirrors the server's per-list entry cap. */
const MAX_ROWS = 500;

export type NoteDraft = {
  type: ItemType;
  color: ItemColor;
  /** '<packId>:<paperId>' picked in the composer, or null for a plain colour. */
  paperStyle: string | null;
  body: string;
  title: string;
  eventAt: string | null;
  place: string;
  entries: { id: string; text: string }[];
  /** A freshly picked local image, or null. */
  photoUri: string | null;
  /** Pin at creation ("Keep at top"). */
  pinned: boolean;
  /** Extra keep_longer applications after posting (each +7 days). */
  keepExtra: number;
};

/** Keep-duration stops: 0 = standard lifetime, then +7/+14/+21 days. */
const KEEP_STOPS = 4;

type ListRow = { id: string; text: string };

function defaultEventAt(): Date {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  d.setHours(9, 0, 0, 0);
  return d;
}

function tabForItem(item: ItemWithAuthor): ComposerTab {
  if (item.type === 'photo') return 'photo';
  if (item.type === 'list') return 'list';
  if (item.type === 'date') return 'date';
  return 'note';
}

/** A miniature paper swatch: plain colour when `option` is null. */
function PaperThumb({
  option,
  color,
  size,
  round = false,
}: {
  option: PaperOption | null;
  color: ItemColor;
  size: number;
  round?: boolean;
}) {
  const bg = option?.bg ?? noteColors[color].bg;
  const ink = option?.ink ?? noteColors[color].ink;
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: round ? size / 2 : 5,
        backgroundColor: bg,
        borderWidth: 1,
        borderColor: colors.paperEdge,
        overflow: 'hidden',
      }}
    >
      <PaperTexture
        texture={option?.texture}
        ink={ink}
        header={option?.header}
        scale={Math.max(0.55, size / 64)}
      />
    </View>
  );
}

type Props = {
  visible: boolean;
  /** Board whose packs supply the paper palette. */
  boardId: string;
  submitting?: boolean;
  submitLabel?: string;
  /** Present when editing; drives the initial tab and fields. */
  initial?: ItemWithAuthor | null;
  entries?: { id: string; text: string }[];
  /** Signed URL of the existing photo when editing a photo post. */
  photoUrl?: string | null;
  onClose: () => void;
  onSubmit: (draft: NoteDraft) => void;
};

export function AddNoteSheet({
  visible,
  boardId,
  submitting,
  submitLabel = 'Post',
  initial = null,
  entries = [],
  photoUrl = null,
  onClose,
  onSubmit,
}: Props) {
  const editing = initial !== null;
  const [tab, setTab] = useState<ComposerTab>('note');
  const [text, setText] = useState('');
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [color, setColor] = useState<ItemColor>('butter');
  const [listTitle, setListTitle] = useState('');
  const [rows, setRows] = useState<ListRow[]>([]);
  const [eventAt, setEventAt] = useState<Date>(() => defaultEventAt());
  const [pinned, setPinned] = useState(false);
  const [keepExtra, setKeepExtra] = useState(0);
  const [paperKey, setPaperKey] = useState<string | null>(null);
  const [paperOpen, setPaperOpen] = useState(false);
  const [paperPreview, setPaperPreview] = useState<PaperOption | null>(null);
  const paperOptions = usePapers((s) => s.options);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerMode, setPickerMode] = useState<'date' | 'time'>('date');
  const [picking, setPicking] = useState(false);
  const [wasOpen, setWasOpen] = useState(false);
  // Anchor for expiry preview labels. Wall-clock by necessity (there is no
  // reactive "today" source); day-granularity display, so a re-render
  // mid-visit cannot visibly shift it.
  // eslint-disable-next-line react-hooks/purity -- wall-clock anchor, see above
  const nowMs = Date.now();
  const rowInputRefs = useRef(new Map<string, TextInputInstance | null>());
  const pendingFocusRowId = useRef<string | null>(null);
  const scrollRef = useRef<ScrollViewInstance | null>(null);
  const scrollYRef = useRef(0);
  const bodyRef = useRef<TextInputInstance | null>(null);
  const captionRef = useRef<TextInputInstance | null>(null);
  const listTitleRef = useRef<TextInputInstance | null>(null);
  const dateRef = useRef<TextInputInstance | null>(null);
  const todayStart = useMemo(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d;
  }, []);

  if (visible !== wasOpen) {
    setWasOpen(visible);
    if (visible) {
      if (initial) {
        const nextTab = tabForItem(initial);
        setTab(nextTab);
        setColor(initial.color);
        // The text box is the body for notes/photos and the title for dates.
        setText(
          initial.type === 'date'
            ? (initial.title ?? '')
            : initial.type === 'note' || initial.type === 'photo'
              ? (initial.body ?? '')
              : '',
        );
        setListTitle(initial.type === 'list' ? (initial.title ?? '') : '');
        setRows(initial.type === 'list' ? entries.map((e) => ({ id: e.id, text: e.text })) : []);
        setEventAt(initial.eventAt ? new Date(initial.eventAt) : defaultEventAt());
        setPaperKey(initial.paperStyle);
      } else {
        setTab('note');
        // Starter kit paper: the plain Canary sheet, until another is picked.
        setColor('butter');
        setText('');
        setListTitle('');
        setRows([]);
        setEventAt(defaultEventAt());
        setPaperKey(null);
      }
      setPhotoUri(null);
      setPickerOpen(false);
      setPaperOpen(false);
      setPinned(false);
      setKeepExtra(0);
    }
  }

  const cycleKeep = () => setKeepExtra((e) => (e + 1) % KEEP_STOPS);

  useEffect(() => {
    if (visible) void usePapers.getState().load(boardId);
  }, [visible, boardId]);

  const currentPaper = useMemo(
    () => (paperKey ? (paperOptions.find((option) => option.key === paperKey) ?? null) : null),
    [paperKey, paperOptions],
  );
  const packSections = useMemo(() => {
    const map = new Map<
      string,
      {
        packId: string;
        packName: string;
        priceLabel: string | null;
        premium: boolean;
        options: PaperOption[];
      }
    >();
    paperOptions.forEach((option) => {
      const section = map.get(option.packId);
      if (section) section.options.push(option);
      else
        map.set(option.packId, {
          packId: option.packId,
          packName: option.packName,
          priceLabel: option.priceLabel,
          premium: !option.available,
          options: [option],
        });
    });
    return [...map.values()];
  }, [paperOptions]);
  // The variants shown next to the chip: the current paper's pack, or the
  // starter colour set when the paper is plain.
  const activePackPapers = useMemo(() => {
    if (!currentPaper) return [];
    return (
      packSections.find((section) => section.packId === currentPaper.packId)?.options ?? [
        currentPaper,
      ]
    );
  }, [currentPaper, packSections]);

  // What tapping Keep currently buys, in the user's own terms: the projected
  // expiry for these exact settings (mirrors the server rules in
  // projectedLeaveMs). Null means it stays — pinned posts never expire and
  // the row is hidden for lists, so null here is always "pinned".
  const leaveAt = projectedLeaveMs({
    type: tab === 'date' ? 'date' : tab === 'photo' ? 'photo' : 'note',
    eventAtMs: eventAt.getTime(),
    pinned,
    keepExtra,
    nowMs,
  });
  const keepLabel = leaveAt == null ? 'Stays pinned' : leaveBoardCopy(leaveAt, nowMs);

  const openDatePicker = () => {
    setPickerMode('date');
    setPickerOpen(true);
  };

  const openTimePicker = () => {
    setPickerMode('time');
    setPickerOpen(true);
  };

  const confirmPickedDate = (selected: Date) => {
    setEventAt((prev) => {
      const next = new Date(prev);
      next.setFullYear(selected.getFullYear(), selected.getMonth(), selected.getDate());
      return next;
    });
    setPickerOpen(false);
  };

  const confirmPickedTime = (selected: Date) => {
    setEventAt((prev) => {
      const next = new Date(prev);
      next.setHours(selected.getHours(), selected.getMinutes(), 0, 0);
      return next;
    });
    setPickerOpen(false);
  };

  // Focus a freshly added row once it has mounted, and keep it in view.
  useEffect(() => {
    const id = pendingFocusRowId.current;
    if (!id) return;
    pendingFocusRowId.current = null;
    const t = setTimeout(() => {
      rowInputRefs.current.get(id)?.focus();
      scrollRef.current?.scrollToEnd({ animated: true });
    }, 60);
    return () => clearTimeout(t);
  }, [rows]);

  const filledRows = rows.filter((r) => r.text.trim().length > 0);
  const canPost = !submitting && (
    tab === 'note'
      // A note edit must not save empty text.
      ? text.trim().length > 0
      : tab === 'photo'
        ? photoUri != null || (editing && initial?.photoPath != null)
        : tab === 'list'
          ? filledRows.length > 0
          : text.trim().length > 0
  );

  const pickImage = async () => {
    setPicking(true);
    try {
      // Request the original (quality: 1 = no pre-compress) so the single
      // client-side lossy encode happens in preparePhoto (1600px / JPEG
      // 0.75), keeping maximum fidelity into the upload pipeline.
      const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1 });
      if (!res.canceled && res.assets[0]) {
        setPhotoUri(res.assets[0].uri);
        setTab('photo');
      }
    } finally {
      setPicking(false);
    }
  };

  const updateRow = (id: string, value: string) =>
    setRows((prev) => prev.map((r) => (r.id === id ? { ...r, text: value } : r)));

  const focusRow = (id: string) => rowInputRefs.current.get(id)?.focus();

  // Keep the caret visible: the color dots + footer sit below the scroll
  // viewport, so a focused field near the bottom would otherwise tuck under
  // them. Once the keyboard animation has settled, scroll just enough to
  // bring the whole field into view with a little breathing room.
  const revealInput = (node: TextInputInstance | null) => {
    if (!node) return;
    setTimeout(() => {
      const sv = scrollRef.current as unknown as {
        measureInWindow?: (cb: (x: number, y: number, w: number, h: number) => void) => void;
        scrollTo?: (opts: { y: number; animated?: boolean }) => void;
      } | null;
      if (!sv?.measureInWindow || !sv?.scrollTo) return;
      sv.measureInWindow((_sx, sy, _sw, sh) => {
        node.measureInWindow((_ix, iy, _iw, ih) => {
          const PAD = 12;
          const viewBottom = sy + sh;
          if (iy + ih > viewBottom - PAD) {
            sv.scrollTo?.({ y: scrollYRef.current + (iy + ih - viewBottom) + PAD, animated: true });
          } else if (iy < sy + PAD) {
            sv.scrollTo?.({ y: Math.max(0, scrollYRef.current - (sy - iy) - PAD), animated: true });
          }
        });
      });
    }, 350);
  };

  const addRowAndFocus = () => {
    if (filledRows.length >= MAX_ROWS) return;
    const row = { id: randomId(), text: '' };
    pendingFocusRowId.current = row.id;
    setRows((prev) => [...prev, row]);
  };

  // Enter: jump to the next row when there is one, otherwise add a fresh row
  // (but never stack a second empty row).
  const submitRow = (index: number) => {
    if (index < rows.length - 1) {
      focusRow(rows[index + 1].id);
      return;
    }
    if (!rows[index]?.text.trim()) return;
    addRowAndFocus();
  };

  const selectTab = (next: ComposerTab) => {
    if (next === 'list' && rows.length === 0) {
      const parsed = parseListItems(text);
      if (parsed.items.length > 0) {
        setListTitle(parsed.title ?? '');
        setRows(parsed.items.map((it) => ({ id: randomId(), text: it.text })).slice(0, MAX_ROWS));
      } else {
        setRows([{ id: randomId(), text: '' }, { id: randomId(), text: '' }, { id: randomId(), text: '' }]);
      }
    }
    setTab(next);
  };

  const focusPrimaryField = () => {
    if (tab === 'photo') captionRef.current?.focus();
    else if (tab === 'list') listTitleRef.current?.focus();
    else if (tab === 'date') dateRef.current?.focus();
    else bodyRef.current?.focus();
  };

  const openPaperPicker = () => {
    setPaperOpen(true);
    Keyboard.dismiss();
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  };

  const closePaperPicker = () => {
    setPaperPreview(null);
    setPaperOpen(false);
    setTimeout(focusPrimaryField, 120);
  };

  const pickPaper = (option: PaperOption) => {
    setPaperKey(option.key);
    closePaperPicker();
  };
  const openPack = (packId: string) => {
    setPaperOpen(false);
    onClose();
    router.push(`/shop/${packId}?boardId=${boardId}`);
  };
  const pickPlain = (next: ItemColor) => {
    setColor(next);
    setPaperKey(null);
    closePaperPicker();
  };

  const renderPaperBar = () => {
    const paperLabel = currentPaper ? currentPaper.packName : noteColorNames[color];
    const paperDetail = currentPaper ? `, ${currentPaper.name}` : '';
    return (
      <View style={styles.paperComposerRow}>
        <Pressable
          onPress={openPaperPicker}
          style={styles.paperChip}
          accessibilityRole="button"
          accessibilityLabel={`Paper: ${paperLabel}${paperDetail}. Choose a different paper`}
        >
          <PaperThumb option={currentPaper} color={color} size={24} />
          <Text style={styles.paperName} numberOfLines={1}>
            {paperLabel}
          </Text>
          <MaterialCommunityIcons name="chevron-down" size={16} color={colors.inkSoft} />
        </Pressable>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.paperVariants}
        contentContainerStyle={styles.paperVariantRow}
      >
        {currentPaper
          ? activePackPapers.map((option) => (
              <Pressable
                key={option.key}
                onPress={() => setPaperKey(option.key)}
                hitSlop={4}
                style={[
                  styles.paperVariant,
                  paperKey === option.key && styles.paperVariantSelected,
                ]}
                accessibilityRole="button"
                accessibilityState={{ selected: paperKey === option.key }}
                accessibilityLabel={`${option.name} paper`}
              >
                <PaperThumb option={option} color={color} size={23} round />
              </Pressable>
            ))
          : noteColorKeys.map((key) => (
              <Pressable
                key={key}
                onPress={() => {
                  setColor(key);
                  setPaperKey(null);
                }}
                hitSlop={4}
                style={[
                  styles.paperVariant,
                  paperKey === null && color === key && styles.paperVariantSelected,
                ]}
                accessibilityRole="button"
                accessibilityState={{ selected: paperKey === null && color === key }}
                accessibilityLabel={`${noteColorNames[key]} paper`}
              >
                <PaperThumb option={null} color={key} size={23} round />
              </Pressable>
            ))}
      </ScrollView>
    </View>
    );
  };

  const submit = () => {
    if (tab === 'list') {
      onSubmit({
        type: 'list',
        color,
        paperStyle: paperKey,
        body: '',
        title: listTitle.trim(),
        eventAt: null,
        place: '',
        entries: filledRows.slice(0, MAX_ROWS).map((r) => ({ id: r.id, text: r.text.trim() })),
        photoUri: null,
        pinned,
        keepExtra: 0,
      });
      return;
    }
    if (tab === 'date') {
      onSubmit({
        type: 'date',
        color,
        paperStyle: paperKey,
        body: '',
        title: text.trim(),
        eventAt: eventAt.toISOString(),
        place: '',
        entries: [],
        photoUri: null,
        pinned,
        keepExtra,
      });
      return;
    }
    if (tab === 'photo') {
      onSubmit({
        type: 'photo',
        color,
        paperStyle: paperKey,
        body: text.trim(),
        title: '',
        eventAt: null,
        place: '',
        entries: [],
        photoUri,
        pinned,
        keepExtra,
      });
      return;
    }
    onSubmit({
      type: 'note',
      color,
      paperStyle: paperKey,
      body: text.trim(),
      title: '',
      eventAt: null,
      place: '',
      entries: [],
      photoUri: null,
      pinned,
      keepExtra,
    });
  };

  const palette = currentPaper
    ? { ...noteColors[color], bg: currentPaper.bg, ink: currentPaper.ink, edge: colors.paperEdge }
    : noteColors[color];
  // Cream sheet; option pills are white at rest and pine when selected.
  const pillRest = { backgroundColor: colors.surface, borderColor: colors.border };
  const pillActive = { backgroundColor: colors.pine, borderColor: colors.pine };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView
        // iOS shifts the sheet above the keyboard; Android must shrink it
        // instead (a Modal window doesn't resize), or the lower fields sit
        // behind the keyboard with nowhere to scroll.
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.backdrop}
      >
        <Pressable style={styles.scrim} onPress={onClose} />
        <View style={[styles.sheet, paperOpen && styles.sheetPaper]}>
          {paperOpen ? (
            <LinearGradient
              colors={[colors.pine, colors.pineDeep]}
              start={{ x: 0.15, y: 0 }}
              end={{ x: 0.9, y: 1 }}
              style={StyleSheet.absoluteFill}
            />
          ) : null}
          <View style={styles.header}>
            <Pressable hitSlop={12} onPress={onClose} style={styles.cancelBtn}>
              <Text style={[styles.cancelText, paperOpen && styles.paperText]}>Cancel</Text>
            </Pressable>
            <Text style={[styles.title, paperOpen && styles.paperText]}>
              {editing ? 'Edit' : 'Add to fridge'}
            </Text>
            <View style={styles.headerSpacer} />
          </View>

          {!editing ? (
            <View style={styles.tabs}>
              {TABS.map((t) => {
                const active = tab === t.id;
                return (
                  <Pressable
                    key={t.id}
                    onPress={() => selectTab(t.id)}
                    style={[
                      styles.tab,
                      pillRest,
                      active && pillActive,
                      paperOpen && active && styles.tabPaperActive,
                    ]}
                    testID={`tab-${t.id}`}
                  >
                    <MaterialCommunityIcons
                      name={t.icon}
                      size={20}
                      color={
                        paperOpen
                          ? active
                            ? colors.ink
                            : colors.pine
                          : active
                            ? colors.onPine
                            : colors.pine
                      }
                    />
                    <Text
                      style={[
                        styles.tabLabel,
                        active && styles.tabLabelActive,
                        paperOpen && active && styles.tabLabelPaperActive,
                      ]}
                    >
                      {t.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          ) : null}

          {!editing && paperOpen ? (
            <View style={styles.paperPickerHead}>
              <Text style={styles.paperPickerTitle}>Paper</Text>
              <Pressable
                onPress={closePaperPicker}
                hitSlop={8}
                style={styles.paperClose}
                accessibilityRole="button"
                accessibilityLabel="Close paper picker"
              >
                <MaterialCommunityIcons name="close" size={20} color={colors.onPine} />
              </Pressable>
            </View>
          ) : null}

          <ScrollView
            ref={scrollRef}
            keyboardShouldPersistTaps="handled"
            bounces={false}
            scrollEventThrottle={16}
            onScroll={(e) => {
              scrollYRef.current = e.nativeEvent.contentOffset.y;
            }}
            style={styles.scroll}
            contentContainerStyle={styles.scrollContent}
          >
            {paperOpen ? (
              <View style={styles.paperPicker}>
                <Text style={styles.paperSection}>Plain</Text>
                <View style={styles.paperWrap}>
                  {noteColorKeys.map((key) => (
                    <Pressable
                      key={key}
                      onPress={() => pickPlain(key)}
                      accessibilityRole="button"
                      accessibilityLabel={`${noteColorNames[key]} paper`}
                      style={[
                        styles.paperChoice,
                        paperKey === null && color === key && styles.paperChoiceSelected,
                      ]}
                    >
                      <PaperThumb option={null} color={key} size={60} />
                    </Pressable>
                  ))}
                </View>

                {packSections.map((section) => (
                  <View key={section.packId}>
                    <View style={styles.paperSectionRow}>
                      <Text style={styles.paperSection} numberOfLines={1}>
                        {section.packName}
                      </Text>
                      {section.premium ? (
                        <View style={styles.paperPremiumStar}>
                          <MaterialCommunityIcons
                            name="star"
                            size={9}
                            color={colors.ink}
                          />
                        </View>
                      ) : null}
                      <View style={{ flex: 1 }} />
                      {section.premium ? (
                        <Pressable
                          onPress={() => openPack(section.packId)}
                          style={styles.paperGet}
                          accessibilityRole="button"
                          accessibilityLabel={`See ${section.packName} pack details`}
                        >
                          <Text style={styles.paperGetText}>
                            Get for {section.priceLabel ?? 'pack'}
                          </Text>
                        </Pressable>
                      ) : null}
                    </View>
                    <View style={styles.paperWrap}>
                      {section.options.map((option) => (
                        <Pressable
                          key={option.key}
                          onPress={() =>
                            section.premium
                              ? setPaperPreview(option)
                              : pickPaper(option)
                          }
                          accessibilityRole="button"
                          accessibilityLabel={
                            section.premium
                              ? `Preview ${option.name} paper in ${section.packName}`
                              : `${option.name} paper`
                          }
                          style={[
                            styles.paperChoice,
                            paperKey === option.key && styles.paperChoiceSelected,
                          ]}
                        >
                          <PaperThumb option={option} color={color} size={60} />
                          {section.premium ? (
                            <View style={styles.paperItemStar}>
                              <MaterialCommunityIcons
                                name="star"
                                size={8}
                                color={colors.ink}
                              />
                            </View>
                          ) : null}
                        </Pressable>
                      ))}
                    </View>
                  </View>
                ))}

                {paperOptions.length === 0 ? (
                  <Text style={styles.paperEmpty}>No pack papers available yet.</Text>
                ) : null}
              </View>
            ) : (
              <>
            {(tab === 'note' || (editing && initial?.type === 'note')) ? (
              <View style={[styles.sticky, { backgroundColor: palette.bg }]}>
                <PaperTexture
                  texture={currentPaper?.texture}
                  ink={palette.ink}
                  header={currentPaper?.header}
                />
                <TextInput
                  style={[styles.stickyInput, { color: palette.ink }]}
                  placeholder="Write something..."
                  testID="note-field"
                  placeholderTextColor={colors.inkFaint}
                  value={text}
                  onChangeText={setText}
                  multiline
                  autoFocus
                  textAlignVertical="top"
                  maxLength={2000}
                  selectionColor={palette.ink}
                  ref={(el) => {
                    bodyRef.current = el;
                  }}
                  onFocus={() => revealInput(bodyRef.current)}
                />
              </View>
            ) : null}

            {tab === 'photo' ? (
              <View>
                {photoUri || initial?.photoPath ? (
                  <View style={styles.previewWrap}>
                    <Image
                      source={{ uri: photoUri ?? photoUrl ?? undefined }}
                      style={styles.preview}
                      contentFit="cover"
                    />
                    {photoUri ? (
                      <Pressable style={styles.remove} onPress={() => setPhotoUri(null)}>
                        <Text style={styles.removeText}>✕</Text>
                      </Pressable>
                    ) : null}
                  </View>
                ) : (
                  <Pressable
                    style={styles.photoDrop}
                    onPress={pickImage}
                    disabled={picking}
                  >
                    {picking ? (
                      <ActivityIndicator color={colors.pine} />
                    ) : (
                      <>
                        <MaterialCommunityIcons name="image-outline" size={36} color={colors.pine} />
                        <Text style={styles.photoDropText}>Choose a photo</Text>
                      </>
                    )}
                  </Pressable>
                )}
                <TextInput
                  style={[styles.input, styles.captionInput]}
                  placeholder="Add a caption (optional)..."
                  testID="caption-field"
                  placeholderTextColor={colors.inkFaint}
                  selectionColor={colors.ink}
                  value={text}
                  onChangeText={setText}
                  multiline
                  textAlignVertical="top"
                  maxLength={2000}
                  ref={(el) => {
                    captionRef.current = el;
                  }}
                  onFocus={() => revealInput(captionRef.current)}
                />
              </View>
            ) : null}

            {tab === 'list' ? (
              <View style={[styles.notepad, { backgroundColor: palette.bg, borderColor: palette.edge }]}>
                <PaperTexture
                  texture={currentPaper?.texture}
                  ink={palette.ink}
                  header={currentPaper?.header}
                />
                <View style={styles.npHoles} pointerEvents="none">
                  {[0, 1, 2, 3, 4].map((i) => (
                    <View key={i} style={styles.npTornHole}>
                      <View style={styles.npSlit} />
                      <View style={styles.npHole} />
                    </View>
                  ))}
                </View>
                <TextInput
                  style={[styles.npTitle, { color: palette.ink }]}
                  placeholder="List title..."
                  testID="list-title-field"
                  placeholderTextColor={palette.ink}
                  value={listTitle}
                  onChangeText={setListTitle}
                  maxLength={120}
                  returnKeyType="next"
                  blurOnSubmit={false}
                  ref={(el) => {
                    listTitleRef.current = el;
                  }}
                  onFocus={() => revealInput(listTitleRef.current)}
                  onSubmitEditing={() => {
                    if (rows.length > 0) focusRow(rows[0].id);
                    else addRowAndFocus();
                  }}
                />
                <View style={styles.rows}>
                  {rows.map((row, index) => (
                    <View key={row.id} style={[styles.npRow, { borderColor: palette.edge }]}>
                      <View style={[styles.rowBullet, { borderColor: palette.ink }]} />
                      <TextInput
                        style={[styles.rowInput, { color: palette.ink }]}
                        placeholder="List item..."
                        testID="list-item-field"
                        placeholderTextColor={palette.ink}
                        value={row.text}
                        onChangeText={(v) => updateRow(row.id, v)}
                        maxLength={200}
                        onSubmitEditing={() => submitRow(index)}
                        returnKeyType="next"
                        blurOnSubmit={false}
                        ref={(el) => {
                          if (el) rowInputRefs.current.set(row.id, el);
                          else rowInputRefs.current.delete(row.id);
                        }}
                        onFocus={() => revealInput(rowInputRefs.current.get(row.id) ?? null)}
                      />
                      <Pressable
                        hitSlop={8}
                        onPress={() => setRows((prev) => (prev.length <= 1 ? prev : prev.filter((r) => r.id !== row.id)))}
                        accessibilityLabel={`Remove item ${index + 1}`}
                      >
                        <Text style={[styles.rowRemove, { color: palette.ink }]}>✕</Text>
                      </Pressable>
                    </View>
                  ))}
                </View>
                <Pressable onPress={addRowAndFocus} style={[styles.addRow, { borderColor: palette.ink }]}>
                  <Text style={[styles.addRowText, { color: palette.ink }]}>＋ Add item</Text>
                </Pressable>
              </View>
            ) : null}

            {tab === 'date' ? (
              <View>
                <View style={[styles.sticky, styles.dateSticky, { backgroundColor: palette.bg }]}>
                  <PaperTexture
                    texture={currentPaper?.texture}
                    ink={palette.ink}
                    header={currentPaper?.header}
                  />
                  <TextInput
                    style={[styles.stickyInput, styles.dateInput, { color: palette.ink }]}
                    placeholder="What's happening?"
                    testID="date-title-field"
                    placeholderTextColor={colors.inkFaint}
                    value={text}
                    onChangeText={setText}
                    multiline
                    autoFocus
                    textAlignVertical="top"
                    maxLength={120}
                    selectionColor={palette.ink}
                    ref={(el) => {
                      dateRef.current = el;
                    }}
                    onFocus={() => revealInput(dateRef.current)}
                  />
                </View>
                <View style={styles.dtRow}>
                  <Pressable
                    style={[styles.dtTrigger, pillRest, pickerOpen && pickerMode === 'date' && pillActive]}
                    onPress={openDatePicker}
                    accessibilityRole="button"
                    accessibilityLabel="Pick a date"
                    testID="pick-date"
                  >
                    <MaterialCommunityIcons name="calendar-month-outline" size={20} color={pickerOpen && pickerMode === 'date' ? colors.onPine : colors.pine} />
                    <Text style={[styles.dtTriggerText, pickerOpen && pickerMode === 'date' && styles.dtTriggerTextActive]}>
                      {eventAt.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}
                    </Text>
                  </Pressable>
                  <Pressable
                    style={[styles.dtTrigger, pillRest, pickerOpen && pickerMode === 'time' && pillActive]}
                    onPress={openTimePicker}
                    accessibilityRole="button"
                    accessibilityLabel="Pick a time"
                    testID="pick-time"
                  >
                    <MaterialCommunityIcons name="clock-outline" size={20} color={pickerOpen && pickerMode === 'time' ? colors.onPine : colors.pine} />
                    <Text style={[styles.dtTriggerText, pickerOpen && pickerMode === 'time' && styles.dtTriggerTextActive]}>
                      {eventAt.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}
                    </Text>
                  </Pressable>
                </View>
                <DateTimePopup
                  visible={pickerOpen}
                  mode={pickerMode}
                  onModeChange={setPickerMode}
                  value={eventAt}
                  minimumDate={todayStart}
                  onConfirmDate={confirmPickedDate}
                  onConfirmTime={confirmPickedTime}
                  onClose={() => setPickerOpen(false)}
                />
              </View>
            ) : null}
              </>
            )}
          </ScrollView>

          {!editing && !paperOpen ? renderPaperBar() : null}

          <View style={styles.footerDivider} />

          {!editing ? (
            <View style={styles.createRow}>
              {tab !== 'list' ? (
                <Pressable
                  onPress={cycleKeep}
                  disabled={pinned}
                  hitSlop={8}
                  style={[
                    styles.keepBtn,
                    keepExtra > 0 && !pinned && styles.keepBtnActive,
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel="Keep for longer"
                  accessibilityState={{ selected: keepExtra > 0 }}
                >
                  <MaterialCommunityIcons
                    name={keepExtra > 0 ? 'clock-plus' : 'clock-outline'}
                    size={20}
                    color={pinned ? colors.inkFaint : keepExtra > 0 ? colors.accentDeep : colors.ink}
                  />
                  <Text
                    style={[
                      styles.keepText,
                      pinned && { color: colors.inkFaint },
                      keepExtra > 0 && !pinned && styles.keepTextActive,
                    ]}
                  >
                    {keepLabel}
                  </Text>
                </Pressable>
              ) : null}
              <Pressable
                onPress={() => setPinned((p) => !p)}
                hitSlop={8}
                style={styles.pinBtn}
                accessibilityRole="button"
                accessibilityState={{ selected: pinned }}
              >
                <MaterialCommunityIcons
                  name={pinned ? 'pin' : 'pin-outline'}
                  size={20}
                    color={pinned ? colors.accentDeep : colors.ink}
                  />
                  <Text style={styles.keepText}>At top forever</Text>
              </Pressable>
              <View style={styles.createSpacer} />
              <Pressable onPress={submit} disabled={!canPost} style={[styles.postBtn, !canPost && styles.postDisabled]}>
                {submitting ? (
                  <View style={styles.postBusy}>
                    {tab === 'photo' ? (
                      <BusyDots color={colors.onPine} />
                    ) : (
                      <>
                        <ActivityIndicator size="small" color={colors.onPine} />
                        <Text style={styles.postText}>Posting…</Text>
                      </>
                    )}
                  </View>
                ) : (
                  <Text style={styles.postText}>Post</Text>
                )}
              </Pressable>
            </View>
          ) : (
            <View style={styles.actions}>
              <Pressable onPress={onClose} style={styles.cancelBtn} testID="edit-cancel">
                <Text style={styles.cancelText}>Cancel</Text>
              </Pressable>
              <Pressable onPress={submit} disabled={!canPost} style={[styles.postBtn, !canPost && styles.postDisabled]}>
                {submitting ? (
                  <View style={styles.postBusy}>
                    <ActivityIndicator size="small" color={colors.onPine} />
                    <Text style={styles.postText}>Saving…</Text>
                  </View>
                ) : (
                  <Text style={styles.postText}>{submitLabel}</Text>
                )}
              </Pressable>
            </View>
          )}
        </View>

        {paperPreview ? (
          <PaperPreviewModal
            overlay
            visible
            name={paperPreview.name}
            paper={{
              bg: paperPreview.bg,
              ink: paperPreview.ink,
              texture: paperPreview.texture,
              header: paperPreview.header,
            }}
            holderStyle={pickHolder(
              paperPreview.holders,
              paperPreview.key,
              paperPreview.fastener,
            )}
            onClose={() => setPaperPreview(null)}
          />
        ) : null}
      </KeyboardAvoidingView>
    </Modal>
  );
}

/** Three pulsing dots for the photo-upload busy state: fits where the
 *  "Uploading…" label used to get cut off. Native-driven opacity + scale,
 *  staggered across the dots. */
function BusyDots({ color }: { color: string }) {
  const [dots] = useState(() => [new Animated.Value(0), new Animated.Value(0), new Animated.Value(0)]);
  useEffect(() => {
    const loops = dots.map((d, i) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(i * 180),
          Animated.timing(d, { toValue: 1, duration: 320, useNativeDriver: true }),
          Animated.timing(d, { toValue: 0, duration: 320, useNativeDriver: true }),
        ]),
      ),
    );
    loops.forEach((l) => l.start());
    return () => loops.forEach((l) => l.stop());
  }, [dots]);
  return (
    <View style={styles.busyDots} accessible accessibilityRole="progressbar" accessibilityLabel="Uploading">
      {dots.map((d, i) => (
        <Animated.View
          key={i}
          style={[
            styles.busyDot,
            {
              backgroundColor: color,
              opacity: d.interpolate({ inputRange: [0, 1], outputRange: [0.3, 1] }),
              transform: [{ scale: d.interpolate({ inputRange: [0, 1], outputRange: [0.8, 1.2] }) }],
            },
          ]}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end' },
  scrim: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: colors.scrim,
  },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: Platform.OS === 'ios' ? 22 : 14,
    maxHeight: '92%',
  },
  sheetPaper: {
    backgroundColor: colors.pine,
    overflow: 'hidden',
  },
  paperText: { color: colors.onPine },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 14,
  },
  cancelBtn: { minWidth: 64 },
  cancelText: { fontFamily: fonts.ui.regular, fontSize: 17, color: colors.ink },
  title: {
    flex: 1,
    textAlign: 'center',
    fontFamily: fonts.ui.extraBold,
    fontSize: 20,
    color: colors.ink,
  },
  headerSpacer: { width: 64 },
  tabs: { flexDirection: 'row', gap: 8, marginBottom: 14 },
  tab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 11,
    borderRadius: 999,
    borderWidth: 1,
    backgroundColor: colors.surface,
    borderColor: colors.border,
  },
  tabActive: { backgroundColor: colors.pine, borderColor: colors.pine },
  tabLabel: { fontFamily: fonts.ui.semibold, fontSize: 15, color: colors.pine },
  tabLabelActive: { color: colors.onPine },
  tabPaperActive: { backgroundColor: colors.brandYellow, borderColor: colors.brandYellow },
  tabLabelPaperActive: { color: colors.ink },
  // Takes the space left by the header/tabs/dots/actions inside the
  // maxHeight-capped sheet and scrolls, so no field can end up underneath the
  // colour row or keyboard.
  scroll: { flexGrow: 0, flexShrink: 1 },
  scrollContent: { paddingBottom: 4 },
  sticky: { borderRadius: 8, padding: 16, minHeight: 300, overflow: 'hidden' },
  stickyInput: {
    minHeight: 110,
    fontFamily: fonts.hand.regular,
    fontSize: 26,
    lineHeight: 32,
    textAlignVertical: 'top',
  },
  dateSticky: { minHeight: 130 },
  dateInput: { minHeight: 64, fontSize: 24 },
  paperComposerRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 12 },
  paperChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 40,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  paperName: {
    flexShrink: 1,
    fontFamily: fonts.ui.bold,
    fontSize: 14,
    color: colors.ink,
  },
  paperVariants: { flex: 1 },
  paperVariantRow: { flexDirection: 'row', alignItems: 'center', gap: 3, paddingRight: 8 },
  paperVariant: {
    padding: 1,
    borderRadius: 999,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  paperVariantSelected: { borderColor: colors.pine },
  paperPickerHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 36,
    marginBottom: 4,
  },
  paperPickerTitle: {
    fontFamily: fonts.ui.extraBold,
    fontSize: 18,
    color: colors.onPine,
  },
  paperClose: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  paperPicker: { paddingBottom: 4 },
  paperSection: {
    flexShrink: 1,
    fontFamily: fonts.ui.extraBold,
    fontSize: 16,
    color: colors.onPine,
  },
  paperSectionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 12,
    marginBottom: 8,
  },
  paperWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    paddingBottom: 2,
  },
  paperPremiumStar: {
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: colors.brandYellow,
    alignItems: 'center',
    justifyContent: 'center',
  },
  paperGet: {
    minHeight: 30,
    borderRadius: 999,
    paddingHorizontal: 11,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.brandYellow,
  },
  paperGetText: {
    fontFamily: fonts.ui.extraBold,
    fontSize: 11.5,
    color: colors.ink,
  },
  paperRow: { flexDirection: 'row', gap: 12, paddingRight: 8, paddingBottom: 2 },
  paperEmpty: {
    paddingVertical: 20,
    fontFamily: fonts.ui.regular,
    fontSize: 14,
    color: colors.onPineSoft,
  },
  paperChoice: {
    padding: 3,
    borderRadius: 9,
    borderWidth: 2.5,
    borderColor: 'transparent',
    position: 'relative',
  },
  paperChoiceSelected: { borderColor: colors.brandYellow },
  paperItemStar: {
    position: 'absolute',
    top: 1,
    right: 1,
    width: 15,
    height: 15,
    borderRadius: 8,
    backgroundColor: colors.brandYellow,
    alignItems: 'center',
    justifyContent: 'center',
  },
  footerDivider: {
    height: 1,
    backgroundColor: colors.border,
    marginTop: 10,
  },
  previewWrap: { borderRadius: 14, overflow: 'hidden', position: 'relative' },
  preview: { width: '100%', aspectRatio: 16 / 9 },
  remove: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.overlayDark,
    alignItems: 'center',
    justifyContent: 'center',
  },
  removeText: { color: colors.white, fontSize: 14, fontWeight: '700' },
  photoDrop: {
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: colors.inkFaint,
    borderRadius: 18,
    minHeight: 140,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: colors.background,
  },
  photoDropText: { fontFamily: fonts.ui.semibold, fontSize: 15, color: colors.pine },
  input: {
    minHeight: 96,
    backgroundColor: colors.background,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
    fontFamily: fonts.hand.semibold,
    fontSize: 20,
    color: colors.ink,
  },
  captionInput: {
    minHeight: 60,
    marginTop: 12,
    fontSize: 18,
    backgroundColor: colors.background,
    color: colors.ink,
  },
  notepad: {
    backgroundColor: colors.paper,
    borderRadius: 6,
    borderWidth: 1,
    borderTopWidth: 0,
    borderColor: colors.paperEdge,
    paddingTop: 32,
    paddingHorizontal: 16,
    paddingBottom: 12,
    overflow: 'hidden',
  },
  npHoles: {
    position: 'absolute',
    top: 0,
    left: 18,
    right: 18,
    flexDirection: 'row',
    justifyContent: 'space-evenly',
  },
  npTornHole: { alignItems: 'center', width: 12 },
  npSlit: { width: 5, height: 9, backgroundColor: colors.background, marginBottom: -3 },
  npHole: {
    width: 11,
    height: 11,
    borderRadius: 6,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.divider,
  },
  npTitle: {
    minHeight: 48,
    fontFamily: fonts.hand.regular,
    fontSize: 26,
    lineHeight: 30,
    color: colors.ink,
    textDecorationLine: 'underline',
    marginBottom: 4,
  },
  npRow: { flexDirection: 'row', alignItems: 'center', gap: 10, borderBottomWidth: 1, borderColor: colors.hairline, paddingBottom: 4 },
  rowBullet: { width: 16, height: 16, borderRadius: 8, borderWidth: 1.5, borderColor: colors.ink },
  rows: { gap: 4, marginTop: 6 },
  rowInput: { flex: 1, minHeight: 44, fontFamily: fonts.hand.regular, fontSize: 22, lineHeight: 24, color: colors.ink },
  rowRemove: { fontSize: 14, color: colors.inkFaint, padding: 6 },
  addRow: {
    marginTop: 10,
    paddingVertical: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.border,
    alignItems: 'center',
  },
  addRowText: { fontFamily: fonts.ui.semibold, fontSize: 14, color: colors.inkSoft },
  dtRow: { flexDirection: 'row', gap: 10, marginTop: 12 },
  dtTrigger: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 16,
    minHeight: 52,
    paddingHorizontal: 8,
  },
  dtTriggerActive: { borderColor: colors.pine, backgroundColor: colors.pine },
  dtTriggerText: { fontFamily: fonts.ui.bold, fontSize: 15, color: colors.pine },
  dtTriggerTextActive: { color: colors.onPine },
  actions: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 10 },
  createRow: { flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 10 },
  keepBtn: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  pinBtn: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  keepBtnActive: {
    backgroundColor: colors.highlight,
    borderWidth: 1,
    borderColor: colors.accentDeep,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
    marginHorizontal: -10,
    marginVertical: -5,
  },
  keepText: { fontFamily: fonts.ui.semibold, fontSize: 13, color: colors.ink },
  keepTextActive: { color: colors.accentDeep, fontFamily: fonts.ui.bold },
  createSpacer: { flex: 1 },
  postBtn: { backgroundColor: colors.pine, borderRadius: 999, paddingHorizontal: 22, paddingVertical: 9 },
  postDisabled: { backgroundColor: colors.inkFaint },
  postText: { fontFamily: fonts.ui.bold, fontSize: 16, color: colors.onPine },
  postBusy: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  // Same line-height as the Post label so the button doesn't jump height.
  busyDots: { flexDirection: 'row', alignItems: 'center', gap: 5, height: 20 },
  busyDot: { width: 7, height: 7, borderRadius: 3.5 },
});
