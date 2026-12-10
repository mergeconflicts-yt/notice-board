import { Pressable, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { boardColors, boardColorNames, colors, offeredBoardColors, onTint } from '../theme';
import { BoardColor } from '../types';

type Props = {
  /** Currently applied colour, if known. */
  value: BoardColor | null | undefined;
  onChange: (color: BoardColor) => void;
  colors?: BoardColor[];
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
};

/**
 * Fridge colour swatches shared by create and the fridge menu. The
 * 40pt swatch plus hitSlop gives a 44pt touch target, and each swatch names
 * its colour for screen readers instead of exposing the stored enum key.
 */
export function BoardColorPicker({
  value,
  onChange,
  colors: palette = offeredBoardColors,
  disabled = false,
  style,
}: Props) {
  return (
    <View style={[styles.row, style]}>
      {palette.map((k) => {
        const selected = value === k;
        return (
          <Pressable
            key={k}
            onPress={() => onChange(k)}
            disabled={disabled}
            hitSlop={2}
            accessibilityRole="button"
            accessibilityLabel={`${boardColorNames[k]} fridge colour`}
            accessibilityState={{ selected, disabled }}
            style={({ pressed }) => [
              styles.swatch,
              { backgroundColor: boardColors[k] },
              selected && styles.swatchActive,
              pressed && !disabled && styles.swatchPressed,
            ]}
          >
            {selected ? (
              <MaterialCommunityIcons
                name="check"
                size={22}
                color={onTint(boardColors[k])}
              />
            ) : null}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  swatch: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 2,
    borderColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },
  swatchActive: { borderColor: colors.accent },
  swatchPressed: { opacity: 0.8 },
});
