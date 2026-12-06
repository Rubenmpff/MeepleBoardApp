import { Button } from "@/src/ui/components";
import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Modal, ScrollView, ScrollViewInstance, TouchableOpacity, View, ViewInstance, useWindowDimensions } from 'react-native';
import { Text } from '@/src/ui/Text';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { usePreventRemove } from 'expo-router/react-navigation';
import { useTranslation } from 'react-i18next';
import * as ImagePicker from 'expo-image-picker';
import ScreenHeader from '@/src/ui/ScreenHeader';
import ScreenState from '@/src/ui/ScreenState';
import { colors, isLarge, space, type, themedStyles, useThemeScheme } from '@/src/ui/theme';
import matchService from '../services/matchService';
import MatchShareCard from './MatchShareCard';
import { CARD_HEIGHT, CARD_WIDTH, CardOptions, CardPhoto, DEFAULT_CARD_OPTIONS, INITIAL_CROP, PhotoCrop, ShareCardData, cardDisplay, hasCardResult } from './model';
import { shareSingleCard } from './shareSingleCard';

export default function MatchShareScreen() {
  useThemeScheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t, i18n } = useTranslation('matches');
  const router = useRouter(); const insets = useSafeAreaInsets(); const { width, fontScale } = useWindowDimensions();
  const [data, setData] = useState<ShareCardData | null>(null);
  const [loading, setLoading] = useState(true), [loadError, setLoadError] = useState(false);
  const [options, setOptions] = useState<CardOptions>({ ...DEFAULT_CARD_OPTIONS });
  const [photo, setPhoto] = useState<CardPhoto | null>(null), [crop, setCrop] = useState<PhotoCrop>({ ...INITIAL_CROP });
  const [photoReady, setPhotoReady] = useState<string | null>(null), [photoError, setPhotoError] = useState(false);
  const [reviewed, setReviewed] = useState(false), [picking, setPicking] = useState(false);
  const [ordinalBusy, setOrdinalBusy] = useState(false), [ordinalError, setOrdinalError] = useState(false);
  const [busy, setBusy] = useState(false), [shareError, setShareError] = useState(false), [expanded, setExpanded] = useState(false);
  const [logoReady, setLogoReady] = useState<string | null>(null), [measurement, setMeasurement] = useState<{ key: string; height: number } | null>(null);
  const capture = useRef<ViewInstance | null>(null), sharing = useRef(false), active = useRef(true), ordinalRequest = useRef(0), loadRequest = useRef(0);
  const editorScroll = useRef<ScrollViewInstance | null>(null);
  usePreventRemove(busy || picking, () => {});
  useEffect(() => { active.current = true; return () => { active.current = false; ordinalRequest.current++; loadRequest.current++; }; }, []);
  async function load() {
    const request = ++loadRequest.current;
    ordinalRequest.current++; setOrdinalBusy(false);
    setLoading(true); setLoadError(false); setData(null); setPhoto(null); setReviewed(false); setShareError(false);
    try {
      if (!await matchService.isShareCardAvailable()) throw new Error('unavailable');
      // The detail says whether the result is explicit or from an older registration, and if a victory is shared (D6).
      const [card, match] = await Promise.all([matchService.getShareCard(id), matchService.getById(id)]);
      if (!match) throw new Error('match-unavailable'); // without the detail the result could be misread
      const next: ShareCardData = { ...card, resultSource: match.resultSource ?? (match.result == null ? 'Legacy' : 'Explicit'),
        sharedVictory: match.gameMode === 'COMPETITIVE' && match.result === 'Win' && (match.winnerIds?.length ?? 0) > 1 };
      if (active.current && request === loadRequest.current) { setData(next); setOptions({ ...DEFAULT_CARD_OPTIONS }); }
    } catch { if (active.current && request === loadRequest.current) setLoadError(true); }
    finally { if (active.current && request === loadRequest.current) setLoading(false); }
  }
  useEffect(() => { void load(); }, [id]); // route is mounted separately for each match

  async function toggle(key: keyof CardOptions) {
    if (sharing.current || picking || ordinalBusy) return;
    if (key === 'ordinal' && !options.ordinal) {
      const request = ++ordinalRequest.current;
      setOrdinalBusy(true); setOrdinalError(false);
      try {
        const next = await matchService.getShareCard(id, true);
        if (active.current && request === ordinalRequest.current) {
          if (next.ordinal == null) throw new Error('ordinal-unavailable');
          setData(previous => ({ ...next, resultSource: previous?.resultSource, sharedVictory: previous?.sharedVictory })); setOptions(previous => ({ ...previous, ordinal: true }));
        }
      } catch { if (active.current) setOrdinalError(true); }
      finally { if (active.current && request === ordinalRequest.current) setOrdinalBusy(false); }
    } else setOptions(previous => ({ ...previous, [key]: !previous[key] }));
  }
  async function pickPhoto() {
    if (sharing.current || picking) return;
    setPicking(true);
    try {
      const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: false, exif: false, quality: 1 });
      if (!active.current || result.canceled) return;
      const image = result.assets[0];
      if (!image || !/^(file|content|ph):\/\//.test(image.uri) || image.width <= 0 || image.height <= 0) throw new Error('invalid-photo');
      setPhoto({ uri: image.uri, width: image.width, height: image.height }); setCrop({ ...INITIAL_CROP });
      setPhotoReady(null); setReviewed(false); setPhotoError(false); setShareError(false);
    } catch { if (active.current) setPhotoError(true); }
    finally { if (active.current) setPicking(false); }
  }
  function reframe(patch: Partial<PhotoCrop>) {
    if (sharing.current) return;
    setCrop(previous => ({ zoom: Math.min(3, Math.max(1, patch.zoom ?? previous.zoom)), x: Math.max(-1, Math.min(1, patch.x ?? previous.x)), y: Math.max(-1, Math.min(1, patch.y ?? previous.y)) }));
    setReviewed(false);
  }
  const display = data ? cardDisplay(data, options, t, i18n.language) : null;
  const key = JSON.stringify({ display, photo: photo?.uri ?? null });
  const fits = measurement?.key === key && measurement.height <= CARD_HEIGHT - 48;
  const canShare = !!data && fits && logoReady === key && !ordinalBusy && !picking && (!photo || photoReady === photo.uri && !photoError && reviewed);
  async function share() {
    if (sharing.current || !canShare || !capture.current) return;
    sharing.current = true; setBusy(true); setShareError(false);
    try {
      // Keep the real preview on screen while UIKit draws it, even after reviewing controls below it.
      editorScroll.current?.scrollTo({ y: 0, animated: false });
      // Capture only after native layout/painting reflects the preview's latest choices and crop.
      await new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
      if (!active.current || !capture.current) return;
      await shareSingleCard(capture.current, t('shareCard.open'));
    } catch { if (active.current) setShareError(true); }
    finally { sharing.current = false; if (active.current) setBusy(false); }
  }
  const back = () => { if (!sharing.current && !picking) router.canGoBack() ? router.back() : router.replace({ pathname: '/games/matches/[id]', params: { id } } as never); };
  const header = <ScreenHeader title={t('shareCard.title')} onLeftPress={back} />;
  if (loading || !display || !data) return <SafeAreaView style={s.screen} edges={['top', 'left', 'right']}>{header}<ScreenState loading={loading} error={loadError} message={t(loading ? 'ui.loading' : 'shareCard.loadError')} onRetry={load} retryLabel={t('ui.retry')} /></SafeAreaView>;
  const previewWidth = Math.min(width - 64, 248), previewHeight = previewWidth * 16 / 9;
  const accessibleSummary = Object.values(display).filter(value => value != null).join('. ');
  const renderCard = (measured = false) => <MatchShareCard key={key} display={display} photo={photo} crop={crop} resultLabel={t('shareCard.myResult')}
    onLogoReady={measured ? () => setLogoReady(key) : undefined} onPhotoReady={measured ? () => setPhotoReady(photo?.uri ?? null) : undefined}
    onPhotoError={measured ? () => setPhotoError(true) : undefined}
    onContentHeight={measured ? height => setMeasurement(previous => previous?.key === key && previous.height === height ? previous : { key, height }) : undefined} />;
  return <SafeAreaView style={s.screen} edges={['top', 'left', 'right']}>
    {header}
    <ScrollView ref={editorScroll} contentContainerStyle={s.scroll}>
      <View style={s.previewGroup}>
        <View accessible accessibilityRole="image" accessibilityLabel={accessibleSummary} style={{ width: previewWidth, height: previewHeight, overflow: 'hidden', borderRadius: 14 }}>
          <View style={{ width: CARD_WIDTH, height: CARD_HEIGHT, transform: [{ scale: previewWidth / CARD_WIDTH }], transformOrigin: 'top left' }}>
            <View ref={capture} collapsable={false}>{renderCard(true)}</View>
          </View>
        </View>
        <TouchableOpacity onPress={() => setExpanded(true)} disabled={busy} accessibilityRole="button" style={s.link}><Text style={[type.body, s.green]}>{t('shareCard.enlarge')}</Text></TouchableOpacity>
      </View>
      <View style={[s.choices, isLarge(width, fontScale) && s.column]}>
        {(['result', 'score', 'date', 'duration', 'ordinal', 'expansions'] as const).filter(option => option !== 'expansions' || !!data.expansions?.length).map(option => {
          const unavailable = option === 'result' && !hasCardResult(data) || option === 'score' && data.ownScore == null || option === 'duration' && (data.durationInMinutes == null || data.durationInMinutes <= 0 || data.durationMethod === 'Unknown');
          return <TouchableOpacity key={option} onPress={() => void toggle(option)} accessibilityRole="checkbox"
            accessibilityLabel={t(`shareCard.${option}`)} accessibilityState={{ checked: options[option] && !unavailable, disabled: busy || unavailable || ordinalBusy || picking }}
            disabled={busy || unavailable || ordinalBusy || picking} style={[s.choice, isLarge(width, fontScale) && s.full, unavailable && s.disabled]}>
            <Text style={[type.body, s.check]}>{options[option] && !unavailable ? '☑' : '☐'}</Text><View style={s.flex}><Text style={type.body}>{t(`shareCard.${option}`)}</Text>{unavailable && <Text style={type.caption}>{t(option === 'result' ? 'shareCard.legacyResult' : option === 'score' ? 'shareCard.noScore' : 'shareCard.noDuration')}</Text>}</View>
          </TouchableOpacity>;
        })}
      </View>
      {ordinalBusy && <ActivityIndicator color={colors.primary} />}
      {ordinalError && <Text style={s.error} accessibilityRole="alert">{t('shareCard.ordinalError')}</Text>}
      <View style={s.backgrounds}>
        <Button variant="secondary" title={t('shareCard.defaultBackground')} disabled={busy || picking} onPress={() => { setPhoto(null); setPhotoReady(null); setPhotoError(false); setReviewed(false); }} />
        <Button variant="secondary" title={t(photo ? 'shareCard.changePhoto' : 'shareCard.choosePhoto')} disabled={busy || picking} onPress={() => void pickPhoto()} />
      </View>
      {picking && <ActivityIndicator color={colors.primary} />}
      {photo && <View style={s.photoControls}>
        <Text style={type.head}>{t('shareCard.frame')}</Text>
        <Text style={type.caption}>{t('shareCard.frameHint')}</Text>
        <View style={s.cropRow}>{[
          { label: 'zoomOut', change: { zoom: crop.zoom - .2 } }, { label: 'zoomIn', change: { zoom: crop.zoom + .2 } },
          { label: 'left', change: { x: crop.x - .2 } }, { label: 'right', change: { x: crop.x + .2 } },
          { label: 'up', change: { y: crop.y - .2 } }, { label: 'down', change: { y: crop.y + .2 } },
        ].map(({ label, change }) => <TouchableOpacity key={label} accessibilityRole="button" accessibilityLabel={t(`shareCard.${label}`)} disabled={busy} style={s.cropButton} onPress={() => reframe(change)}><Text style={[type.body, s.green]}>{t(`shareCard.${label}`)}</Text></TouchableOpacity>)}</View>
        <Text style={type.body}>{t('shareCard.photoWarning')}</Text>
        <TouchableOpacity accessibilityRole="checkbox" accessibilityState={{ checked: reviewed, disabled: busy }} disabled={busy} onPress={() => setReviewed(value => !value)} style={s.choice}>
          <Text style={[type.body, s.green]}>{reviewed ? '☑ ' : '☐ '}{t('shareCard.reviewed')}</Text>
        </TouchableOpacity>
      </View>}
      {photoError && <Text style={s.error} accessibilityRole="alert">{t('shareCard.photoError')}</Text>}
      {measurement?.key === key && !fits && <Text style={s.error} accessibilityRole="alert">{t('shareCard.tooLong')}</Text>}
      <Text style={type.caption}>{t('shareCard.privacy')}</Text>
      {shareError && <Text style={s.error} accessibilityRole="alert">{t('shareCard.shareError')}</Text>}
    </ScrollView>
    <View style={[s.actions, { paddingBottom: Math.max(insets.bottom, 16) }]}><Button variant="primary" title={t('shareCard.share')} loading={busy} disabled={!canShare || busy} onPress={() => void share()} /></View>
    <Modal visible={expanded} animationType="slide" onRequestClose={() => setExpanded(false)}>
      <SafeAreaView style={s.screen}><ScrollView contentContainerStyle={s.scroll}>
        <Text style={type.body}>{accessibleSummary}</Text>
        <View style={{ width: width - 32, height: (width - 32) * 16 / 9, overflow: 'hidden' }}><View style={{ width: CARD_WIDTH, height: CARD_HEIGHT, transform: [{ scale: (width - 32) / CARD_WIDTH }], transformOrigin: 'top left' }}>{renderCard()}</View></View>
        <Button variant="primary" title={t('shareCard.closePreview')} onPress={() => setExpanded(false)} />
      </ScrollView></SafeAreaView>
    </Modal>
  </SafeAreaView>;
}
const s = themedStyles(() => ({
  screen: { flex: 1, backgroundColor: colors.background }, scroll: { padding: space.lg, gap: space.md }, flex: { flex: 1 },
  previewGroup: { alignItems: 'center' }, link: { minHeight: 44, justifyContent: 'center', padding: 8 }, green: { color: colors.primary },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 }, column: { flexDirection: 'column' },
  choice: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 48, padding: 12, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.card, borderRadius: 12, flexGrow: 1, flexBasis: '46%' },
  full: { flexBasis: 'auto', alignSelf: 'stretch' }, check: { color: colors.primary, fontSize: 24 }, disabled: { opacity: .5 },
  backgrounds: { gap: 8 }, photoControls: { gap: 12, padding: 12, borderRadius: 12, backgroundColor: colors.pendingSoft },
  cropRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 }, cropButton: { minHeight: 44, minWidth: 44, padding: 10, borderRadius: 8, backgroundColor: colors.card, justifyContent: 'center' },
  actions: { padding: 16, borderTopWidth: 1, borderTopColor: colors.line }, error: { ...type.body, color: colors.danger },
}));
