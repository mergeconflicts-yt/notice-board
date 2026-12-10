import { useState } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { Image } from 'expo-image';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { ItemWithAuthor, ListEntry } from '../types';
import { colors, noteColors, fonts } from '../theme';
import { FastenerView, fastenerForItem, type HolderStyle } from './Pin';
import {
  formatEventTime,
  ticketDay,
  timeAgo,
  paperVariantFor,
} from '../utils/note';

type Props = {
  item: ItemWithAuthor;
  large?: boolean;
  /** Bare paper for the pinned strip: no shadow, no fastener (the card
   *  wrapper carries the shadow there so it isn't clipped). */
  flat?: boolean;
  /** Compact type + padding for the pinned strip. */
  compact?: boolean;
  /** Floor for the rendered height, so small papers still fill their slot. */
  minHeight?: number;
  /** Show every checklist row instead of the first few. */
  showAllEntries?: boolean;
  /** Cap on visible checklist rows before a "+N more" line (default 6). */
  maxEntries?: number;
  entries?: ListEntry[];
  onToggleEntry?: (entry: ListEntry) => void;
  /** Resolved signed URL for a photo item. */
  photoUrl?: string | null;
  /** Draw a default 4:3 photo frame when a sample photo has no image yet, so
   *  the sample paper measures like a real photo note. */
  photoPlaceholder?: boolean;
  /** Use the photo's full intrinsic aspect instead of the board's 2:3–16:9
   *  clamp (the note viewer enlarges it). */
  photoFullSize?: boolean;
  /** Pack paper palette override (shop paper previews). */
  paperStyle?: { bg?: string; ink?: string; edge?: string; texture?: string; header?: string } | null;
  /** The pack's note holder style (round magnet, gingham tape, clip, hazard). */
  holderStyle?: HolderStyle;
};

const TITLE_LINES = 3;
const ENTRY_LIMIT = 6;

/** Small deterministic LCG for pattern scatter: identical on every render. */
function seededRandom(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

const clampPct = (value: number) => Math.min(97, Math.max(3, value));

/** Scatter `count` jittered spots over a cols × rows grid. */
function scatter(seed: number, cols: number, rows: number, jitter = 0.8) {
  const rand = seededRandom(seed);
  return Array.from({ length: cols * rows }, (_, index) => {
    const col = index % cols;
    const row = Math.floor(index / cols);
    const left = ((col + 0.5) * 100) / cols + (rand() - 0.5) * (100 / cols) * jitter;
    const top = ((row + 0.5) * 100) / rows + (rand() - 0.5) * (100 / rows) * jitter;
    return {
      left: clampPct(left),
      top: clampPct(top),
      scale: 0.65 + rand() * 0.7,
      opacity: 0.38 + rand() * 0.5,
      rotate: -35 + rand() * 70,
    };
  });
}

const HEART_SPOTS = scatter(0x9e3779b9, 9, 8);
const CLOUD_SPOTS = scatter(0x51ed270b, 3, 3, 0.65).map((spot) => ({
  ...spot,
  scale: 0.9 + (spot.scale - 0.65) * 0.9,
  opacity: 0.55 + (spot.opacity - 0.38) * 0.8,
}));
const SPARKLE_SPOTS = scatter(0x7f4a7c15, 8, 7, 0.9);

/** Scale type down for the pinned strip (~75%, floored at 10). */
function compactFont(full: number, compact: boolean): number {
  return compact ? Math.max(10, Math.round(full * 0.75)) : full;
}

/** Texture drawn under the note text. Shared by the board, shop previews and
 *  the paper swatches so a paper looks identical everywhere. */
export function PaperTexture({
  texture,
  ink,
  header,
  scale = 1,
}: {
  texture?: string;
  ink: string;
  header?: string;
  /** Shrinks fixed-size details (heart dots) for small shop/composer thumbs. */
  scale?: number;
}) {
  if (!texture || texture === 'plain') return null;
  const rows = Array.from({ length: 5 }, (_, index) => 22 + index * 16);
  if (texture === 'gingham') {
    return (
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
          <View
            key={`gc${i}`}
            style={[styles.ginghamCol, { left: `${i * 12.5}%` }]}
          />
        ))}
        {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
          <View
            key={`gr${i}`}
            style={[styles.ginghamRow, { top: `${i * 12.5}%` }]}
          />
        ))}
      </View>
    );
  }
  if (texture === 'hearts') {
    return (
      <View style={[StyleSheet.absoluteFill, styles.textureClip]} pointerEvents="none">
        {HEART_SPOTS.map((spot, index) => (
          <Text
            key={`h${index}`}
            style={[
              styles.heartDot,
              {
                left: `${spot.left}%`,
                top: `${spot.top}%`,
                fontSize: 8.5 * scale * spot.scale,
                lineHeight: 11 * scale * spot.scale,
                marginLeft: -5 * scale * spot.scale,
                marginTop: -6 * scale * spot.scale,
                opacity: spot.opacity,
                transform: [{ rotate: `${spot.rotate}deg` }],
              },
            ]}
          >
            ♥
          </Text>
        ))}
      </View>
    );
  }
  if (texture === 'clouds') {
    return (
      <View style={[StyleSheet.absoluteFill, styles.textureClip]} pointerEvents="none">
        {CLOUD_SPOTS.map((spot, index) => {
          const width = 30 * scale * spot.scale;
          const height = 16 * scale * spot.scale;
          return (
            <View
              key={`c${index}`}
              style={[
                styles.cloud,
                {
                  left: `${spot.left}%`,
                  top: `${spot.top}%`,
                  width,
                  height,
                  marginLeft: -width / 2,
                  marginTop: -height / 2,
                  opacity: spot.opacity,
                },
              ]}
            >
              <View style={styles.cloudBase} />
              <View style={styles.cloudPuffLeft} />
              <View style={styles.cloudPuffRight} />
              <View style={styles.cloudPuffTop} />
            </View>
          );
        })}
      </View>
    );
  }
  if (texture === 'sparkles') {
    return (
      <View style={[StyleSheet.absoluteFill, styles.textureClip]} pointerEvents="none">
        {SPARKLE_SPOTS.map((spot, index) => {
          const size = 9 * scale * spot.scale;
          return (
            <Text
              key={`s${index}`}
              style={[
                styles.sparkleDot,
                {
                  left: `${spot.left}%`,
                  top: `${spot.top}%`,
                  color: ink,
                  fontSize: size,
                  lineHeight: size * 1.1,
                  marginLeft: -size / 2,
                  marginTop: -size * 0.55,
                  opacity: spot.opacity,
                  transform: [{ rotate: `${spot.rotate}deg` }],
                },
              ]}
            >
              ✦
            </Text>
          );
        })}
      </View>
    );
  }
  if (texture === 'diary') {
    return (
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        {rows.map((top) => (
          <View
            key={top}
            style={[styles.textureLine, { top: `${top}%`, backgroundColor: ink }]}
          />
        ))}
        <View style={styles.diaryMargin} />
      </View>
    );
  }
  if (texture === 'ruled') {
    return (
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        {rows.map((top) => (
          <View
            key={top}
            style={[styles.textureLine, { top: `${top}%`, backgroundColor: ink }]}
          />
        ))}
      </View>
    );
  }
  if (texture === 'recipe') {
    return (
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        {rows.map((top) => (
          <View
            key={top}
            style={[styles.textureLine, { top: `${top}%`, backgroundColor: ink }]}
          />
        ))}
        <View style={styles.textureMargin} />
      </View>
    );
  }
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {texture === 'reward' && header ? (
        <View style={[styles.textureHeader, { backgroundColor: header }]} />
      ) : null}
      {rows.map((top) => (
        <View
          key={`h${top}`}
          style={[styles.textureLine, { top: `${top}%`, backgroundColor: ink }]}
        />
      ))}
      {[18, 36, 54, 72, 90].map((left) => (
        <View
          key={`v${left}`}
          style={[styles.textureColumn, { left: `${left}%`, backgroundColor: ink }]}
        />
      ))}
    </View>
  );
}

export function NotePaper({
  item,
  large = false,
  flat = false,
  compact = false,
  minHeight,
  showAllEntries = false,
  maxEntries,
  entries = [],
  onToggleEntry,
  photoUrl,
  paperStyle,
  holderStyle = 'magnet',
  photoPlaceholder = false,
  photoFullSize = false,
}: Props) {
  const variant = paperVariantFor(item.type);
  const basePalette = noteColors[item.color];
  const palette = paperStyle
    ? {
        bg: paperStyle.bg ?? basePalette.bg,
        ink: paperStyle.ink ?? basePalette.ink,
        edge: paperStyle.edge ?? basePalette.edge,
        shadow: basePalette.shadow,
      }
    : basePalette;
  const done = Boolean(item.doneAt);
  const age = timeAgo(item.createdAt);

  const isPhoto = variant === 'photo';
  // Show the whole photo: size the frame from the image's intrinsic aspect
  // (via onLoad) with contentFit contain, so nothing is ever cropped.
  // Clamped so extreme shapes (panoramas, tall screenshots) letterbox a
  // little instead of exploding the board layout; the card re-measures via
  // onLayout and the board reflows around it. Keyed by URI (no reset effect)
  // so a changed photo re-resolves instead of reusing a stale aspect.
  const [aspects, setAspects] = useState<Record<string, number>>({});
  const imgAspect = photoUrl ? aspects[photoUrl] : undefined;
  const aspect =
    imgAspect && Number.isFinite(imgAspect) && imgAspect > 0
      ? photoFullSize
        ? Math.min(4, Math.max(1 / 4, imgAspect))
        : Math.min(16 / 9, Math.max(2 / 3, imgAspect))
      : 4 / 3;
  const cardBg = paperStyle ? palette.bg : item.color === 'paper' ? colors.paper : palette.bg;
  const borderColor = paperStyle
    ? palette.edge
    : item.color === 'paper'
      ? colors.paperEdge
      : palette.edge;

  const bodyTrimmed = item.type === 'note' ? (item.body ?? '').trim() : '';
  const bodyLen = bodyTrimmed.length;
  // Handwriting sized by length: a two-word note is a bold little slip, a
  // sentence is smaller, anything longer is body size.
  const bodyBase = large
    ? 26
    : item.type !== 'note'
      ? 18
      : bodyLen > 0 && bodyLen <= 20 && !bodyTrimmed.includes('\n')
        ? 33
        : bodyLen <= 60
          ? 25
          : 20;
  const bodyFontSize = compactFont(bodyBase, compact && !large);
  const heroNote = !large && item.type === 'note' && bodyLen > 0 && bodyLen <= 20 && !bodyTrimmed.includes('\n');

  const rawName = item.author?.displayName?.trim();
  const authorName = rawName ? rawName : item.createdBy ? null : 'Former member';

  return (
    <View
      style={[
        styles.paper,
        {
          backgroundColor: cardBg,
          borderColor,
          borderWidth: paperStyle || item.color === 'paper' ? 1 : 0,
          borderTopLeftRadius: 3,
          borderTopRightRadius: 5,
          borderBottomRightRadius: 3,
          borderBottomLeftRadius: 4,
          minHeight: minHeight ?? undefined,
          padding: compact ? 10 : large ? 22 : variant === 'photo' ? 14 : 16,
        },
        // boxShadow draws on both platforms; elevation would double-draw the
        // shadow on Android, so it stays off the paper.
        flat ? { boxShadow: undefined } : styles.raised,
      ]}
    >
      <PaperTexture
        texture={paperStyle?.texture}
        ink={palette.ink}
        header={paperStyle?.header}
      />
      {!flat ? (
        <View accessible={false}>
          <FastenerView fastener={fastenerForItem(item.id, holderStyle)} />
        </View>
      ) : null}

      <View style={styles.body}>
        {isPhoto && photoUrl ? (
          <Image
            source={{ uri: photoUrl }}
            style={[styles.image, { borderRadius: 2, aspectRatio: aspect }]}
            contentFit="contain"
            onLoad={(e) => {
              const { width, height } = e.source;
              if (width > 0 && height > 0 && photoUrl) {
                const next = width / height;
                setAspects((prev) =>
                  prev[photoUrl] === next ? prev : { ...prev, [photoUrl]: next },
                );
              }
            }}
            accessible
            accessibilityLabel={item.body?.trim() ? item.body.trim() : 'Attached photo'}
            accessibilityRole="image"
          />
        ) : isPhoto && photoPlaceholder ? (
          <View
            style={[styles.image, styles.photoPlaceholder, { borderRadius: 2, aspectRatio: 4 / 3 }]}
            accessible={false}
          >
            <MaterialCommunityIcons
              name="image-outline"
              size={24}
              color={palette.ink}
              style={styles.photoPlaceholderIcon}
            />
          </View>
        ) : null}

        {variant === 'list' ? (
          <ListBody
            item={item}
            entries={entries}
            large={large || showAllEntries}
            maxEntries={maxEntries}
            onToggleEntry={onToggleEntry}
            compact={compact}
          />
        ) : variant === 'appointment' ? (
          <TicketBody item={item} palette={palette} done={done} large={large} compact={compact} />
        ) : isPhoto ? (
          item.body?.trim() ? (
            <Text
              numberOfLines={large ? undefined : 3}
              style={[styles.text, styles.photoCaption, { color: palette.ink, fontSize: bodyFontSize }]}
            >
              {item.body}
            </Text>
          ) : null
        ) : (
          <Text
            numberOfLines={large ? undefined : 6}
            style={[
              styles.text,
              heroNote && { fontFamily: fonts.hand.bold },
              {
                color: palette.ink,
                fontSize: bodyFontSize,
                lineHeight: bodyFontSize * 1.2,
                textDecorationLine: done ? 'line-through' : 'none',
                opacity: done ? 0.55 : 1,
              },
            ]}
          >
            {item.body ?? ''}
          </Text>
        )}
      </View>

      {authorName || age ? (
        <Text
          numberOfLines={1}
          style={[styles.meta, { color: palette.ink, fontSize: compactFont(11.5, compact) }]}
        >
          {[authorName, age].filter(Boolean).join(' · ')}
        </Text>
      ) : null}
      {item.sharedFromApp || item.sharedFromAuthor ? (
        <Text
          numberOfLines={1}
          style={[styles.sharedFrom, { fontSize: compactFont(11, compact) }]}
        >
          {[item.sharedFromApp ? `Shared from ${item.sharedFromApp}` : null, item.sharedFromAuthor]
            .filter(Boolean)
            .join(' · ')}
        </Text>
      ) : null}
    </View>
  );
}

function TicketBody({
  item,
  palette,
  done,
  large,
  compact,
}: {
  item: ItemWithAuthor;
  palette: { bg: string; ink: string; edge: string; shadow: string };
  done: boolean;
  large: boolean;
  compact: boolean;
}) {
  const parts = item.eventAt ? ticketDay(item.eventAt) : null;
  return (
    <View style={styles.ticketRow}>
      {parts ? (
        <View style={styles.calBlock}>
          <Text style={[styles.calDow, { fontSize: compactFont(12, compact) }]}>{parts.dow}</Text>
          <Text
            style={[
              styles.calDay,
              {
                color: palette.ink,
                fontSize: compactFont(30, compact),
                lineHeight: compactFont(32, compact),
              },
            ]}
          >
            {parts.day}
          </Text>
          <Text
            style={[styles.calMon, { color: palette.ink, fontSize: compactFont(12, compact) }]}
          >
            {parts.mon}
          </Text>
        </View>
      ) : null}
      <View style={styles.ticketMain}>
        <Text
          numberOfLines={large ? undefined : TITLE_LINES}
          style={[
            styles.text,
            styles.ticketText,
            {
              color: palette.ink,
              fontSize: large ? 26 : compactFont(20, compact),
              lineHeight: large ? 30 : compactFont(24, compact),
              textDecorationLine: done ? 'line-through' : 'none',
              opacity: done ? 0.55 : 1,
            },
          ]}
        >
          {item.title ?? ''}
        </Text>
        {item.eventAt ? (
          <Text
            style={[
              styles.ticketTime,
              {
                color: palette.ink,
                fontSize: compactFont(19, compact),
                lineHeight: compactFont(23, compact),
              },
            ]}
          >
            {formatEventTime(item.eventAt)}
          </Text>
        ) : null}
        {item.place ? (
          <Text
            style={[styles.place, { color: palette.ink, fontSize: compactFont(14, compact) }]}
            numberOfLines={2}
          >
            {item.place}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

function ListBody({
  item,
  entries,
  large,
  maxEntries,
  onToggleEntry,
  compact,
}: {
  item: ItemWithAuthor;
  entries: ListEntry[];
  large: boolean;
  maxEntries?: number;
  onToggleEntry?: (entry: ListEntry) => void;
  compact: boolean;
}) {
  const sorted = [...entries].sort((a, b) => a.position - b.position);
  const visible = large ? sorted : sorted.slice(0, maxEntries ?? ENTRY_LIMIT);
  const truncated = visible.length < sorted.length;
  return (
    <View>
      {item.title ? (
        <Text
          style={[
            styles.listTitle,
            { color: colors.ink, fontSize: compactFont(26, compact), lineHeight: compactFont(30, compact) },
          ]}
          numberOfLines={2}
        >
          {item.title}
        </Text>
      ) : null}
      <View style={styles.listItems}>
        {visible.map((entry) => {
          const checked = entry.checkedAt !== null;
          const row = (
            <>
              <View
                style={[
                  styles.checkbox,
                  { borderColor: colors.ink },
                  checked && styles.checkboxDone,
                  compact && { width: 15, height: 15, borderRadius: 8 },
                ]}
              >
                {checked ? (
                  <Text style={[styles.checkmark, compact && { fontSize: 9 }]}>✓</Text>
                ) : null}
              </View>
              <Text
                style={[
                  styles.listText,
                  {
                    color: colors.ink,
                    fontSize: compactFont(22, compact),
                    lineHeight: compactFont(24, compact),
                    textDecorationLine: checked ? 'line-through' : 'none',
                    opacity: checked ? 0.55 : 1,
                  },
                ]}
                numberOfLines={2}
              >
                {entry.text}
              </Text>
            </>
          );
          return onToggleEntry ? (
            <Pressable
              key={entry.id}
              style={styles.listRow}
              onPress={() => onToggleEntry(entry)}
              hitSlop={8}
              accessibilityRole="checkbox"
              accessibilityLabel={entry.text}
              accessibilityState={{ checked }}
            >
              {row}
            </Pressable>
          ) : (
            <View key={entry.id} style={styles.listRow}>
              {row}
            </View>
          );
        })}
      </View>
      {!large && truncated ? (
        <Text style={[styles.listMore, { color: colors.ink, fontSize: compactFont(12, compact) }]}>
          +{sorted.length - visible.length} more
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  paper: {
    borderWidth: 1,
  },
  textureClip: { overflow: 'hidden' },
  textureLine: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: StyleSheet.hairlineWidth,
    opacity: 0.18,
  },
  textureColumn: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: StyleSheet.hairlineWidth,
    opacity: 0.14,
  },
  textureHeader: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    height: '18%',
    opacity: 0.85,
  },
  textureMargin: {
    position: 'absolute',
    left: '18%',
    top: 0,
    bottom: 0,
    width: 1,
    backgroundColor: '#C9453A',
    opacity: 0.45,
  },
  ginghamCol: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: '6.25%',
    backgroundColor: colors.paperPattern.gingham,
  },
  ginghamRow: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: '6.25%',
    backgroundColor: colors.paperPattern.gingham,
  },
  heartDot: {
    position: 'absolute',
    fontSize: 8.5,
    lineHeight: 11,
    color: colors.paperPattern.hearts,
    opacity: 0.9,
  },
  cloud: { position: 'absolute' },
  cloudBase: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: '55%',
    borderRadius: 999,
    backgroundColor: colors.paperPattern.cloud,
  },
  cloudPuffLeft: {
    position: 'absolute',
    left: '4%',
    bottom: '14%',
    width: '48%',
    aspectRatio: 1,
    borderRadius: 999,
    backgroundColor: colors.paperPattern.cloud,
  },
  cloudPuffRight: {
    position: 'absolute',
    right: '5%',
    bottom: '8%',
    width: '44%',
    aspectRatio: 1,
    borderRadius: 999,
    backgroundColor: colors.paperPattern.cloud,
  },
  cloudPuffTop: {
    position: 'absolute',
    left: '30%',
    bottom: '30%',
    width: '40%',
    aspectRatio: 1,
    borderRadius: 999,
    backgroundColor: colors.paperPattern.cloud,
  },
  sparkleDot: {
    position: 'absolute',
    opacity: 0.9,
  },
  diaryMargin: {
    position: 'absolute',
    left: '16%',
    top: 0,
    bottom: 0,
    width: 1,
    backgroundColor: colors.paperPattern.diaryMargin,
    opacity: 0.7,
  },
  // Two layers like real paper on a surface: a tight contact shadow where it
  // touches, and a soft drop that falls below it. boxShadow draws on both
  // platforms; elevation would double-draw the shadow on Android.
  raised: {
    boxShadow: '0 1px 1px rgba(0,0,0,0.08), 0 10px 18px -8px rgba(20,30,25,0.45)',
  },
  body: { flexGrow: 1, justifyContent: 'center' },
  image: { width: '100%', marginBottom: 10, marginTop: 6, backgroundColor: colors.imageWash },
  photoPlaceholder: { alignItems: 'center', justifyContent: 'center' },
  photoPlaceholderIcon: { opacity: 0.35 },
  text: { fontFamily: fonts.hand.semibold },
  photoCaption: { textAlign: 'center' },
  ticketText: { fontFamily: fonts.hand.bold },
  ticketRow: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  calBlock: { alignItems: 'center', minWidth: 44, paddingTop: 2 },
  calDow: { fontFamily: fonts.ui.bold, fontSize: 12, letterSpacing: 0.5, color: colors.danger },
  calDay: { fontFamily: fonts.ui.extraBold, fontSize: 30, lineHeight: 32 },
  calMon: { fontFamily: fonts.ui.semibold, fontSize: 12, opacity: 0.7 },
  ticketMain: { flex: 1, flexShrink: 1, minWidth: 0 },
  ticketTime: { fontFamily: fonts.hand.bold, fontSize: 19, lineHeight: 23, marginTop: 2 },
  place: { fontFamily: fonts.ui.semibold, fontSize: 14, marginTop: 6, opacity: 0.85 },
  listTitle: {
    fontFamily: fonts.hand.regular,
    fontSize: 26,
    lineHeight: 30,
    marginTop: 2,
    marginBottom: 4,
    textDecorationLine: 'underline',
  },
  listItems: { gap: 4, marginTop: 6 },
  listRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderBottomWidth: 1,
    borderColor: colors.hairline,
    paddingBottom: 4,
  },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxDone: { backgroundColor: colors.ink, borderColor: colors.ink },
  checkmark: { color: colors.paper, fontSize: 12, fontWeight: '800', marginTop: -1 },
  listText: { flex: 1, fontFamily: fonts.hand.regular, fontSize: 22, lineHeight: 24 },
  listMore: { fontFamily: fonts.ui.semibold, fontSize: 12, opacity: 0.6, marginTop: 8 },
  meta: {
    marginTop: 10,
    fontFamily: fonts.ui.semibold,
    fontSize: 11.5,
    opacity: 0.7,
    textAlign: 'right',
  },
  sharedFrom: {
    marginTop: 2,
    fontFamily: fonts.ui.regular,
    fontSize: 11,
    color: colors.inkSoft,
    opacity: 0.85,
    textAlign: 'right',
  },
});
