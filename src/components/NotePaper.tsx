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
  /** Draw a sparser paper pattern for tiny preview cards. */
  liteTexture?: boolean;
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

const HEART_SPOTS = scatter(0x9e3779b9, 4, 4, 0.8);
const CLOUD_SPOTS = scatter(0x51ed270b, 3, 3, 0.65).map((spot) => ({
  ...spot,
  scale: 0.9 + (spot.scale - 0.65) * 0.9,
  opacity: 0.55 + (spot.opacity - 0.38) * 0.8,
}));
const SPARKLE_SPOTS = scatter(0x7f4a7c15, 5, 4, 0.85);
const SNOW_SPOTS = scatter(0x2f9e44a1, 5, 5, 0.85).map((spot) => ({
  ...spot,
  scale: 0.78 + (spot.scale - 0.65) * 0.85,
  opacity: 0.3 + (spot.opacity - 0.38) * 0.6,
}));
const CONFETTI_SPOTS = scatter(0x16a34a11, 5, 6, 0.92);
const STREAMER_SPOTS = [
  { left: 7, height: 23, rotate: -8 },
  { left: 21, height: 15, rotate: 6 },
  { left: 35, height: 27, rotate: -4 },
  { left: 51, height: 18, rotate: 9 },
  { left: 65, height: 25, rotate: -6 },
  { left: 79, height: 14, rotate: 5 },
  { left: 92, height: 21, rotate: -9 },
];
const FIREWORK_SPOTS = [
  { left: 25, top: 26, scale: 1 },
  { left: 73, top: 45, scale: 0.78 },
  { left: 42, top: 75, scale: 0.62 },
];
const KRAFT_SPOTS = scatter(0x6b726166, 9, 12, 0.9).map((spot) => ({
  ...spot,
  scale: 0.5 + (spot.scale - 0.65) * 0.5,
  opacity: 0.3 + (spot.opacity - 0.38) * 0.5,
}));
const LEMON_SLICES = [
  { left: 10, top: 10, size: 15, rotate: 12 },
  { left: 40, top: 7, size: 13, rotate: -18 },
  { left: 72, top: 13, size: 16, rotate: 8 },
  { left: 24, top: 36, size: 14, rotate: -10 },
  { left: 56, top: 32, size: 15, rotate: 22 },
  { left: 87, top: 41, size: 13, rotate: -8 },
  { left: 11, top: 64, size: 15, rotate: 16 },
  { left: 43, top: 61, size: 13, rotate: -22 },
  { left: 76, top: 69, size: 16, rotate: 6 },
  { left: 29, top: 88, size: 14, rotate: -12 },
  { left: 62, top: 90, size: 13, rotate: 18 },
];
const LEMON_LEAVES = [
  { left: 25, top: 20, rotate: 34 },
  { left: 58, top: 19, rotate: -28 },
  { left: 85, top: 30, rotate: 18 },
  { left: 38, top: 48, rotate: -20 },
  { left: 68, top: 52, rotate: 30 },
  { left: 18, top: 77, rotate: -14 },
  { left: 52, top: 80, rotate: 22 },
  { left: 88, top: 84, rotate: -30 },
];
const PLUM_SPRIGS = [
  {
    left: 8,
    top: 58,
    length: 46,
    rotate: -20,
    flowers: [
      { left: 14, top: 48, size: 25 },
      { left: 42, top: 30, size: 19 },
    ],
  },
  {
    left: 48,
    top: 33,
    length: 40,
    rotate: 22,
    flowers: [
      { left: 57, top: 46, size: 22 },
      { left: 80, top: 22, size: 17 },
    ],
  },
];
const COIN_LATTICE = Array.from({ length: 5 }, (_, row) =>
  Array.from({ length: 5 }, (_, col) => ({
    left: col * 20 + (row % 2 === 0 ? 0 : 10) - 2,
    top: row * 17 - 4,
    opacity: 0.5 + ((row + col) % 3) * 0.12,
  })),
).flat();
const STAR_DOT_SPOTS = scatter(0x51a3c7d1, 6, 6, 0.88);
const SPRINKLE_SPOTS = scatter(0x9b1f3ab5, 6, 7, 0.95);
const WRAP_DOTS = scatter(0x2c4b9e11, 4, 5, 0.4);
const CANDLES = [
  { left: 8, height: 20 },
  { left: 22, height: 27 },
  { left: 36, height: 17 },
  { left: 50, height: 24 },
  { left: 64, height: 15 },
  { left: 78, height: 22 },
];
const COMPOSITION_DOTS = Array.from({ length: 8 }, (_, row) =>
  Array.from({ length: 6 }, (_, col) => ({
    left: 8 + col * 16.4,
    top: 8 + row * 12.2,
  })),
).flat();

/** Scale type down for the pinned strip (~75%, floored at 10). */
function compactFont(full: number, compact: boolean): number {
  return compact ? Math.max(10, Math.round(full * 0.75)) : full;
}

/** Texture drawn under the note text. Shared by the board, shop previews and
 *  the paper swatches so a paper looks identical everywhere. */
function sampleSpots<T>(list: T[], max: number, lite: boolean): T[] {
  if (!lite || list.length <= max) return list;
  const step = list.length / max;
  return Array.from({ length: max }, (_, index) =>
    list[Math.min(list.length - 1, Math.floor(index * step))],
  );
}

export function PaperTexture({
  texture,
  ink,
  header,
  scale = 1,
  lite = false,
}: {
  texture?: string;
  ink: string;
  header?: string;
  /** Shrinks fixed-size details (heart dots) for small shop/composer thumbs. */
  scale?: number;
  /** Fewer native pattern nodes for tiny, scaled-down previews. */
  lite?: boolean;
}) {
  if (!texture || texture === 'plain') return null;
  const rows = lite
    ? [24, 48, 72]
    : Array.from({ length: 5 }, (_, index) => 22 + index * 16);
  if (texture === 'pink_gingham') {
    const count = lite ? 3 : 5;
    return (
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        {Array.from({ length: count }, (_, i) => (
          <View
            key={`pgc${i}`}
            style={[
              styles.ginghamCol,
              {
                left: `${(i * 100) / count}%`,
                width: '10%',
                backgroundColor: 'rgba(226,124,150,.55)',
              },
            ]}
          />
        ))}
        {Array.from({ length: count }, (_, i) => (
          <View
            key={`pgr${i}`}
            style={[
              styles.ginghamRow,
              {
                top: `${(i * 100) / count}%`,
                height: '10%',
                backgroundColor: 'rgba(226,124,150,.55)',
              },
            ]}
          />
        ))}
      </View>
    );
  }
  if (texture === 'gingham') {
    const count = lite ? 4 : 8;
    return (
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        {Array.from({ length: count }, (_, i) => (
          <View
            key={`gc${i}`}
            style={[styles.ginghamCol, { left: `${(i * 100) / count}%` }]}
          />
        ))}
        {Array.from({ length: count }, (_, i) => (
          <View
            key={`gr${i}`}
            style={[styles.ginghamRow, { top: `${(i * 100) / count}%` }]}
          />
        ))}
      </View>
    );
  }
  if (texture === 'hearts') {
    return (
      <View style={[StyleSheet.absoluteFill, styles.textureClip]} pointerEvents="none">
        {sampleSpots(HEART_SPOTS, 6, lite).map((spot, index) => (
          <Text
            key={`h${index}`}
            style={[
              styles.heartDot,
              {
                left: `${spot.left}%`,
                top: `${spot.top}%`,
                fontSize: 10.5 * scale * spot.scale,
                lineHeight: 13 * scale * spot.scale,
                marginLeft: -6 * scale * spot.scale,
                marginTop: -7 * scale * spot.scale,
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
        {sampleSpots(CLOUD_SPOTS, 4, lite).map((spot, index) => {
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
        {sampleSpots(SPARKLE_SPOTS, 6, lite).map((spot, index) => {
          const size = 10.5 * scale * spot.scale;
          return (
            <Text
              key={`s${index}`}
              style={[
                styles.sparkleDot,
                {
                  left: `${spot.left}%`,
                  top: `${spot.top}%`,
                  color: colors.paperPattern.sparkle,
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
  if (texture === 'candy_stripe') {
    return (
      <View style={[StyleSheet.absoluteFill, styles.textureClip]} pointerEvents="none">
        <View style={styles.stripeField}>
          {Array.from({ length: lite ? 14 : 28 }, (_, index) => (
            <View
              key={`cs${index}`}
              style={[
                styles.candyStripe,
                {
                  top: `${index * (lite ? 8.4 : 4.2)}%`,
                  backgroundColor: colors.packPaper.candyStripe,
                },
              ]}
            />
          ))}
        </View>
      </View>
    );
  }
  if (texture === 'snowfall') {
    return (
      <View style={[StyleSheet.absoluteFill, styles.textureClip]} pointerEvents="none">
        {sampleSpots(SNOW_SPOTS, 6, lite).map((spot, index) => {
          const size = 6 * scale * spot.scale;
          return (
            <View
              key={`sf${index}`}
              style={[
                styles.flake,
                {
                  left: `${spot.left}%`,
                  top: `${spot.top}%`,
                  width: size,
                  height: size,
                  marginLeft: -size / 2,
                  marginTop: -size / 2,
                  opacity: spot.opacity,
                },
              ]}
            >
              {[0, 60, 120].map((angle) => (
                <View
                  key={angle}
                  style={[
                    styles.flakeSpoke,
                    {
                      backgroundColor: colors.packPaper.snowfall,
                      transform: [{ rotate: `${angle}deg` }],
                    },
                  ]}
                />
              ))}
            </View>
          );
        })}
      </View>
    );
  }
  if (texture === 'fair_isle') {
    const band = header ?? colors.packPaper.fairIsle.band;
    return (
      <View style={[StyleSheet.absoluteFill, styles.textureClip]} pointerEvents="none">
        <View style={[styles.fairBand, { backgroundColor: band }]} />
        <View style={[styles.fairBandThin, { backgroundColor: band }]} />
        {(lite ? [0, 2, 4, 6, 8] : Array.from({ length: 9 }, (_, i) => i)).map((index) => (
          <View
            key={`fi${index}`}
            style={[
              styles.fairDiamond,
              {
                left: `${index * 11.4 + 3}%`,
                backgroundColor: colors.packPaper.fairIsle.motif,
              },
            ]}
          />
        ))}
        {(lite ? [0, 2, 4, 6, 8, 10] : Array.from({ length: 12 }, (_, i) => i)).map((index) => (
          <View
            key={`fid${index}`}
            style={[
              styles.fairDot,
              {
                left: `${index * 8.4 + 2}%`,
                backgroundColor: colors.packPaper.fairIsle.motif,
              },
            ]}
          />
        ))}
      </View>
    );
  }
  if (texture === 'fireworks') {
    return (
      <View style={[StyleSheet.absoluteFill, styles.textureClip]} pointerEvents="none">
        {sampleSpots(FIREWORK_SPOTS, 2, lite).map((spot, index) => {
          const size = 30 * scale * spot.scale;
          return (
            <View
              key={`fw${index}`}
              style={[
                styles.burst,
                {
                  left: `${spot.left}%`,
                  top: `${spot.top}%`,
                  width: `${size}%`,
                  marginLeft: `-${size / 2}%`,
                  marginTop: `-${size / 2}%`,
                },
              ]}
            >
              {[0, 45, 90, 135].map((angle) => (
                <View
                  key={angle}
                  style={[
                    styles.burstSpoke,
                    {
                      backgroundColor: colors.packPaper.fireworks,
                      transform: [{ rotate: `${angle}deg` }],
                    },
                  ]}
                />
              ))}
              <View style={styles.burstCore} />
            </View>
          );
        })}
      </View>
    );
  }
  if (texture === 'confetti') {
    const deck = colors.packPaper.confetti;
    return (
      <View style={[StyleSheet.absoluteFill, styles.textureClip]} pointerEvents="none">
        {sampleSpots(CONFETTI_SPOTS, 8, lite).map((spot, index) => {
          const width = 2.6 * spot.scale;
          const height = 6.2 * spot.scale;
          return (
            <View
              key={`cf${index}`}
              style={[
                styles.confettiBit,
                {
                  left: `${spot.left}%`,
                  top: `${spot.top}%`,
                  width,
                  height,
                  marginLeft: -width / 2,
                  marginTop: -height / 2,
                  opacity: 0.55 + spot.opacity * 0.45,
                  backgroundColor: deck[index % deck.length],
                  transform: [{ rotate: `${spot.rotate}deg` }],
                },
              ]}
            />
          );
        })}
      </View>
    );
  }
  if (texture === 'streamers') {
    const deck = colors.packPaper.streamers;
    return (
      <View style={[StyleSheet.absoluteFill, styles.textureClip]} pointerEvents="none">
        {sampleSpots(STREAMER_SPOTS, 5, lite).map((spot, index) => (
          <View
            key={`st${index}`}
            style={[
              styles.streamer,
              {
                left: `${spot.left}%`,
                height: `${spot.height}%`,
                backgroundColor: deck[index % deck.length],
                transform: [{ rotate: `${spot.rotate}deg` }],
              },
            ]}
          />
        ))}
      </View>
    );
  }
  if (texture === 'red_packet') {
    const { coin, coinEdge, hole } = colors.packPaper.redPacket;
    return (
      <View style={[StyleSheet.absoluteFill, styles.textureClip]} pointerEvents="none">
        <View style={[styles.coin, { backgroundColor: coin, borderColor: coinEdge }]}>
          <View style={[styles.coinHole, { backgroundColor: hole }]} />
          <View style={styles.coinShine} />
        </View>
      </View>
    );
  }
  if (texture === 'plum_blossom') {
    const { petal, center, branch } = colors.packPaper.plumBlossom;
    return (
      <View style={[StyleSheet.absoluteFill, styles.textureClip]} pointerEvents="none">
        {(lite ? PLUM_SPRIGS.slice(0, 1) : PLUM_SPRIGS).map((sprig, s) => (
          <View key={`pb${s}`} style={StyleSheet.absoluteFill}>
            <View
              style={[
                styles.plumBranch,
                {
                  left: `${sprig.left}%`,
                  top: `${sprig.top}%`,
                  width: `${sprig.length}%`,
                  backgroundColor: branch,
                  transform: [{ rotate: `${sprig.rotate}deg` }],
                },
              ]}
            />
            {(lite ? sprig.flowers.slice(0, 1) : sprig.flowers).map((flower, f) => (
              <View
                key={`pbf${s}-${f}`}
                style={[
                  styles.blossom,
                  {
                    left: `${flower.left}%`,
                    top: `${flower.top}%`,
                    width: `${flower.size}%`,
                  },
                ]}
              >
                {[0, 1, 2, 3, 4].map((index) => {
                  const angle = (index / 5) * Math.PI * 2 - Math.PI / 2;
                  return (
                    <View
                      key={`p${index}`}
                      style={[
                        styles.petal,
                        {
                          left: `${50 + Math.cos(angle) * 26}%`,
                          top: `${50 + Math.sin(angle) * 26}%`,
                          backgroundColor: petal,
                        },
                      ]}
                    />
                  );
                })}
                <View style={[styles.blossomCenter, { backgroundColor: center }]} />
              </View>
            ))}
          </View>
        ))}
      </View>
    );
  }
  if (texture === 'coin_lattice') {
    const coinColor = colors.packPaper.coinLattice.coin;
    return (
      <View style={[StyleSheet.absoluteFill, styles.textureClip]} pointerEvents="none">
        {sampleSpots(COIN_LATTICE, 8, lite).map((coin, index) => (
          <View
            key={`cl${index}`}
            style={[
              styles.latticeCoin,
              {
                left: `${coin.left}%`,
                top: `${coin.top}%`,
                borderColor: coinColor,
                opacity: coin.opacity,
              },
            ]}
          >
            <View style={[styles.latticeHole, { borderColor: coinColor }]} />
          </View>
        ))}
      </View>
    );
  }
  if (texture === 'reward_chart') {
    return (
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        {rows.map((top) => (
          <View
            key={`rc${top}`}
            style={[styles.textureLine, { top: `${top}%`, backgroundColor: ink }]}
          />
        ))}
        {(lite ? [20, 50, 80] : [16, 33, 50, 67, 84]).map((left) => (
          <View
            key={`rcv${left}`}
            style={[styles.textureColumn, { left: `${left}%`, backgroundColor: ink }]}
          />
        ))}
        <Text
          style={[
            styles.chartStar,
            { color: colors.packPaper.goldStar, fontSize: 14 * scale },
          ]}
        >
          ★
        </Text>
      </View>
    );
  }
  if (texture === 'star_dots') {
    return (
      <View style={[StyleSheet.absoluteFill, styles.textureClip]} pointerEvents="none">
        {sampleSpots(STAR_DOT_SPOTS, 8, lite).map((spot, index) => {
          const size = 8 * scale * spot.scale;
          return (
            <Text
              key={`sd${index}`}
              style={[
                styles.starDot,
                {
                  left: `${spot.left}%`,
                  top: `${spot.top}%`,
                  color: colors.packPaper.goldStar,
                  fontSize: size,
                  lineHeight: size * 1.1,
                  marginLeft: -size / 2,
                  marginTop: -size * 0.55,
                  opacity: spot.opacity,
                },
              ]}
            >
              ★
            </Text>
          );
        })}
      </View>
    );
  }
  if (texture === 'tick_boxes') {
    return (
      <View style={[StyleSheet.absoluteFill, styles.textureClip]} pointerEvents="none">
        {(lite ? [24, 60] : [18, 38, 58, 78]).map((top) => (
          <View key={`tb${top}`} style={StyleSheet.absoluteFill}>
            <View style={[styles.tickBox, { top: `${top}%`, borderColor: ink }]} />
            <View style={[styles.tickLine, { top: `${top + 3.4}%`, backgroundColor: ink }]} />
          </View>
        ))}
      </View>
    );
  }
  if (texture === 'certificate') {
    const { frame, seal } = colors.packPaper.certificate;
    return (
      <View style={[StyleSheet.absoluteFill, styles.textureClip]} pointerEvents="none">
        <View style={[styles.certFrame, { borderColor: frame }]} />
        <View style={[styles.certInner, { borderColor: frame }]} />
        <View style={[styles.certSeal, { backgroundColor: seal }]}>
          <Text style={[styles.certRibbon, { fontSize: 6.5 * scale }]}>★</Text>
        </View>
      </View>
    );
  }
  if (texture === 'invitation') {
    return (
      <View style={[StyleSheet.absoluteFill, styles.textureClip]} pointerEvents="none">
        <View style={[styles.dashedFrame, { borderColor: ink }]} />
      </View>
    );
  }
  if (texture === 'sprinkles') {
    const deck = colors.packPaper.sprinkles;
    return (
      <View style={[StyleSheet.absoluteFill, styles.textureClip]} pointerEvents="none">
        {sampleSpots(SPRINKLE_SPOTS, 10, lite).map((spot, index) => {
          const width = 1.6 * spot.scale;
          const height = 4.6 * spot.scale;
          return (
            <View
              key={`sp${index}`}
              style={[
                styles.sprinkleBit,
                {
                  left: `${spot.left}%`,
                  top: `${spot.top}%`,
                  width,
                  height,
                  marginLeft: -width / 2,
                  marginTop: -height / 2,
                  backgroundColor: deck[index % deck.length],
                  transform: [{ rotate: `${spot.rotate}deg` }],
                },
              ]}
            />
          );
        })}
      </View>
    );
  }
  if (texture === 'wrapping_paper') {
    const deck = colors.packPaper.wrapping;
    return (
      <View style={[StyleSheet.absoluteFill, styles.textureClip]} pointerEvents="none">
        {sampleSpots(WRAP_DOTS, 6, lite).map((spot, index) => {
          const size = 8.4 * spot.scale;
          return (
            <View
              key={`wp${index}`}
              style={[
                styles.wrapDot,
                {
                  left: `${spot.left}%`,
                  top: `${spot.top}%`,
                  width: `${size}%`,
                  marginLeft: `-${size / 2}%`,
                  marginTop: `-${size / 2}%`,
                  backgroundColor: deck[index % deck.length],
                },
              ]}
            />
          );
        })}
      </View>
    );
  }
  if (texture === 'candle_row') {
    const deck = colors.packPaper.candles;
    return (
      <View style={[StyleSheet.absoluteFill, styles.textureClip]} pointerEvents="none">
        <View style={[styles.candleLine, { backgroundColor: ink }]} />
        {sampleSpots(CANDLES, 3, lite).map((candle, index) => (
          <View key={`cd${index}`} style={StyleSheet.absoluteFill}>
            <View
              style={[
                styles.candle,
                {
                  left: `${candle.left}%`,
                  height: `${candle.height}%`,
                  backgroundColor: deck[index % deck.length],
                },
              ]}
            />
            <View
              style={[
                styles.candleFlame,
                {
                  left: `${candle.left + 0.5}%`,
                  bottom: `${candle.height + 9}%`,
                  backgroundColor: colors.packPaper.goldStar,
                },
              ]}
            />
          </View>
        ))}
      </View>
    );
  }
  if (texture === 'handwriting') {
    return (
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        {[20, 36, 52, 68, 84].map((top) => (
          <View key={`hw${top}`} style={StyleSheet.absoluteFill}>
            <View style={[styles.handLine, { top: `${top}%`, backgroundColor: ink }]} />
            <View style={[styles.handMid, { top: `${top - 6}%`, borderColor: ink }]} />
          </View>
        ))}
      </View>
    );
  }
  if (texture === 'permission_slip') {
    return (
      <View style={[StyleSheet.absoluteFill, styles.textureClip]} pointerEvents="none">
        {[24, 42, 60].map((top) => (
          <View key={`ps${top}`} style={[styles.slipRule, { top: `${top}%`, borderColor: ink }]} />
        ))}
        <View style={[styles.slipSign, { backgroundColor: ink }]} />
        <View style={[styles.tickBox, { top: '10%', left: '10%', borderColor: ink }]} />
      </View>
    );
  }
  if (texture === 'blackboard') {
    const { smudge, chalk, edge } = colors.packPaper.blackboard;
    return (
      <View style={[StyleSheet.absoluteFill, styles.textureClip]} pointerEvents="none">
        <View style={[styles.boardEdge, { borderColor: edge }]} />
        <View style={[styles.chalkSmudge, { left: '10%', top: '16%', width: '46%', backgroundColor: smudge }]} />
        <View style={[styles.chalkSmudge, { left: '50%', top: '50%', width: '34%', backgroundColor: smudge }]} />
        {[30, 46, 62, 78].map((top) => (
          <View key={`bb${top}`} style={[styles.chalkLine, { top: `${top}%`, backgroundColor: chalk }]} />
        ))}
      </View>
    );
  }
  if (texture === 'composition') {
    return (
      <View style={[StyleSheet.absoluteFill, styles.textureClip]} pointerEvents="none">
        {sampleSpots(COMPOSITION_DOTS, 10, lite).map((dot, index) => (
          <View
            key={`cp${index}`}
            style={[
              styles.dotGrid,
              {
                left: `${dot.left}%`,
                top: `${dot.top}%`,
                backgroundColor: colors.packPaper.composition,
              },
            ]}
          />
        ))}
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
  if (texture === 'grid') {
    const lines = lite ? [20, 50, 80] : [14, 28, 42, 56, 70, 84];
    return (
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        {lines.map((top) => (
          <View
            key={`gr${top}`}
            style={[styles.memoLine, { top: `${top}%`, backgroundColor: ink }]}
          />
        ))}
        {lines.map((left) => (
          <View
            key={`gc${left}`}
            style={[styles.memoColumn, { left: `${left}%`, backgroundColor: ink }]}
          />
        ))}
      </View>
    );
  }
  if (texture === 'binsen') {
    return (
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        {(lite ? [15, 50, 85] : [9, 22, 35, 48, 61, 74, 87]).map((left) => (
          <View
            key={`bs${left}`}
            style={[styles.binsenRule, { left: `${left}%` }]}
          />
        ))}
      </View>
    );
  }
  if (texture === 'kraft') {
    const fibers = [
      { left: 9, top: 8, len: 4, rot: -32, op: 0.3 },
      { left: 34, top: 13, len: 3, rot: 24, op: 0.26 },
      { left: 63, top: 7, len: 4, rot: -14, op: 0.28 },
      { left: 82, top: 17, len: 5, rot: 38, op: 0.3 },
      { left: 18, top: 26, len: 3, rot: 12, op: 0.24 },
      { left: 48, top: 31, len: 4, rot: -26, op: 0.3 },
      { left: 73, top: 37, len: 3, rot: 18, op: 0.22 },
      { left: 6, top: 44, len: 4, rot: -8, op: 0.26 },
      { left: 30, top: 52, len: 5, rot: 30, op: 0.28 },
      { left: 58, top: 58, len: 3, rot: -34, op: 0.26 },
      { left: 86, top: 62, len: 4, rot: 10, op: 0.3 },
      { left: 15, top: 69, len: 3, rot: 26, op: 0.24 },
      { left: 41, top: 76, len: 4, rot: -18, op: 0.28 },
      { left: 68, top: 82, len: 3, rot: 34, op: 0.26 },
      { left: 27, top: 90, len: 4, rot: -24, op: 0.28 },
      { left: 90, top: 89, len: 3, rot: 12, op: 0.24 },
    ];
    return (
      <View style={[StyleSheet.absoluteFill, styles.textureClip]} pointerEvents="none">
        {sampleSpots(KRAFT_SPOTS, 10, lite).map((spot, index) => {
          const size = 2.4 * scale * spot.scale;
          return (
            <View
              key={`kd${index}`}
              style={[
                styles.kraftSpeck,
                {
                  left: `${spot.left}%`,
                  top: `${spot.top}%`,
                  width: size,
                  height: size * 0.5,
                  marginLeft: -size / 2,
                  marginTop: -size / 4,
                  opacity: spot.opacity,
                  transform: [{ rotate: `${spot.rotate}deg` }],
                },
              ]}
            />
          );
        })}
        {sampleSpots(fibers, 6, lite).map((fiber, index) => (
          <View
            key={`kr${index}`}
            style={[
              styles.kraftFiber,
              {
                left: `${fiber.left}%`,
                top: `${fiber.top}%`,
                width: fiber.len * scale,
                opacity: fiber.op,
                transform: [{ rotate: `${fiber.rot}deg` }],
              },
            ]}
          />
        ))}
      </View>
    );
  }
  if (texture === 'seigaiha') {
    const rowsY = lite
      ? [-2, 12, 26, 40, 54, 68, 82, 96]
      : [-2, 5, 12, 19, 26, 33, 40, 47, 54, 61, 68, 75, 82, 89, 96];
    const columns = lite ? 4 : 6;
    return (
      <View style={[StyleSheet.absoluteFill, styles.textureClip]} pointerEvents="none">
        {rowsY.map((top, rowIndex) => (
          <View key={`sw${top}`} style={StyleSheet.absoluteFill}>
            {Array.from({ length: columns + 1 }, (_, col) => {
              const offset = rowIndex % 2 === 0 ? 0 : 0.5;
              const left = ((col + offset) / columns) * 100;
              return (
                <View
                  key={`sc${col}`}
                  style={[
                    styles.waveScale,
                    { left: `${left}%`, top: `${top}%`, width: `${100 / columns}%` },
                  ]}
                >
                  {(lite ? [1] : [1, 0.64, 0.32]).map((k) => (
                    <View
                      key={k}
                      style={[
                        styles.waveArc,
                        {
                          width: `${k * 100}%`,
                          left: `${((1 - k) / 2) * 100}%`,
                        },
                      ]}
                    />
                  ))}
                </View>
              );
            })}
          </View>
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
  if (texture === 'tactics_board') {
    const { markRed, markBlue } = colors.packPaper.matchday;
    const line = colors.packPaper.matchday.pitchLine;
    const marks = [
      { glyph: '✕', color: markRed, left: '12%', top: '24%', size: 12 },
      { glyph: '✕', color: markRed, left: '70%', top: '63%', size: 12 },
      { glyph: '○', color: markBlue, left: '61%', top: '19%', size: 13 },
      { glyph: '○', color: markBlue, left: '13%', top: '65%', size: 13 },
    ];
    return (
      <View style={[StyleSheet.absoluteFill, styles.textureClip]} pointerEvents="none">
        <View style={[styles.pitchFrame, { borderColor: line }]}>
          <View style={[styles.pitchHalfway, { backgroundColor: line }]} />
          <View style={[styles.pitchCircle, { borderColor: line }]} />
          <View style={[styles.pitchSpot, { backgroundColor: line }]} />
          <View style={[styles.pitchBox, { top: 0, borderColor: line }]} />
          <View style={[styles.pitchBox, { bottom: 0, borderColor: line }]} />
          {marks.map((mark) => (
            <Text
              key={`${mark.glyph}${mark.left}`}
              style={[
                styles.pitchMark,
                {
                  left: mark.left,
                  top: mark.top,
                  color: mark.color,
                  fontSize: mark.size * scale,
                },
              ]}
            >
              {mark.glyph}
            </Text>
          ))}
          {[0, 1, 2, 3, 4].map((step) => {
            const t = step / 4;
            return (
              <View
                key={`pass${step}`}
                style={[
                  styles.passDot,
                  {
                    left: `${22 + 30 * t}%`,
                    top: `${68 - 12 * t + Math.sin(t * Math.PI) * 7}%`,
                    backgroundColor: markBlue,
                  },
                ]}
              />
            );
          })}
          <Text style={[styles.passHead, { left: '53%', top: '52%', color: markBlue }]}>›</Text>
        </View>
      </View>
    );
  }
  if (texture === 'scoreboard') {
    const { boardBar, boardDot } = colors.packPaper.matchday;
    return (
      <View style={[StyleSheet.absoluteFill, styles.textureClip]} pointerEvents="none">
        <View style={[styles.scoreBar, { backgroundColor: boardBar }]} />
        {Array.from({ length: lite ? 5 * 6 : 15 * 17 }, (_, index) => {
          const cols = lite ? 5 : 15;
          const rowsCount = lite ? 6 : 17;
          const col = index % cols;
          const row = Math.floor(index / cols);
          return (
            <View
              key={`sc${index}`}
              style={[
                styles.scoreDot,
                {
                  left: `${((col + 0.5) * 100) / cols}%`,
                  top: `${7 + ((row + 0.5) * 93) / rowsCount}%`,
                  backgroundColor: boardDot,
                },
              ]}
            />
          );
        })}
        <View style={[styles.scoreEdge, { borderColor: boardDot }]} />
      </View>
    );
  }
  if (texture === 'ticket_stub') {
    const { ticketBar, ticketDash } = colors.packPaper.matchday;
    return (
      <View style={[StyleSheet.absoluteFill, styles.textureClip]} pointerEvents="none">
        <View style={[styles.ticketBar, { backgroundColor: ticketBar }]} />
        <View style={[styles.ticketTear, { borderColor: ticketDash }]} />
      </View>
    );
  }
  if (texture === 'recipe_card') {
    return (
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        {(lite ? [24, 48, 72] : [18, 28, 38, 48, 58, 68, 78, 88]).map((top) => (
          <View key={`rc${top}`} style={[styles.recipeCardLine, { top: `${top}%` }]} />
        ))}
        <View style={styles.recipeCardMargin} />
      </View>
    );
  }
  if (texture === 'tea_towel') {
    return (
      <View style={[StyleSheet.absoluteFill, styles.textureClip]} pointerEvents="none">
        {[5, 7.4, 92.6, 95].map((left) => (
          <View key={`ts${left}`} style={[styles.teaStripe, { left: `${left}%` }]} />
        ))}
        {(lite ? [20, 50, 80] : [8, 16, 24, 32, 40, 48, 56, 64, 72, 80, 88]).map((top) => (
          <View key={`th${top}`} style={[styles.teaWeaveH, { top: `${top}%` }]} />
        ))}
        {(lite ? [20, 50, 80] : [8, 16, 24, 32, 40, 48, 56, 64, 72, 80, 88]).map((left) => (
          <View key={`tv${left}`} style={[styles.teaWeaveV, { left: `${left}%` }]} />
        ))}
      </View>
    );
  }
  if (texture === 'enamel_rim') {
    return (
      <View style={[StyleSheet.absoluteFill, styles.textureClip]} pointerEvents="none">
        <View style={styles.enamelRimOuter} />
        <View style={styles.enamelRimInner} />
        {[
          { left: 20, top: 34 },
          { left: 63, top: 22 },
          { left: 78, top: 64 },
          { left: 33, top: 76 },
          { left: 52, top: 52 },
        ].map((speck) => (
          <View
            key={`es${speck.left}`}
            style={[styles.enamelSpeck, { left: `${speck.left}%`, top: `${speck.top}%` }]}
          />
        ))}
      </View>
    );
  }
  if (texture === 'lemon_print') {
    return (
      <View style={[StyleSheet.absoluteFill, styles.textureClip]} pointerEvents="none">
        {sampleSpots(LEMON_LEAVES, 4, lite).map((leaf, index) => (
          <View
            key={`leaf${index}`}
            style={[
              styles.lemonLeaf,
              {
                left: `${leaf.left}%`,
                top: `${leaf.top}%`,
                width: 7.6 * scale,
                height: 3.4 * scale,
                borderRadius: 4 * scale,
                transform: [{ rotate: `${leaf.rotate}deg` }],
              },
            ]}
          />
        ))}
        {sampleSpots(LEMON_SLICES, 4, lite).map((lemon, index) => {
          const size = lemon.size * scale;
          return (
            <View
              key={`lemon${index}`}
              style={[
                styles.lemonSlice,
                {
                  left: `${lemon.left}%`,
                  top: `${lemon.top}%`,
                  width: size,
                  height: size,
                  marginLeft: -size / 2,
                  marginTop: -size / 2,
                  borderRadius: size / 2,
                  transform: [{ rotate: `${lemon.rotate}deg` }],
                },
              ]}
            >
              <View
                style={[
                  styles.lemonRing,
                  {
                    left: size * 0.14,
                    top: size * 0.14,
                    width: size * 0.72,
                    height: size * 0.72,
                    borderRadius: size * 0.36,
                  },
                ]}
              />
              {[0, 45, 90, 135].map((angle) => (
                <View
                  key={angle}
                  style={[
                    styles.lemonSegment,
                    {
                      left: size / 2 - 0.5,
                      top: size * 0.12,
                      height: size * 0.76,
                      transform: [{ rotate: `${angle}deg` }],
                    },
                  ]}
                />
              ))}
            </View>
          );
        })}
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
      {(lite ? [20, 50, 80] : [18, 36, 54, 72, 90]).map((left) => (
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
  liteTexture = false,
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
        lite={liteTexture}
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
            ink={palette.ink}
            paperBg={palette.bg}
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
  ink,
  paperBg,
}: {
  item: ItemWithAuthor;
  entries: ListEntry[];
  large: boolean;
  maxEntries?: number;
  onToggleEntry?: (entry: ListEntry) => void;
  compact: boolean;
  /** Paper ink so dark papers (Scoreboard) keep readable list text. */
  ink: string;
  paperBg: string;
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
            { color: ink, fontSize: compactFont(26, compact), lineHeight: compactFont(30, compact) },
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
                  { borderColor: ink },
                  checked && { backgroundColor: ink, borderColor: ink },
                  compact && { width: 15, height: 15, borderRadius: 8 },
                ]}
              >
                {checked ? (
                  <Text
                    style={[
                      styles.checkmark,
                      { color: paperBg },
                      compact && { fontSize: 9 },
                    ]}
                  >
                    ✓
                  </Text>
                ) : null}
              </View>
              <Text
                style={[
                  styles.listText,
                  {
                    color: ink,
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
        <Text style={[styles.listMore, { color: ink, fontSize: compactFont(12, compact) }]}>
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
  // --- Festival papers (candy stripe, snowfall, fireworks, …) -------------
  stripeField: {
    position: 'absolute',
    left: '-40%',
    right: '-40%',
    top: '-40%',
    bottom: '-40%',
    transform: [{ rotate: '-22deg' }],
  },
  candyStripe: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: '1.7%',
  },
  flake: { position: 'absolute' },
  flakeSpoke: {
    position: 'absolute',
    left: '50%',
    top: 0,
    bottom: 0,
    width: 1,
    marginLeft: -0.5,
    borderRadius: 1,
  },
  fairBand: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    height: '9%',
  },
  fairBandThin: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: '15.5%',
    height: '2.5%',
    opacity: 0.55,
  },
  fairDiamond: {
    position: 'absolute',
    top: '5.2%',
    width: '5.6%',
    aspectRatio: 1,
    borderRadius: 1,
    transform: [{ rotate: '45deg' }],
  },
  fairDot: {
    position: 'absolute',
    top: '16.1%',
    width: '2.4%',
    aspectRatio: 1,
    borderRadius: 99,
    opacity: 0.85,
  },
  burst: { position: 'absolute', aspectRatio: 1 },
  burstSpoke: {
    position: 'absolute',
    left: '50%',
    top: 0,
    bottom: 0,
    width: 1,
    marginLeft: -0.5,
    borderRadius: 1,
    opacity: 0.85,
  },
  burstCore: {
    position: 'absolute',
    left: '44%',
    top: '44%',
    width: '12%',
    aspectRatio: 1,
    borderRadius: 99,
    backgroundColor: colors.packPaper.fireworks,
  },
  confettiBit: {
    position: 'absolute',
    borderRadius: 1.4,
  },
  streamer: {
    position: 'absolute',
    top: '-2%',
    width: 2.4,
    borderRadius: 1.2,
    opacity: 0.8,
  },
  coin: {
    position: 'absolute',
    right: '9%',
    bottom: '9%',
    width: '30%',
    aspectRatio: 1,
    borderRadius: 999,
    borderWidth: 1.2,
  },
  coinHole: {
    position: 'absolute',
    left: '34%',
    top: '34%',
    width: '32%',
    aspectRatio: 1,
    borderRadius: 1.5,
  },
  coinShine: {
    position: 'absolute',
    left: '16%',
    top: '12%',
    width: '28%',
    height: '14%',
    borderRadius: 99,
    backgroundColor: 'rgba(255, 255, 255, 0.5)',
  },
  plumBranch: {
    position: 'absolute',
    height: 1.6,
    borderRadius: 1,
    opacity: 0.8,
  },
  blossom: { position: 'absolute', aspectRatio: 1 },
  petal: {
    position: 'absolute',
    width: '46%',
    aspectRatio: 1,
    borderRadius: 999,
    marginLeft: '-23%',
    marginTop: '-23%',
    opacity: 0.95,
  },
  blossomCenter: {
    position: 'absolute',
    left: '38%',
    top: '38%',
    width: '24%',
    aspectRatio: 1,
    borderRadius: 999,
  },
  latticeCoin: {
    position: 'absolute',
    width: '21%',
    aspectRatio: 1,
    borderRadius: 999,
    borderWidth: 1,
  },
  latticeHole: {
    position: 'absolute',
    left: '33%',
    top: '33%',
    width: '34%',
    aspectRatio: 1,
    borderRadius: 1,
    borderWidth: 1,
  },
  // --- Star chart, birthday and school papers ------------------------------
  chartStar: {
    position: 'absolute',
    right: '6%',
    bottom: '3%',
    opacity: 0.9,
  },
  starDot: { position: 'absolute' },
  tickBox: {
    position: 'absolute',
    left: '12%',
    width: '6.4%',
    aspectRatio: 1,
    borderWidth: 1.2,
    borderRadius: 1.5,
    opacity: 0.8,
  },
  tickLine: {
    position: 'absolute',
    left: '24%',
    right: '12%',
    height: StyleSheet.hairlineWidth,
    opacity: 0.35,
  },
  certFrame: {
    position: 'absolute',
    left: '7%',
    right: '7%',
    top: '6%',
    bottom: '6%',
    borderWidth: 1.6,
    borderRadius: 2,
    opacity: 0.85,
  },
  certInner: {
    position: 'absolute',
    left: '10.5%',
    right: '10.5%',
    top: '9.5%',
    bottom: '9.5%',
    borderWidth: 0.8,
    opacity: 0.55,
  },
  certSeal: {
    position: 'absolute',
    right: '11%',
    bottom: '11%',
    width: '14%',
    aspectRatio: 1,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  certRibbon: { color: '#7A5A12' },
  dashedFrame: {
    position: 'absolute',
    left: '7%',
    right: '7%',
    top: '7%',
    bottom: '7%',
    borderWidth: 1.2,
    borderStyle: 'dashed',
    borderRadius: 2,
    opacity: 0.55,
  },
  sprinkleBit: { position: 'absolute', borderRadius: 1.5, opacity: 0.9 },
  wrapDot: {
    position: 'absolute',
    aspectRatio: 1,
    borderRadius: 999,
    opacity: 0.8,
  },
  candleLine: {
    position: 'absolute',
    left: '4%',
    right: '4%',
    bottom: '7%',
    height: 1,
    opacity: 0.25,
  },
  candle: {
    position: 'absolute',
    bottom: '8%',
    width: '3.2%',
    borderRadius: 1,
  },
  candleFlame: {
    position: 'absolute',
    width: '2.4%',
    aspectRatio: 1,
    borderRadius: 999,
    opacity: 0.9,
  },
  handLine: {
    position: 'absolute',
    left: '8%',
    right: '6%',
    height: 1,
    opacity: 0.3,
  },
  handMid: {
    position: 'absolute',
    left: '8%',
    right: '6%',
    borderTopWidth: 0.8,
    borderStyle: 'dashed',
    opacity: 0.22,
  },
  slipRule: {
    position: 'absolute',
    left: '10%',
    right: '10%',
    borderTopWidth: 0.9,
    borderStyle: 'dashed',
    opacity: 0.4,
  },
  slipSign: {
    position: 'absolute',
    left: '10%',
    bottom: '14%',
    width: '40%',
    height: 1,
    opacity: 0.5,
  },
  boardEdge: {
    position: 'absolute',
    left: '5%',
    right: '5%',
    top: '5%',
    bottom: '5%',
    borderWidth: 1,
    borderRadius: 2,
  },
  pitchFrame: {
    position: 'absolute',
    left: '7%',
    right: '7%',
    top: '8%',
    bottom: '8%',
    borderWidth: 1.4,
    borderRadius: 2,
  },
  pitchHalfway: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: '50%',
    height: 1.4,
    opacity: 0.7,
  },
  pitchCircle: {
    position: 'absolute',
    left: '36%',
    top: '36%',
    width: '28%',
    aspectRatio: 1,
    borderWidth: 1.4,
    borderRadius: 999,
    opacity: 0.85,
  },
  pitchSpot: {
    position: 'absolute',
    left: '49%',
    top: '49%',
    width: 2,
    height: 2,
    borderRadius: 1,
    opacity: 0.7,
  },
  pitchBox: {
    position: 'absolute',
    left: '31%',
    width: '38%',
    height: '13%',
    borderWidth: 1.4,
    opacity: 0.85,
  },
  pitchMark: {
    position: 'absolute',
    fontWeight: '800',
    opacity: 0.85,
    lineHeight: 15,
  },
  passDot: {
    position: 'absolute',
    width: 2.6,
    height: 2.6,
    borderRadius: 1.3,
    opacity: 0.85,
  },
  passHead: {
    position: 'absolute',
    fontSize: 12,
    fontWeight: '800',
    opacity: 0.85,
  },
  scoreBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    height: '5.5%',
    opacity: 0.95,
  },
  scoreDot: {
    position: 'absolute',
    width: 2.2,
    height: 2.2,
    borderRadius: 1.1,
    marginLeft: -1.1,
    marginTop: -1.1,
  },
  scoreEdge: {
    position: 'absolute',
    left: '3%',
    right: '3%',
    top: '9%',
    bottom: '3%',
    borderWidth: 1,
    borderRadius: 2,
    opacity: 0.55,
  },
  ticketBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    height: '12%',
    opacity: 0.95,
  },
  ticketTear: {
    position: 'absolute',
    top: '15%',
    bottom: '8%',
    right: '15%',
    borderLeftWidth: 1.4,
    borderStyle: 'dashed',
    opacity: 1,
  },
  chalkSmudge: { position: 'absolute', height: '7%', borderRadius: 999 },
  chalkLine: {
    position: 'absolute',
    left: '10%',
    right: '12%',
    height: 1.2,
    borderRadius: 1,
    opacity: 0.8,
  },
  dotGrid: {
    position: 'absolute',
    width: 2.2,
    height: 2.2,
    borderRadius: 99,
    marginLeft: -1.1,
    marginTop: -1.1,
  },
  textureLine: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: StyleSheet.hairlineWidth,
    opacity: 0.18,
  },
  memoLine: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 1,
    opacity: 0.16,
  },
  memoColumn: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: 1,
    opacity: 0.14,
  },
  binsenRule: {
    position: 'absolute',
    top: '4%',
    bottom: '4%',
    width: 1.2,
    backgroundColor: '#C68F94',
    opacity: 0.55,
  },
  kraftFiber: {
    position: 'absolute',
    height: 1.2,
    borderRadius: 1,
    backgroundColor: '#8B6535',
  },
  kraftSpeck: {
    position: 'absolute',
    width: 1.8,
    height: 1.8,
    borderRadius: 1,
    backgroundColor: '#7A5326',
    opacity: 0.5,
  },
  waveScale: {
    position: 'absolute',
    aspectRatio: 2,
  },
  waveArc: {
    position: 'absolute',
    bottom: 0,
    aspectRatio: 2,
    borderTopLeftRadius: 999,
    borderTopRightRadius: 999,
    borderTopWidth: 1,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderColor: '#8FB4CE',
    opacity: 0.6,
  },
  recipeCardLine: {
    position: 'absolute',
    left: '4%',
    right: '4%',
    height: 1,
    backgroundColor: '#C9BFAE',
    opacity: 0.9,
  },
  recipeCardMargin: {
    position: 'absolute',
    left: '13%',
    top: '5%',
    bottom: '5%',
    width: 1.2,
    backgroundColor: '#C9453A',
    opacity: 0.5,
  },
  teaStripe: {
    position: 'absolute',
    top: '4%',
    bottom: '4%',
    width: 1.4,
    backgroundColor: '#B53024',
    opacity: 0.82,
  },
  teaWeaveH: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: StyleSheet.hairlineWidth,
    backgroundColor: 'rgba(150,130,100,.16)',
  },
  teaWeaveV: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: StyleSheet.hairlineWidth,
    backgroundColor: 'rgba(150,130,100,.12)',
  },
  enamelRimOuter: {
    position: 'absolute',
    left: 3,
    right: 3,
    top: 3,
    bottom: 3,
    borderWidth: 1.8,
    borderColor: '#2F6FD0',
    borderRadius: 5,
  },
  enamelRimInner: {
    position: 'absolute',
    left: 6,
    right: 6,
    top: 6,
    bottom: 6,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(47,111,208,.4)',
    borderRadius: 4,
  },
  enamelSpeck: {
    position: 'absolute',
    width: 1.4,
    height: 1.4,
    borderRadius: 1,
    backgroundColor: '#7C8A96',
    opacity: 0.35,
  },
  lemonSlice: {
    position: 'absolute',
    backgroundColor: '#F6D65A',
    borderWidth: 1,
    borderColor: '#D9B52F',
    overflow: 'hidden',
  },
  lemonRing: {
    position: 'absolute',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,.62)',
  },
  lemonSegment: {
    position: 'absolute',
    width: 1,
    backgroundColor: 'rgba(255,255,255,.55)',
  },
  lemonLeaf: {
    position: 'absolute',
    backgroundColor: '#A9C96B',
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
  checkmark: { fontSize: 12, fontWeight: '800', marginTop: -1 },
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
