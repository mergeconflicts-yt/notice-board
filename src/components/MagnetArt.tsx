import { StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { useSharedValue, type SharedValue } from 'react-native-reanimated';
import { colors, fonts } from '../theme';
import { Magnet } from './Magnet';
import { artSources, type ArtSources } from '../lib/packAssets';
import type { PackArt } from '../types';

type Props = {
  art: PackArt | null;
  /** Rendered size in px (the magnet's reference box). */
  size: number;
  /** Degrees, applied to magnets only. */
  rotation?: number;
  /** Parent-driven lift; ignored by flat stickers. */
  lift?: SharedValue<number>;
  /** Overrides the art label for accessibility. */
  label?: string;
  /** Render at rest without Reanimated. Use in thumbnails/trays where the
   *  item can never be picked up: skips the two animated views + shared value
   *  that `Magnet` mounts per item. */
  static?: boolean;
};

/**
 * Renders one pack-art item. Magnets use the baked body + shadow via `Magnet`
 * (docs/plan-magnets.md §4) and lift on pick-up; stickers are flat die-cut
 * vinyl that sit on the door with a small silhouette shadow and never lift.
 * Unknown art with no baked sources falls back to a labelled placeholder.
 */
export function MagnetArt({ art, size, rotation = 0, lift, label, static: isStatic }: Props) {
  const a11y = label ?? art?.label ?? 'Magnet';
  const sources = art ? artSources(art) : null;

  if (isStatic) {
    if (sources) {
      return art?.kind === 'sticker' ? (
        <StickerArt body={sources.body} size={size} a11y={a11y} />
      ) : (
        <StaticMagnetArt
          sources={sources}
          size={size}
          rotation={rotation}
          a11y={a11y}
        />
      );
    }
    return <MissingArt art={art} size={size} rotation={rotation} a11y={a11y} />;
  }

  // Flat sticker: body only, with a small dark silhouette shadow. No lift.
  if (art?.kind === 'sticker' && sources) {
    return <StickerArt body={sources.body} size={size} a11y={a11y} />;
  }

  if (sources?.shadow) {
    return (
      <LiveMagnet
        sources={sources}
        size={size}
        rotation={rotation}
        lift={lift}
        a11y={a11y}
      />
    );
  }

  return <MissingArt art={art} size={size} rotation={rotation} a11y={a11y} />;
}

/** Static thumbnail: same resting pose as `Magnet` at lift 0, drawn with two
 *  plain images. No shared value, no animated style, no worklet wiring. */
function StaticMagnetArt({
  sources,
  size,
  rotation,
  a11y,
}: {
  sources: ArtSources;
  size: number;
  rotation: number;
  a11y: string;
}) {
  const r = Math.max(-15, Math.min(15, rotation));
  const k = size / 56;
  return (
    <View
      style={{ width: size, height: size }}
      pointerEvents="none"
      accessible
      accessibilityRole="image"
      accessibilityLabel={a11y}
    >
      <View
        style={[
          StyleSheet.absoluteFill,
          { opacity: 0.5, transform: [{ translateX: 1.5 * k }, { translateY: 3 * k }] },
        ]}
        pointerEvents="none"
      >
        <Image
          source={sources.shadow}
          style={StyleSheet.absoluteFill}
          contentFit="contain"
          cachePolicy="memory-disk"
          accessible={false}
        />
      </View>
      <View
        style={[StyleSheet.absoluteFill, { transform: [{ rotate: `${r}deg` }] }]}
        pointerEvents="none"
      >
        <Image
          source={sources.body}
          style={StyleSheet.absoluteFill}
          contentFit="contain"
          cachePolicy="memory-disk"
          accessible={false}
        />
      </View>
    </View>
  );
}

function StickerArt({
  body,
  size,
  a11y,
}: {
  body: ArtSources['body'];
  size: number;
  a11y: string;
}) {
  return (
    <View
      style={{ width: size, height: size }}
      pointerEvents="none"
      accessible
      accessibilityRole="image"
      accessibilityLabel={a11y}
    >
      <Image
        source={body}
        style={[StyleSheet.absoluteFill, styles.stickerShadow]}
        contentFit="contain"
        cachePolicy="memory-disk"
        tintColor="rgba(0,0,0,0.3)"
        accessible={false}
      />
      <Image
        source={body}
        style={StyleSheet.absoluteFill}
        contentFit="contain"
        cachePolicy="memory-disk"
        accessible={false}
      />
    </View>
  );
}

/** Non-static magnet. Kept in its own component so static thumbnails don't
 *  allocate a Reanimated shared value per cell. */
function LiveMagnet({
  sources,
  size,
  rotation,
  lift,
  a11y,
}: {
  sources: ArtSources;
  size: number;
  rotation: number;
  lift?: SharedValue<number>;
  a11y: string;
}) {
  const resting = useSharedValue(0);
  const liftValue = lift ?? resting;
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={a11y}>
      <Magnet
        body={sources.body}
        shadow={sources.shadow!}
        size={size}
        rotation={rotation}
        lift={liftValue}
        accessibilityLabel={a11y}
      />
    </View>
  );
}

function MissingArt({
  art,
  size,
  rotation,
  a11y,
}: {
  art: PackArt | null;
  size: number;
  rotation: number;
  a11y: string;
}) {
  return (
    <View
      style={[styles.missing, { width: size, height: size, transform: [{ rotate: `${rotation}deg` }] }]}
      pointerEvents="none"
      accessible
      accessibilityRole="image"
      accessibilityLabel={a11y}
    >
      <View style={[styles.missingDisc, { width: size * 0.86, height: size * 0.86, borderRadius: size }]}>
        <Text numberOfLines={2} style={[styles.missingText, { fontSize: Math.max(6, size * 0.14) }]}>
          {art?.label ?? '?'}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  stickerShadow: { transform: [{ translateX: 1 }, { translateY: 1.5 }] },
  missing: { alignItems: 'center', justifyContent: 'center' },
  missingDisc: {
    backgroundColor: colors.hairline,
    borderWidth: 1,
    borderColor: colors.inkSoft,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 2,
  },
  missingText: {
    fontFamily: fonts.ui.semibold,
    color: colors.inkSoft,
    textAlign: 'center',
  },
});
