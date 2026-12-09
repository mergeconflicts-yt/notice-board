import { useEffect, useState } from 'react';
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
  onOpen: () => void;
  onAction: () => void;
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
  return <Animated.Text style={[styles.actionText, { opacity }]}>{text}</Animated.Text>;
}

function badgeFor(pack: ShopPack, pricing: PackPricing, state: ShopCardState): string | null {
  if (pack.badgeText) return pack.badgeText;
  if (state === 'sale') {
    if (pack.saleLabel) return pack.saleLabel;
    if (pricing.salePercent !== null) return `${pricing.salePercent}% off`;
  }
  return endDateBadge(pack.availableUntil);
}

export function ShopPackCard({
  pack,
  state,
  pricing,
  disabled,
  buying,
  width,
  onOpen,
  onAction,
}: Props) {
  const badge = badgeFor(pack, pricing, state);
  const priceText =
    state === 'in-use' ? 'In use' : state === 'owned' ? 'Owned' : pricing.label;
  const label = `${pack.name}, ${pack.itemCount} ${pack.itemCount === 1 ? 'item' : 'items'}, ${priceText}`;
  const actionDisabled = disabled || buying;
  // Two tilted tiles overlap by 22%, so keep them inside the art well on
  // narrow phones instead of clipping the outer magnets.
  const artSize = Math.max(58, Math.min(88, Math.round((width - 18) / 1.78)));
  const artHeight = Math.max(102, Math.round(artSize * 1.5));

  return (
    <Pressable
      onPress={onOpen}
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
        {badge ? (
          <View style={styles.badge}>
            <Text style={styles.badgeText} numberOfLines={1}>
              {badge}
            </Text>
          </View>
        ) : null}
      </View>

      <Text style={styles.name} numberOfLines={2}>
        {pack.name}
      </Text>
      <Text style={styles.meta} numberOfLines={1}>
        {pack.itemCount} {pack.itemCount === 1 ? 'item' : 'items'}
        {pack.cardTag ? ` · ${pack.cardTag}` : ''}
      </Text>

      <Pressable
        onPress={onAction}
        disabled={actionDisabled}
        style={({ pressed }) => [
          styles.action,
          state === 'in-use'
            ? styles.actionInUse
            : state === 'owned'
              ? styles.actionUse
              : styles.actionOutline,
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
          <ActivityIndicator size="small" color={colors.ink} />
        ) : state === 'in-use' || state === 'owned' ? (
          <Text style={[styles.actionText, state === 'in-use' && styles.actionTextInUse]}>
            {state === 'in-use' ? 'In use' : 'Use'}
          </Text>
        ) : pricing.loading ? (
          <Shimmer text={pricing.label} />
        ) : pricing.sale && pricing.normalLabel ? (
          <View style={styles.priceRow}>
            <Text style={styles.actionText}>{pricing.label}</Text>
            <Text style={styles.strike}>{pricing.normalLabel}</Text>
          </View>
        ) : (
          <Text style={styles.actionText}>{pricing.label}</Text>
        )}
      </Pressable>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.85)',
    padding: 9,
    shadowColor: colors.shadow,
    shadowOpacity: 0.16,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 7 },
    elevation: 4,
  },
  cardPressed: { opacity: 0.94, transform: [{ scale: 0.98 }] },
  art: {
    borderRadius: 18,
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
  name: {
    marginTop: 10,
    fontFamily: fonts.ui.extraBold,
    fontSize: 17,
    lineHeight: 21,
    color: colors.ink,
  },
  meta: {
    marginTop: 2,
    fontFamily: fonts.ui.regular,
    fontSize: 13,
    color: colors.inkSoft,
  },
  action: {
    marginTop: 10,
    minHeight: 48,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  actionOutline: {
    borderWidth: 1.5,
    borderColor: colors.ink,
    backgroundColor: colors.surface,
  },
  actionUse: { backgroundColor: colors.brandYellow },
  actionInUse: { backgroundColor: colors.leaf },
  actionDisabled: { opacity: 0.45 },
  actionPressed: { opacity: 0.75 },
  actionText: {
    fontFamily: fonts.ui.extraBold,
    fontSize: 16,
    color: colors.ink,
  },
  actionTextInUse: { color: colors.pine },
  priceRow: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  strike: {
    fontFamily: fonts.ui.semibold,
    fontSize: 13,
    color: colors.inkSoft,
    textDecorationLine: 'line-through',
  },
});
