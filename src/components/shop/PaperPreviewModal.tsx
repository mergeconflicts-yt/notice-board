import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { colors, fonts } from '../../theme';
import { NotePaper } from '../NotePaper';
import type { HolderStyle } from '../Pin';
import type { ItemColor, ItemWithAuthor } from '../../types';

type PreviewPaper = {
  bg?: string;
  ink?: string;
  texture?: string;
  header?: string;
};

type Props = {
  visible: boolean;
  name: string;
  paper: PreviewPaper | null;
  color?: ItemColor;
  holderStyle?: HolderStyle;
  /** Render inside an existing modal/sheet instead of opening a native Modal. */
  overlay?: boolean;
  eyebrow?: string;
  hint?: string | null;
  action?: { label: string; onPress: () => void } | null;
  onClose: () => void;
};

function sampleItem(color: ItemColor): ItemWithAuthor {
  const now = new Date().toISOString();
  return {
    id: `paper-sample-${color}`,
    boardId: 'sample',
    type: 'note',
    color,
    paperStyle: null,
    body: 'Groceries\nMilk · Bread · Coffee',
    title: null,
    eventAt: null,
    place: null,
    photoPath: null,
    sharedFromApp: null,
    sharedFromAuthor: null,
    layout: null,
    pinned: false,
    keepUntil: null,
    doneAt: null,
    doneBy: null,
    createdBy: 'sample-user',
    updatedBy: null,
    deletedAt: null,
    deletedBy: null,
    version: 1,
    createdAt: now,
    updatedAt: now,
    author: null,
  };
}

/** The paper-on-a-note preview shared by pack details and the paper picker. */
export function PaperPreviewModal({
  visible,
  name,
  paper,
  color = 'paper',
  holderStyle = 'magnet',
  overlay = false,
  eyebrow = 'PAPER PREVIEW',
  hint = 'This is how the paper would look on your fridge.',
  action = null,
  onClose,
}: Props) {
  if (!visible) return null;

  const content = (
    <View style={styles.modalRoot}>
      <Pressable
        style={StyleSheet.absoluteFill}
        onPress={onClose}
        accessibilityRole="button"
        accessibilityLabel="Close paper preview"
      />
      <View style={styles.modalCard} accessibilityViewIsModal>
        <View style={styles.modalHead}>
          <View style={styles.modalHeading}>
            <Text style={styles.modalEyebrow}>{eyebrow}</Text>
            <Text style={styles.modalTitle}>{name}</Text>
          </View>
          <Pressable
            onPress={onClose}
            style={styles.modalClose}
            accessibilityRole="button"
            accessibilityLabel="Close paper preview"
          >
            <MaterialCommunityIcons name="close" size={22} color={colors.ink} />
          </Pressable>
        </View>

        <View style={styles.modalPaper}>
          <NotePaper
            item={sampleItem(color)}
            holderStyle={holderStyle}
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

        {hint ? <Text style={styles.modalHint}>{hint}</Text> : null}
        {action ? (
          <Pressable
            onPress={action.onPress}
            style={styles.action}
            accessibilityRole="button"
            accessibilityLabel={action.label}
          >
            <Text style={styles.actionText}>{action.label}</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );

  if (overlay) {
    return (
      <View style={styles.overlayHost} pointerEvents="box-none">
        {content}
      </View>
    );
  }

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      {content}
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlayHost: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 30,
  },
  modalRoot: {
    flex: 1,
    backgroundColor: 'rgba(11, 45, 38, 0.55)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  modalCard: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: colors.background,
    borderRadius: 24,
    padding: 20,
  },
  modalHead: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  modalHeading: { flex: 1, gap: 2 },
  modalEyebrow: {
    fontFamily: fonts.ui.extraBold,
    fontSize: 11,
    letterSpacing: 1.2,
    color: colors.inkSoft,
  },
  modalTitle: { fontFamily: fonts.hand.bold, fontSize: 28, color: colors.ink },
  modalClose: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    marginTop: -8,
    marginRight: -8,
  },
  modalPaper: { marginTop: 12 },
  modalHint: {
    marginTop: 12,
    fontFamily: fonts.ui.regular,
    fontSize: 12,
    lineHeight: 17,
    color: colors.inkSoft,
    textAlign: 'center',
  },
  action: {
    marginTop: 12,
    minHeight: 46,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.brandYellow,
  },
  actionText: {
    fontFamily: fonts.ui.extraBold,
    fontSize: 15,
    color: colors.ink,
  },
});
