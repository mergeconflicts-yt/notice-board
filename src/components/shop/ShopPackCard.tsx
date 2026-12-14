import { memo, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { colors, fonts } from '../../theme';
import { ShopArt } from './ShopArt';
import { PackCardPreview } from './PackCardPreview';
import type { PackPricing } from './pricing';
import type { ShopPack } from '../../types';
import { endDateBadge } from '../../lib/shop';

export type ShopCardState = 'locked' | 'sale' | 'owned' | 'in-use';

type Props = {
  pack: ShopPack;
  state: ShopCardState;
  pricing: PackPricing;
  disabled: boolean;
  buying: boolean;
  width: number;
  onOpen: (pack: ShopPack) => void;
  onAction: (pack: ShopPack) => void;
};

function Shimmer({ text }: { text: string }) {
  const [opacity] = useState(() => new Animated.Value(0.45));
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, { toValue: 1, duration: 650, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 0.45, duration: 650, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [opacity]);
  return <Animated.Text style={[styles.priceText, { opacity }]}>{text}</Animated.Text>;
}

function badgeFor(pack: ShopPack, pricing: PackPricing, state: ShopCardState): string | null {
  if (pack.badgeText) return pack.badgeText;
  if (state === 'sale') {
    if (pack.saleLabel) return pack.saleLabel;
    if (pricing.salePercent !== null) return `${pricing.salePercent}% off`;
  }
  return endDateBadge(pack.availableUntil);
}

export const ShopPackCard = memo(function ShopPackCard({
  pack,
  state,
  pricing,
  disabled,
  buying,
  width,
  onOpen,
  onAction,
}: Props) {
  const hasPaperPreview = (pack.papers?.length ?? 0) > 0;
  const badge = badgeFor(pack, pricing, state);
  const priceText =
    state === 'in-use' ? 'In use' : state === 'owned' ? 'Owned' : pricing.label;
  const label = `${pack.name}, ${pack.itemCount} ${pack.itemCount === 1 ? 'item' : 'items'}, ${priceText}`;
  const actionDisabled = disabled || buying;
  // The preview is the card: a square door with no inner border, roughly 70%
  // of the card once the name/list/price block is added.
  const artHeight = Math.max(120, Math.round(width * 1.1));
  const artSize = Math.max(58, Math.min(88, Math.round(width / 1.78)));
  const highlights = [
    ...pack.cardArt.map((art) => art.label),
    ...(pack.papers ?? []).map((paper) => paper.name),
  ]
    .filter((value, index, list): value is string => Boolean(value) && list.indexOf(value) === index)
    .slice(0, 4);
  const highlightsText = highlights.length > 0 ? highlights.join(' · ') : `${pack.itemCount} items`;

  return (
    <Pressable
      onPress={() => onOpen(pack)}
      style={({ pressed }) => [styles.card, { width }, pressed && styles.cardPressed]}
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      <View
        style={[
          styles.art,
          { height: artHeight, backgroundColor: pack.cardBg ?? colors.paperEdge },
        ]}
      >
        {hasPaperPreview ? (
          <PackCardPreview pack={pack} width={width} height={artHeight} />
        ) : (
          <>
            <LinearGradient
              colors={['rgba(255,255,255,0.5)', 'rgba(255,255,255,0.04)', 'rgba(20,60,52,0.10)']}
              start={{ x: 0.1, y: 0 }}
              end={{ x: 0.9, y: 1 }}
              style={StyleSheet.absoluteFill}
            />
            <View style={styles.shelf} />
            <View style={styles.artRow}>
              <ShopArt art={pack.cardArt} size={artSize} />
            </View>
          </>
        )}
        {badge ? (
          <View style={styles.badge}>
            <Text style={styles.badgeText} numberOfLines={1}>
              {badge}
            </Text>
          </View>
        ) : null}
      </View>

      <View style={styles.body}>
        <Text style={styles.name} numberOfLines={1}>
          {pack.name}
        </Text>
        <Text style={styles.highlights} numberOfLines={1}>
          {highlightsText}
        </Text>

        <Pressable
          onPress={() => onAction(pack)}
          disabled={actionDisabled}
          hitSlop={8}
          style={({ pressed }) => [
            styles.priceBtn,
            state === 'in-use'
              ? styles.priceInUse
              : state === 'owned'
                ? styles.priceOwned
                : styles.priceBuy,
            actionDisabled && styles.actionDisabled,
            pressed && !actionDisabled && styles.actionPressed,
          ]}
          accessibilityRole="button"
          accessibilityLabel={
            state === 'in-use'
              ? `In use, open ${pack.name}`
              : state === 'owned'
                ? `Use ${pack.name}`
                : `Buy ${pack.name} for ${pricing.label}`
          }
          accessibilityState={{ disabled: actionDisabled }}
        >
          {buying ? (
            <ActivityIndicator size="small" color={colors.onPine} />
          ) : state === 'in-use' || state === 'owned' ? (
            <Text
              style={[
                styles.priceText,
                state === 'owned' && styles.priceTextOwned,
                state === 'in-use' && styles.priceTextInUse,
              ]}
            >
              {state === 'in-use' ? 'In use' : 'Use'}
            </Text>
          ) : pricing.loading ? (
            <Shimmer text={pricing.label} />
          ) : pricing.sale && pricing.normalLabel ? (
            <View style={styles.priceRow}>
              <Text style={styles.priceText}>{pricing.label}</Text>
              <Text style={styles.strike}>{pricing.normalLabel}</Text>
            </View>
          ) : (
            <Text style={styles.priceText}>{pricing.label}</Text>
          )}
        </Pressable>
      </View>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: 22,
    shadowColor: colors.shadow,
    shadowOpacity: 0.16,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 7 },
    elevation: 4,
  },
  cardPressed: { opacity: 0.94, transform: [{ scale: 0.98 }] },
  art: {
    width: '100%',
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  artRow: { marginTop: -4 },
  shelf: {
    position: 'absolute',
    bottom: 18,
    width: '58%',
    height: 12,
    borderRadius: 999,
    backgroundColor: colors.shop.shelf,
  },
  badge: {
    position: 'absolute',
    top: 8,
    left: 8,
    maxWidth: '92%',
    backgroundColor: colors.brandYellow,
    borderRadius: 8,
    paddingHorizontal: 9,
    paddingVertical: 4,
    transform: [{ rotate: '-3deg' }],
    shadowColor: colors.shadow,
    shadowOpacity: 0.18,
    shadowRadius: 5,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  badgeText: {
    fontFamily: fonts.ui.extraBold,
    fontSize: 11,
    color: colors.ink,
  },
  body: { paddingHorizontal: 11, paddingTop: 8, paddingBottom: 10 },
  name: {
    fontFamily: fonts.ui.extraBold,
    fontSize: 15,
    lineHeight: 18,
    color: colors.ink,
  },
  highlights: {
    marginTop: 2,
    fontFamily: fonts.ui.regular,
    fontSize: 11.5,
    lineHeight: 14,
    color: colors.inkSoft,
  },
  priceBtn: {
    marginTop: 6,
    alignSelf: 'flex-end',
    minHeight: 30,
    borderRadius: 999,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  priceBuy: { backgroundColor: colors.pineDeep },
  priceOwned: { backgroundColor: colors.brandYellow },
  priceInUse: { backgroundColor: colors.leaf },
  actionDisabled: { opacity: 0.45 },
  actionPressed: { opacity: 0.75 },
  priceText: {
    fontFamily: fonts.ui.extraBold,
    fontSize: 13,
    color: colors.onPine,
  },
  priceTextOwned: { color: colors.ink },
  priceTextInUse: { color: colors.pine },
  priceRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  strike: {
    fontFamily: fonts.ui.semibold,
    fontSize: 10.5,
    color: colors.onPineSoft,
    textDecorationLine: 'line-through',
  },
});
