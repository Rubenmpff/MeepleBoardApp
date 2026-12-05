import React from 'react';
import { Image, View } from 'react-native';
import { Text } from '@/src/ui/Text';
import { CARD_HEIGHT, CARD_WIDTH, CardDisplay, CardPhoto, PhotoCrop, photoFrame } from './model';
import { palettes, themedStyles, useThemeScheme } from '@/src/ui/theme';

// The exported image keeps one look whatever the app's theme: the light palette.
const colors = palettes.light;

/** Fixed export typography; editor accessibility text remains independent of the bitmap. */
export default function MatchShareCard({ display, photo, crop, resultLabel, onPhotoReady, onPhotoError, onLogoReady, onContentHeight }:
  { display: CardDisplay; photo: CardPhoto | null; crop: PhotoCrop; resultLabel: string; onPhotoReady?: () => void;
    onPhotoError?: () => void; onLogoReady?: () => void; onContentHeight?: (height: number) => void }) {
  useThemeScheme();
  const long = display.title.length > 65;
  const veryLong = display.title.length > 110;
  const titleFont = display.title.length > 110 ? 26 : long ? 32 : 46;
  const facts = [display.date, display.duration].filter((v): v is string => v != null);
  return <View style={s.canvas} testID="match-share-image">
    {photo ? <Image key={photo.uri} source={{ uri: photo.uri }} style={[s.photo, photoFrame(photo, crop)]} resizeMode="stretch" onLoad={onPhotoReady} onError={onPhotoError} /> : <View style={s.decoration} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <View style={s.board}>{[0, 1, 2, 3].map(i => <React.Fragment key={i}><View style={[s.rule, { top: 66 * i }]} /><View style={[s.rule, { top: 0, left: 66 * i, width: 1, height: 300 }]} /></React.Fragment>)}</View>
      <View style={s.track} /><View style={s.token} />
    </View>}
    <View style={[s.area, veryLong && photo ? { padding: 16 } : undefined]}>
      <View style={[s.paper, photo ? s.photoPaper : undefined, long && { gap: 12 }, veryLong && photo ? { padding: 12 } : undefined]} onLayout={e => onContentHeight?.(e.nativeEvent.layout.height)}>
        <View style={[s.logoWindow, long && { width: 108, height: 72 }, veryLong && { width: 92, height: 60 }]}><Image source={require('@/assets/MeepleBoardLogo.png')} style={[s.logo, long && { width: 184, height: 184, left: -40, top: -55 }, veryLong && { width: 156, height: 156, left: -34, top: -47 }]} onLoad={onLogoReady} accessibilityLabel="MeepleBoard" /></View>
        <View style={[s.content, long && { gap: 14 }, veryLong && { gap: 8 }]}>
          {display.ordinal != null && <Text allowFontScaling={false} style={s.ordinal}>{display.ordinal}</Text>}
          <Text allowFontScaling={false} style={[s.title, { fontSize: titleFont, lineHeight: titleFont * 1.13 }]}>{display.title}</Text>
          {display.result != null && <View style={[s.resultBlock, long && s.compactResult, veryLong && { padding: 12, gap: 6 }]}>
            <Text allowFontScaling={false} style={s.resultLabel}>{resultLabel}</Text>
            <Text allowFontScaling={false} style={[s.result, long && { fontSize: 30, lineHeight: 36 }]}>{display.result}</Text>
          </View>}
          {display.score != null && <Text allowFontScaling={false} style={s.score}>{display.score}</Text>}
          {facts.length > 0 && <View style={[s.facts, veryLong && { paddingTop: 10, gap: 6 }]}>{facts.map((value, i) => <Text key={i} allowFontScaling={false} style={[s.fact, veryLong && { fontSize: 16, lineHeight: 22 }]}>{value}</Text>)}</View>}
        </View>
        {!veryLong && <Text allowFontScaling={false} style={s.footer}>MeepleBoard</Text>}
      </View>
    </View>
  </View>;
}
const s = themedStyles(() => ({
  canvas: { width: CARD_WIDTH, height: CARD_HEIGHT, backgroundColor: '#FBF7EC', overflow: 'hidden' },
  decoration: { position: 'absolute', top: 0, bottom: 0, left: 0, right: 0 },
  board: { position: 'absolute', width: 360, height: 300, top: 108, left: -24, transform: [{ rotate: '-25deg' }], backgroundColor: '#EFE6CF', borderColor: '#D7C895', borderWidth: 1 },
  rule: { position: 'absolute', left: 0, width: 360, height: 1, backgroundColor: '#D7C895' },
  track: { position: 'absolute', bottom: 0, right: 22, height: 190, width: 70, borderRightWidth: 18, borderTopWidth: 18, borderColor: '#D9E4D5' },
  token: { position: 'absolute', bottom: 172, right: 72, width: 30, height: 30, borderRadius: 15, backgroundColor: colors.gold },
  photo: { position: 'absolute' }, area: { flex: 1, padding: 24, justifyContent: 'center' },
  paper: { padding: 4, gap: 18 }, photoPaper: { backgroundColor: '#FBF7EC', padding: 22, borderRadius: 24 },
  logoWindow: { width: 148, height: 98, overflow: 'hidden' },
  logo: { position: 'absolute', width: 252, height: 252, left: -55, top: -75 },
  content: { gap: 18 }, title: { color: colors.text, fontWeight: '800', flexShrink: 0 },
  ordinal: { color: colors.primary, fontSize: 17, lineHeight: 22, fontWeight: '600' },
  resultBlock: { backgroundColor: colors.primary, padding: 26, borderTopRightRadius: 36, borderBottomLeftRadius: 36, gap: 14, minHeight: 146, justifyContent: 'center' },
  compactResult: { padding: 18, minHeight: 0, gap: 8 },
  resultLabel: { color: '#FFFFFF', fontSize: 15, lineHeight: 20, fontWeight: '600' },
  result: { color: '#FFFFFF', fontSize: 42, lineHeight: 48, fontWeight: '800' },
  score: { color: colors.primary, fontSize: 24, lineHeight: 30, fontWeight: '700' },
  facts: { borderTopColor: '#C9D3C8', borderTopWidth: 1, paddingTop: 16, gap: 8 },
  fact: { color: colors.text, fontSize: 18, lineHeight: 24, fontWeight: '600' },
  footer: { color: colors.primary, fontSize: 14, lineHeight: 18, borderTopColor: '#DADCCF', borderTopWidth: 1, paddingTop: 12 },
}));
