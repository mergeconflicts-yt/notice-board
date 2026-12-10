import { Alert } from 'react-native';
import { router } from 'expo-router';

/** True when the account can buy/restore store packs. Guests are sent to the
 *  Profile screen to save/link the account first (same user id, boards kept). */
export function canUseStore(user: { isAnonymous?: boolean } | null): boolean {
  if (user && user.isAnonymous === false) return true;
  Alert.alert(
    'Save your account to buy packs',
    'Save your account first so your packs and boards stay with you.',
    [
      { text: 'Not now', style: 'cancel' },
      { text: 'Save your account', onPress: () => router.push('/profile') },
    ],
  );
  return false;
}
