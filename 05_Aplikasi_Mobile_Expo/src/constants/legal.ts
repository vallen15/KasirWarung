import { Linking } from 'react-native';
import { showAlert } from '../utils/dialog';

export const PRIVACY_POLICY_URL =
  'https://vallen15.github.io/KasirWarung/privacy-policy.html';

export const SUPPORT_EMAIL = 'maminevalen01@gmail.com';

export async function openPrivacyPolicy(): Promise<void> {
  try {
    const canOpen = await Linking.canOpenURL(PRIVACY_POLICY_URL);
    if (canOpen) {
      await Linking.openURL(PRIVACY_POLICY_URL);
      return;
    }
  } catch {
    // Fallback alert below
  }

  showAlert(
    'Kebijakan Privasi',
    `Anda dapat membaca Kebijakan Privasi & panduan penghapusan akun di:\n${PRIVACY_POLICY_URL}\n\nKontak dukungan: ${SUPPORT_EMAIL}`
  );
}
