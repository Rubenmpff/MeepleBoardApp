import { captureRef, releaseCapture } from 'react-native-view-shot';
import * as Sharing from 'expo-sharing';
import { PixelRatio, Platform } from 'react-native';

// iOS RNViewShot's UIGraphicsImageRenderer uses device scale; Android takes output pixels directly.
export function captureSize(platform: string, pixelRatio: number) {
  const scale = platform === 'ios' ? pixelRatio : 1;
  if (!Number.isFinite(scale) || scale <= 0) throw new Error('invalid-pixel-ratio');
  return { width: 1080 / scale, height: 1920 / scale };
}

/** Cancellation resolves normally on iOS. Keep the temporary file until the system sheet finishes. */
export async function shareSingleCard(view: Parameters<typeof captureRef>[0], title: string,
  io = { capture: captureRef, release: releaseCapture, available: Sharing.isAvailableAsync, share: Sharing.shareAsync }) {
  let uri: string | undefined;
  try {
    if (!await io.available()) throw new Error('share-unavailable');
    uri = await io.capture(view, { format: 'png', quality: 1, result: 'tmpfile', ...captureSize(Platform.OS, PixelRatio.get()) });
    await io.share(uri, { mimeType: 'image/png', UTI: 'public.png', dialogTitle: title });
  } finally {
    if (uri) io.release(uri);
  }
}
