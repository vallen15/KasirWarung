import { Alert, AlertButton, Platform } from 'react-native';

let isPolyfillInstalled = false;

export function showAlert(title: string, message?: string): void {
  if (Platform.OS === 'web' && typeof window !== 'undefined' && typeof window.alert === 'function') {
    window.alert(message ? `${title}\n\n${message}` : title);
    return;
  }
  Alert.alert(title, message);
}

export function showConfirm(params: {
  title: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  destructive?: boolean;
  onConfirm: () => void | Promise<void>;
}): void {
  const {
    title,
    message,
    confirmText = 'Ya, Lanjutkan',
    cancelText = 'Batal',
    destructive = false,
    onConfirm,
  } = params;

  if (Platform.OS === 'web' && typeof window !== 'undefined' && typeof window.confirm === 'function') {
    const ok = window.confirm(`${title}\n\n${message}`);
    if (ok) {
      Promise.resolve(onConfirm()).catch(() => {});
    }
    return;
  }

  Alert.alert(title, message, [
    { text: cancelText, style: 'cancel' },
    {
      text: confirmText,
      style: destructive ? 'destructive' : 'default',
      onPress: () => {
        Promise.resolve(onConfirm()).catch(() => {});
      },
    },
  ]);
}

/**
 * Mengaktifkan dukungan penuh Alert.alert (termasuk dialog konfirmasi 2 tombol) pada Expo Web,
 * sambil tetap menggunakan Alert native di Android & iOS.
 */
export function installWebAlertPolyfill(): void {
  if (isPolyfillInstalled || Platform.OS !== 'web' || typeof window === 'undefined') {
    return;
  }
  isPolyfillInstalled = true;

  Alert.alert = (title: string, message?: string, buttons?: AlertButton[]) => {
    const fullText = message ? `${title}\n\n${message}` : title;

    if (!buttons || buttons.length === 0) {
      window.alert(fullText);
      return;
    }

    if (buttons.length === 1) {
      window.alert(fullText);
      if (buttons[0].onPress) buttons[0].onPress();
      return;
    }

    const cancelBtn = buttons.find((b) => b.style === 'cancel');
    const confirmBtn =
      buttons.find((b) => b.style === 'destructive') ||
      buttons.find((b) => b.style !== 'cancel') ||
      buttons[buttons.length - 1];

    const confirmed = window.confirm(fullText);
    if (confirmed) {
      if (confirmBtn?.onPress) confirmBtn.onPress();
    } else if (cancelBtn?.onPress) {
      cancelBtn.onPress();
    }
  };
}
