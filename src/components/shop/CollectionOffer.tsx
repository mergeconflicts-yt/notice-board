import { useEffect, useState } from 'react';
import { ActivityIndicator, Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, fonts } from '../../theme';
import { ShopArt } from './ShopArt';
import type { PackPricing } from './pricing';
import type { ShopCardArt, ShopPack } from '../../types';

type Props = {
  bundle: ShopPack;
  pricing: PackPricing;
  artTiles: ShopCardArt[];
  extraCount: number;
  savingPercent: number | null;
  ownedEvery: boolean;
  disabled: boolean;
  buying: boolean;
  onBuy: () => void;
};

function Shimmer({ text }: { text: string }) {
  const [opacity] = useState(() => new Animated.Value(0.5));
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, { toValue: 1, duration: 650, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 0.5, duration: 650, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [opacity]);
  return <Animated.Text style={[styles.buyText, { opacity }]}>{text}</Animated.Text>;
}

export function CollectionOffer({
  bundle,
  pricing,
  artTiles,
  extraCount,
  savingPercent,
  ownedEvery,
  disabled,
  buying,
  onBuy,
}: Props) {
  const blocked = disabled || ownedEvery || buying;

  return (
    <View style={styles.card}>
      <View style={styles.inner}>
        <View style={styles.tag}>
          <Text style={styles.tagText}>BEST VALUE</Text>
        </View>
        <View style={[styles.spark, styles.sparkOne]} />
        <View style={[styles.spark, styles.sparkTwo]} />

        <Text style={styles.title}>{bundle.name}</Text>
        {bundle.blurb ? <Text style={styles.blurb}>{bundle.blurb}</Text> : null}

        <View style={styles.tiles}>
          {artTiles.map((art) => (
            <View key={art.artId} style={styles.tile}>
              <ShopArt art={[art]} size={46} />
            </View>
          ))}
          {extraCount > 0 ? (
            <View style={[styles.tile, styles.moreTile]}>
              <Text style={styles.moreText}>+{extraCount}</Text>
            </View>
          ) : null}
        </View>

        <Pressable
          onPress={onBuy}
          disabled={blocked}
          style={({ pressed }) => [
            styles.buy,
            blocked && styles.buyDisabled,
            pressed && !blocked && styles.buyPressed,
          ]}
          accessibilityRole="button"
          accessibilityLabel={
            ownedEvery ? 'You own every pack' : `Get everything for ${pricing.label}`
          }
          accessibilityState={{ disabled: blocked }}
        >
          {buying ? (
            <ActivityIndicator size="small" color={colors.ink} />
          ) : ownedEvery ? (
            <Text style={styles.buyText}>You own every pack</Text>
          ) : pricing.loading ? (
            <Shimmer text={`Get everything · ${pricing.label}`} />
          ) : (
            <Text style={styles.buyText}>Get everything · {pricing.label}</Text>
          )}
        </Pressable>

        {!ownedEvery && savingPercent !== null && savingPercent >= 5 ? (
          <Text style={styles.saving}>Save {savingPercent}% compared to single packs</Text>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.pineDeep,
    borderRadius: 26,
    padding: 6,
    shadowColor: colors.shadow,
    shadowOpacity: 0.28,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    elevation: 6,
  },
  inner: {
    borderRadius: 21,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: colors.onPineFaint,
    padding: 16,
    gap: 6,
  },
  tag: {
    alignSelf: 'flex-start',
    backgroundColor: colors.brandYellow,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 4,
    marginBottom: 2,
    transform: [{ rotate: '-2deg' }],
  },
  tagText: {
    fontFamily: fonts.ui.extraBold,
    fontSize: 11,
    letterSpacing: 1.4,
    color: colors.ink,
  },
  spark: {
    position: 'absolute',
    width: 12,
    height: 12,
    borderRadius: 3,
    backgroundColor: colors.brandYellow,
    opacity: 0.7,
  },
  sparkOne: { top: 18, right: 18, transform: [{ rotate: '22deg' }] },
  sparkTwo: { top: 54, right: 34, width: 8, height: 8, transform: [{ rotate: '-18deg' }] },
  title: {
    fontFamily: fonts.hand.bold,
    fontSize: 34,
    lineHeight: 36,
    color: colors.onPine,
  },
  blurb: {
    fontFamily: fonts.ui.regular,
    fontSize: 14,
    lineHeight: 19,
    color: colors.onPineSoft,
  },
  tiles: { flexDirection: 'row', gap: 7, marginTop: 10, flexWrap: 'wrap' },
  tile: {
    width: 54,
    height: 54,
    borderRadius: 14,
    backgroundColor: colors.shop.tile,
    alignItems: 'center',
    justifyContent: 'center',
    transform: [{ rotate: '-1.5deg' }],
  },
  moreTile: { backgroundColor: colors.brandYellow, transform: [{ rotate: '2deg' }] },
  moreText: {
    fontFamily: fonts.ui.extraBold,
    fontSize: 16,
    color: colors.ink,
  },
  buy: {
    marginTop: 12,
    height: 54,
    borderRadius: 999,
    backgroundColor: colors.brandYellow,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
    shadowColor: colors.black,
    shadowOpacity: 0.18,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
  buyDisabled: { opacity: 0.55 },
  buyPressed: { opacity: 0.85 },
  buyText: {
    fontFamily: fonts.ui.extraBold,
    fontSize: 17,
    color: colors.ink,
    textAlign: 'center',
  },
  saving: {
    marginTop: 2,
    fontFamily: fonts.ui.regular,
    fontSize: 13,
    color: colors.onPineSoft,
    textAlign: 'center',
  },
});
