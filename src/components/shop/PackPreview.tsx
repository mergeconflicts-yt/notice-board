import { useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { colors, doorTints, fonts } from '../../theme';
import { FridgeDoor } from '../FridgeDoor';
import { NotePaper } from '../NotePaper';
import { MagnetArt } from '../MagnetArt';
import { MAGNET_SIZE } from '../MagnetLayer';
import { holderStylesForSpec, pickHolder } from '../Pin';
import { REF_W } from '../../utils/layout';
import { SAMPLE_ENTRIES, SAMPLE_PHOTO_URI, sampleItem, type SampleKind } from './packSamples';
import type {
  Board,
  ItemWithAuthor,
  ListEntry,
  PackArt,
  PackDetailPack,
  PackSpecPaper,
} from '../../types';

type Props = {
  pack: PackDetailPack;
  art: PackArt[];
  board: Board | null;
  items: ItemWithAuthor[];
  entries: ListEntry[];
  photoUrl?: string | null;
  height: number;
  owned: boolean;
  onBack: () => void;
};

const ART_SPOTS: {
  top?: `${number}%`;
  left?: `${number}%`;
  right?: `${number}%`;
  bottom?: `${number}%`;
  rotation: number;
}[] = [
  { top: '10%', left: '3%', rotation: -8 },
  { top: '9%', right: '4%', rotation: 7 },
  { top: '45%', right: '2%', rotation: 10 },
  { top: '58%', left: '5%', rotation: -5 },
  { bottom: '20%', right: '30%', rotation: 4 },
];

/** The pack applied to the member's real board, rendered with the same
 *  fridge, paper and magnet components the board uses. */
export function PackPreview({
  pack,
  art,
  board,
  items,
  entries,
  photoUrl,
  height,
  owned,
  onBack,
}: Props) {
  const { width: screenWidth } = useWindowDimensions();
  const [bodyHeight, setBodyHeight] = useState(0);
  const [notesHeight, setNotesHeight] = useState(0);
  const notesOverflow = notesHeight > bodyHeight + 1;
  // The board's two columns are 45% of the measured canvas (screen minus the
  // fridge frame and the canvas' 4 pt side padding). Match that pixel width
  // exactly so note text wraps at the same size as the real fridge.
  const boardW = Math.max(0, screenWidth - 28);
  const noteWidth = Math.round(0.45 * boardW);
  const noteGap = Math.round(0.02 * boardW);
  // Board magnets are 72 pt at the 390 pt reference width, scaled by the
  // measured canvas. Use the same formula so the preview matches the fridge.
  const magnetSize = Math.round((MAGNET_SIZE * boardW) / REF_W);
  const tint = doorTints[board?.color ?? 'sage'];
  const door = pack.spec.door;
  const tintOverride = door
    ? {
        light: door.light ?? tint.light,
        base: door.base ?? tint.base,
        shade: door.shade ?? tint.shade,
      }
    : undefined;

  const tiles = art
    .filter((item) => item.kind === 'magnet' || item.kind === 'sticker')
    .slice(0, 6);
  const badge = tiles[0] ?? null;
  const overlay = tiles.slice(1, 6);

  const actual = (kind: SampleKind) => items.find((item) => item.type === kind);
  const holderStyles = holderStylesForSpec(pack.spec);
  const paperSpecs = Array.isArray(pack.spec.papers)
    ? pack.spec.papers.filter(
        (paper): paper is PackSpecPaper => Boolean(paper) && typeof paper === 'object',
      )
    : [];
  // A pack can tell the preview which paper suits each sample card (PRD
  // §9.1 `preview.papers`, in card order: note, list, date, photo).
  const previewPapers = Array.isArray(pack.spec.preview?.papers)
    ? pack.spec.preview.papers
    : null;
  const cards = (['note', 'list', 'date', 'photo'] as const).map((kind, index) => {
    const real = actual(kind);
    const item = real ?? sampleItem(kind);
    const itemEntries =
      kind === 'list'
        ? real
          ? entries.filter((entry) => entry.itemId === real.id)
          : SAMPLE_ENTRIES
        : [];
    const previewIndex = previewPapers?.[index];
    // Every sample note wears a paper from this pack — real board notes keep
    // their text/photo but not their old paper colour, so no other pack's
    // paper shows up in the preview.
    const paper =
      (previewIndex !== undefined ? paperSpecs[previewIndex] : undefined) ??
      paperSpecs[index] ??
      paperSpecs[0];
    return { kind, item, entries: itemEntries, paper };
  });

  return (
    <View style={[styles.frameWrap, { height }]}>
      <FridgeDoor
        color={board?.color ?? 'sage'}
        placement="top"
        tintOverride={tintOverride}
        handlePosition="mid"
      >
        <View style={styles.doorContent}>
          <View style={styles.topBar}>
            <Pressable
              onPress={onBack}
              style={styles.back}
              accessibilityRole="button"
              accessibilityLabel="Back"
            >
              <MaterialCommunityIcons name="chevron-left" size={26} color={colors.onPine} />
            </Pressable>
            <View style={styles.nameWrap}>
              <View style={styles.namePill}>
                <Text style={styles.nameText} numberOfLines={1}>
                  {board?.name ?? pack.name}
                </Text>
              </View>
            </View>
            <View style={styles.topRight}>
              {!owned ? (
                <View style={styles.previewTag}>
                  <Text style={styles.previewTagText}>PREVIEW</Text>
                </View>
              ) : null}
            </View>
          </View>

          <View
            style={styles.previewBody}
            onLayout={(e) => setBodyHeight(e.nativeEvent.layout.height)}
          >
            <ScrollView
              style={styles.noteScroll}
              contentContainerStyle={[styles.noteGrid, { columnGap: noteGap }]}
              showsVerticalScrollIndicator={false}
              // Full-size notes only scroll when they do not fit; otherwise the
              // page keeps the gesture.
              scrollEnabled={notesOverflow}
              onContentSizeChange={(_, height) => setNotesHeight(height)}
              nestedScrollEnabled
              directionalLockEnabled
            >
              {cards.map((card, index) => (
                <View
                  key={card.item.id}
                  style={[
                    styles.noteCell,
                    {
                      width: noteWidth,
                      transform: [{ rotate: `${[-2.2, 1.9, 1.4, -1.8][index]}deg` }],
                    },
                  ]}
                >
                  <NotePaper
                    item={card.item}
                    entries={card.entries}
                    photoUrl={
                      card.kind === 'photo' ? (photoUrl ?? SAMPLE_PHOTO_URI) : null
                    }
                    photoPlaceholder={card.kind === 'photo' && !photoUrl && !SAMPLE_PHOTO_URI}
                    holderStyle={pickHolder(
                      holderStyles,
                      card.item.id,
                      card.paper?.fastener,
                    )}
                    paperStyle={
                      card.paper
                        ? {
                            bg: card.paper.bg,
                            ink: card.paper.ink,
                            edge: colors.paperEdge,
                            texture: card.paper.texture,
                            header: card.paper.header,
                          }
                        : null
                    }
                  />
                </View>
              ))}
            </ScrollView>

            {overlay.map((item, index) => {
              const spot = ART_SPOTS[index % ART_SPOTS.length];
              const { rotation, ...position } = spot;
              return (
                <View key={item.artId} style={[styles.float, position]} pointerEvents="none">
                  <MagnetArt art={item} size={magnetSize} rotation={rotation} />
                </View>
              );
            })}
          </View>

          {badge ? (
            <View
              style={[
                styles.badge,
                {
                  width: magnetSize + 16,
                  height: magnetSize + 16,
                  borderRadius: (magnetSize + 16) / 2,
                },
              ]}
              pointerEvents="none"
            >
              <MagnetArt art={badge} size={magnetSize} />
            </View>
          ) : null}
        </View>
      </FridgeDoor>
    </View>
  );
}

const styles = StyleSheet.create({
  frameWrap: { marginTop: 6 },
  doorContent: { flex: 1 },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 24,
  },
  back: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(7, 51, 42, 0.55)',
  },
  nameWrap: { flex: 1, alignItems: 'center', paddingHorizontal: 8 },
  namePill: {
    maxWidth: 220,
    flexShrink: 1,
    height: 38,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(7, 51, 42, 0.7)',
    paddingHorizontal: 18,
  },
  nameText: { fontFamily: fonts.ui.extraBold, fontSize: 15, color: colors.onPine },
  topRight: { width: 72, alignItems: 'flex-end' },
  previewTag: {
    backgroundColor: colors.brandYellow,
    borderRadius: 7,
    paddingHorizontal: 9,
    paddingVertical: 4,
    transform: [{ rotate: '3deg' }],
    shadowColor: colors.black,
    shadowOpacity: 0.2,
    shadowRadius: 5,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  previewTagText: {
    fontFamily: fonts.ui.extraBold,
    fontSize: 9,
    letterSpacing: 1,
    color: colors.ink,
  },
  previewBody: {
    flex: 1,
    paddingLeft: 12,
    paddingRight: 12,
    paddingTop: 10,
    paddingBottom: 18,
  },
  noteScroll: { flex: 1 },
  noteGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    rowGap: 10,
  },
  noteCell: {},
  float: { position: 'absolute' },
  badge: {
    position: 'absolute',
    right: 16,
    bottom: 12,
    backgroundColor: colors.paper,
    borderWidth: 2,
    borderColor: colors.brandYellow,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
