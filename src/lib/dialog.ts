import { Alert, Platform } from 'react-native';

// React Native's Alert does nothing in a web browser, so these helpers fall back
// to the browser's own dialogs there. Use them instead of Alert.alert.

/** Shows a message with an OK button. */
export function notify(title: string, message?: string) {
  if (Platform.OS === 'web') {
    window.alert(message ? `${title}\n\n${message}` : title);
    return;
  }
  Alert.alert(title, message);
}

/** Asks the user to confirm before running an action. */
export function confirmAction(options: {
  title: string;
  message: string;
  confirmLabel: string;
  destructive?: boolean;
  onConfirm: () => void;
}) {
  const { title, message, confirmLabel, destructive, onConfirm } = options;
  if (Platform.OS === 'web') {
    if (window.confirm(`${title}\n\n${message}`)) onConfirm();
    return;
  }
  Alert.alert(title, message, [
    { text: 'Cancel', style: 'cancel' },
    { text: confirmLabel, style: destructive ? 'destructive' : 'default', onPress: onConfirm },
  ]);
}

/** Lets the user pick one of a few choices (keep it to two on Android). */
export function choose(title: string, message: string, choices: string[], onPick: (choice: string) => void) {
  if (Platform.OS === 'web') {
    const list = choices.map((c, i) => `${i + 1}. ${c}`).join('\n');
    const answer = window.prompt(`${title}\n${message}\n\n${list}\n\nType a number:`);
    const picked = choices[Number(answer) - 1];
    if (picked) onPick(picked);
    return;
  }
  Alert.alert(title, message, [
    ...choices.map((c) => ({ text: c, onPress: () => onPick(c) })),
    { text: 'Cancel', style: 'cancel' as const },
  ]);
}

/** Turns any thrown value into readable text. */
export function errorText(e: unknown) {
  if (e instanceof Error) return e.message;
  if (e && typeof e === 'object' && 'message' in e) return String((e as { message: unknown }).message);
  return 'Something went wrong. Please try again.';
}
