import { StyleSheet, View } from 'react-native';
import { colors } from '../../theme';
import { NotePaper } from '../NotePaper';
import { holderStylesForSpec, pickHolder } from '../Pin';
import { ShopArt } from './ShopArt';
import {
  SAMPLE_ENTRIES,
  SAMPLE_PHOTO_URI,
  sampleItem,
  type SampleKind,
} from './packSamples';
import type { ShopPack } from '../../types';

/** Scene coordinates: the four sample notes are laid out at a real, readable
 *  size, then the whole scene is scaled down into the shop card. */
const SCENE_W = 300;
const SCENE_H = 330;
const NOTE_W = 132;
const NOTE_GAP = 10;

const KINDS: SampleKind[] = ['note', 'list', 'date', 'photo'];
const TILT = [-2.2, 1.9, 1.4, -1.8];

type Props = {
  pack: ShopPack;
  width: number;
  height: number;
};

/** Mini version of the pack-detail sample fridge: the pack's real papers,
 *  pins and two featured magnets on the pack's door colour. */
export function PackCardPreview({ pack, width, height }: Props) {
  const papers = pack.papers ?? [];
  const preview = pack.preview?.papers;
  const holderStyles = holderStylesForSpec({
    holder: pack.holder,
    holders: pack.holders,
  });
  const scale = Math.min(width / SCENE_W, height / SCENE_H);

  return (
    <View
      style={[
        styles.frame,
        {
          width,
          height,
          backgroundColor: pack.cardBg ?? colors.paperEdge,
        },
      ]}
      pointerEvents="none"
    >
      <View
        style={{
          position: 'absolute',
          left: (width - SCENE_W) / 2,
          top: (height - SCENE_H) / 2,
          width: SCENE_W,
          height: SCENE_H,
          transform: [{ scale }],
        }}
      >
        <View style={styles.grid}>
          {KINDS.map((kind, index) => {
            const item = sampleItem(kind);
            const previewIndex = preview?.[index];
            const paper =
              papers.length > 0
                ? papers[
                    previewIndex !== undefined && papers[previewIndex]
                      ? previewIndex
                      : index % papers.length
                  ]
                : undefined;
            return (
              <View
                key={kind}
                style={[
                  styles.note,
                  {
                    width: NOTE_W,
                    transform: [{ rotate: `${TILT[index]}deg` }],
                  },
                ]}
              >
                <NotePaper
                  item={item}
                  compact
                  liteTexture
                  maxEntries={3}
                  entries={kind === 'list' ? SAMPLE_ENTRIES : []}
                  photoUrl={kind === 'photo' ? SAMPLE_PHOTO_URI : null}
                  holderStyle={pickHolder(holderStyles, item.id, paper?.fastener)}
                  paperStyle={
                    paper
                      ? {
                          bg: paper.bg,
                          ink: paper.ink,
                          edge: colors.paperEdge,
                          texture: paper.texture,
                          header: paper.header,
                        }
                      : null
                  }
                />
              </View>
            );
          })}
        </View>

        {pack.cardArt.slice(0, 2).map((art, index) => (
          <View
            key={art.artId}
            style={[
              styles.magnet,
              index === 0 ? styles.magnetTop : styles.magnetBottom,
            ]}
          >
            <ShopArt art={[art]} size={index === 0 ? 46 : 40} tilt={false} />
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { overflow: 'hidden' },
  grid: {
    position: 'absolute',
    top: 10,
    left: (SCENE_W - NOTE_W * 2 - NOTE_GAP) / 2,
    width: NOTE_W * 2 + NOTE_GAP,
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 8,
  },
  note: {},
  magnet: { position: 'absolute', zIndex: 3 },
  magnetTop: { top: 2, right: 2, transform: [{ rotate: '8deg' }] },
  magnetBottom: { bottom: 4, left: 0, transform: [{ rotate: '-8deg' }] },
});
