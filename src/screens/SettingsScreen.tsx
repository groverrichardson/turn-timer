import React, { useState, useCallback, useEffect } from 'react';
import {
  View,
  ScrollView,
  TouchableOpacity,
  Switch,
  Modal,
  Pressable,
  StyleSheet,
  Linking,
} from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { RootStackParamList } from '../navigation/AppNavigator';
import { ParentalGate } from '../components/ParentalGate';
import { useReviewPrompt } from '../hooks/useReviewPrompt';
import * as MailComposer from 'expo-mail-composer';
import Constants from 'expo-constants';
import { SkyBackground, CloudCard, BText, ScrimBackdrop } from '../components/ui';
import { colors, radius, shadow, BUFFER_OPTIONS, formatBuffer } from '../constants/theme';
import { FAQ_URL, FEATURE_REQUEST_URL, PRIVACY_POLICY_URL, SUPPORT_EMAIL, TERMS_OF_SERVICE_URL } from '../constants/links';
import { MUSIC_CREDITS } from '../constants/credits';
import { useStorage } from '../hooks/useStorage';
import { useLayout, useModalArea } from '../hooks/useLayout';

type Props = NativeStackScreenProps<RootStackParamList, 'Settings'>;

function NavRow({ label, onPress, testID, last }: { label: string; onPress: () => void; testID: string; last?: boolean }) {
  return (
    <>
      <TouchableOpacity style={styles.row} onPress={onPress} testID={testID} accessibilityRole="button">
        <BText style={styles.rowText}>{label}</BText>
        <BText style={styles.chevron}>{'›'}</BText>
      </TouchableOpacity>
      {!last && <View style={styles.separator} />}
    </>
  );
}

export function SettingsScreen({ navigation }: Props) {
  const { storeUrl } = useReviewPrompt();
  const { width, insets, hasRail, halves } = useLayout();
  const area = useModalArea();
  const { loadTurnSettings, saveTurnSettings } = useStorage();

  const [autoAdvance, setAutoAdvance] = useState(false);
  const [bufferSeconds, setBufferSeconds] = useState(0);
  const [bufferPickerVisible, setBufferPickerVisible] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const s = await loadTurnSettings();
        if (!active || !s) return;
        setAutoAdvance(s.autoAdvance);
        setBufferSeconds(s.bufferSeconds);
      } catch {
        // keep defaults
      }
    })();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleAutoAdvance = useCallback(
    (value: boolean) => {
      setAutoAdvance(value);
      saveTurnSettings({ autoAdvance: value, bufferSeconds }).catch(() => {});
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [bufferSeconds]
  );

  const handleBufferChoice = useCallback(
    (seconds: number) => {
      setBufferSeconds(seconds);
      setBufferPickerVisible(false);
      saveTurnSettings({ autoAdvance, bufferSeconds: seconds }).catch(() => {});
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [autoAdvance]
  );

  const [parentalGateVisible, setParentalGateVisible] = useState(false);
  const [pendingAction, setPendingAction] = useState<(() => void) | null>(null);

  const openWithGate = useCallback((action: () => void) => {
    setPendingAction(() => action);
    setParentalGateVisible(true);
  }, []);

  const [gateSuccessAction, setGateSuccessAction] = useState<(() => void) | null>(null);

  const handleGateSuccess = useCallback(() => {
    if (pendingAction) {
      setGateSuccessAction(() => pendingAction);
    }
    setPendingAction(null);
    setParentalGateVisible(false);
  }, [pendingAction]);

  const handleGateDismissed = useCallback(() => {
    if (gateSuccessAction) {
      const action = gateSuccessAction;
      setGateSuccessAction(null);
      // 300ms delay to let ParentalGate animation complete
      setTimeout(() => {
        action();
      }, 300);
    }
  }, [gateSuccessAction]);

  const handleGateCancel = useCallback(() => {
    setParentalGateVisible(false);
    setPendingAction(null);
  }, []);

  const handleFAQ = useCallback(() => {
    openWithGate(() => Linking.openURL(FAQ_URL));
  }, [openWithGate]);

  const handleContactSupport = useCallback(() => {
    openWithGate(async () => {
      const isAvailable = await MailComposer.isAvailableAsync();
      if (isAvailable) {
        await MailComposer.composeAsync({
          recipients: [SUPPORT_EMAIL],
          subject: 'Turn Timer Support',
        });
      } else {
        Linking.openURL(`mailto:${SUPPORT_EMAIL}?subject=Turn%20Timer%20Support`);
      }
    });
  }, [openWithGate]);

  const handleFeatureRequest = useCallback(() => {
    openWithGate(() => Linking.openURL(FEATURE_REQUEST_URL));
  }, [openWithGate]);

  const handleRateApp = useCallback(() => {
    openWithGate(() => Linking.openURL(storeUrl));
  }, [openWithGate, storeUrl]);

  const handlePrivacyPolicy = useCallback(() => {
    openWithGate(() => Linking.openURL(PRIVACY_POLICY_URL));
  }, [openWithGate]);

  const handleTermsOfService = useCallback(() => {
    openWithGate(() => Linking.openURL(TERMS_OF_SERVICE_URL));
  }, [openWithGate]);

  const handleMusicLicense = useCallback((url: string) => {
    openWithGate(() => Linking.openURL(url));
  }, [openWithGate]);

  // Rows without a link of your own (src/constants/links.ts) stay hidden.
  const supportRows = [
    { label: 'FAQ & Help', onPress: handleFAQ, testID: 'tt-settings-faq', link: FAQ_URL },
    { label: 'Contact Support', onPress: handleContactSupport, testID: 'tt-settings-contact', link: SUPPORT_EMAIL },
    { label: 'Request a Feature', onPress: handleFeatureRequest, testID: 'tt-settings-feature-request', link: FEATURE_REQUEST_URL },
    { label: 'Rate Turn Timer', onPress: handleRateApp, testID: 'tt-settings-rate', link: storeUrl },
  ].filter((row) => row.link);
  const aboutRows = [
    { label: 'Privacy Policy', onPress: handlePrivacyPolicy, testID: 'tt-settings-privacy', link: PRIVACY_POLICY_URL },
    { label: 'Terms of Service', onPress: handleTermsOfService, testID: 'tt-settings-terms', link: TERMS_OF_SERVICE_URL },
  ].filter((row) => row.link);

  // Each side only clears what is really there: iPhone Duo's rail is on the right alone.
  const sides = {
    paddingLeft: Math.max(20, insets.left + 16),
    paddingRight: hasRail ? insets.right + 8 : Math.max(20, insets.right + 16),
  };
  const columnStyle = halves ? { alignSelf: 'stretch' as const } : width - sides.paddingLeft - sides.paddingRight > 600 ? { width: 560, alignSelf: 'center' as const } : { alignSelf: 'stretch' as const };

  return (
    <SkyBackground>
      <View style={[styles.header, { paddingTop: insets.top + 10 }, sides]}>
        <View style={[styles.headerInner, halves ? { width: halves.start - 12 - sides.paddingLeft } : columnStyle]}>
          <TouchableOpacity
            onPress={() => navigation.goBack()}
            style={styles.backButton}
            testID="tt-settings-back-button"
            accessibilityRole="button"
            accessibilityLabel="Back"
          >
            <BText style={styles.backText}>{'‹'}</BText>
          </TouchableOpacity>
          <BText weight="extrabold" style={styles.headerTitle} accessibilityRole="header">Settings</BText>
          <View style={styles.backSpacer} />
        </View>
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={[sides, { paddingBottom: insets.bottom + 40 }]}
        scrollIndicatorInsets={{ right: hasRail ? insets.right : 0 }}
      >
        <View style={[columnStyle, halves && { flexDirection: 'row' }]}>
          <View style={halves && { width: halves.start - 12 - sides.paddingLeft }}>
          <BText weight="extrabold" style={[styles.sectionHeader, { marginTop: 8 }]}>TURNS</BText>
          <CloudCard style={styles.sectionCard}>
            <View style={styles.row}>
              <View style={styles.rowTextWrap}>
                <BText style={styles.rowText}>Auto-advance</BText>
                <BText weight="medium" style={styles.subtitle}>
                  When time runs out, the alarm rings for 5 seconds, then it moves on to the next kid
                </BText>
              </View>
              <Switch
                value={autoAdvance}
                onValueChange={handleAutoAdvance}
                trackColor={{ false: colors.toggleOff, true: colors.go }}
                thumbColor={colors.white}
                ios_backgroundColor={colors.toggleOff}
                testID="tt-settings-auto-advance"
                accessibilityLabel="Auto-advance"
              />
            </View>
            <View style={styles.separator} />
            <TouchableOpacity
              style={styles.row}
              onPress={() => setBufferPickerVisible(true)}
              testID="tt-settings-buffer"
              accessibilityRole="button"
              accessibilityLabel={`Buffer, ${formatBuffer(bufferSeconds)}`}
            >
              <View style={styles.rowTextWrap}>
                <BText style={styles.rowText}>Buffer</BText>
                <BText weight="medium" style={styles.subtitle}>"Get ready" time before each turn</BText>
              </View>
              <View style={styles.valuePill}>
                <BText style={styles.valueText}>{formatBuffer(bufferSeconds)}</BText>
                <BText style={styles.chevron}>{'›'}</BText>
              </View>
            </TouchableOpacity>
          </CloudCard>

          </View>
          <View style={halves && { flex: 1, marginLeft: halves.end - halves.start + 24 }}>
          {supportRows.length > 0 && (
            <>
              <BText weight="extrabold" style={[styles.sectionHeader, halves && { marginTop: 8 }]}>SUPPORT</BText>
              <CloudCard style={styles.sectionCard}>
                {supportRows.map((row, i) => <NavRow key={row.testID} {...row} last={i === supportRows.length - 1} />)}
              </CloudCard>
            </>
          )}

          <BText weight="extrabold" style={[styles.sectionHeader, halves && !supportRows.length && { marginTop: 8 }]}>ABOUT</BText>
          <CloudCard style={styles.sectionCard}>
            <View style={styles.row}>
              <BText style={styles.rowText}>Version</BText>
              <BText style={styles.detailText} testID="tt-settings-version">{Constants.expoConfig?.version}</BText>
            </View>
            {aboutRows.length > 0 && <View style={styles.separator} />}
            {aboutRows.map((row, i) => <NavRow key={row.testID} {...row} last={i === aboutRows.length - 1} />)}
          </CloudCard>

          <BText weight="extrabold" style={styles.sectionHeader}>MUSIC CREDITS</BText>
          <CloudCard style={styles.sectionCard}>
            {MUSIC_CREDITS.map(({ id, lines, licenseUrl }, i) => (
              <React.Fragment key={id}>
                {i > 0 && <View style={styles.separator} />}
                <TouchableOpacity style={styles.row} onPress={() => handleMusicLicense(licenseUrl)} testID={`tt-settings-credit-${id}`} accessibilityRole="button">
                  <View style={styles.rowTextWrap}>
                    {[...lines, licenseUrl].map((line) => (
                      <BText key={line} weight="medium" style={styles.subtitle}>{line}</BText>
                    ))}
                  </View>
                  <BText style={styles.chevron}>{'›'}</BText>
                </TouchableOpacity>
              </React.Fragment>
            ))}
          </CloudCard>
          </View>
        </View>
      </ScrollView>

      <Modal
        visible={bufferPickerVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setBufferPickerVisible(false)}
        supportedOrientations={['portrait', 'landscape']}
      >
        <Pressable style={[styles.scrim, { paddingRight: 32 + area.padding.paddingRight, paddingBottom: 32 + area.padding.paddingBottom }, hasRail && { paddingLeft: 20, paddingRight: 20 + area.padding.paddingRight }]} onPress={() => setBufferPickerVisible(false)} accessibilityLabel="Close picker">
          <ScrimBackdrop />
          <Pressable testID="tt-settings-buffer-modal" style={styles.modalCard} onPress={() => {}}>
            <BText weight="extrabold" style={styles.modalTitle} accessibilityRole="header">Buffer</BText>
            <BText weight="medium" style={styles.modalBody}>
              Get-ready time before each turn. It never counts toward the turn.
            </BText>
            {BUFFER_OPTIONS.map((sec) => {
              const selected = sec === bufferSeconds;
              return (
                <TouchableOpacity
                  key={sec}
                  style={[styles.option, selected && styles.optionSelected]}
                  onPress={() => handleBufferChoice(sec)}
                  testID={`tt-settings-buffer-option-${sec}`}
                  accessibilityRole="radio"
                  accessibilityState={{ selected }}
                >
                  <BText style={styles.optionText}>{formatBuffer(sec)}</BText>
                  <View style={[styles.radio, selected && styles.radioSelected]}>
                    {selected && <BText style={styles.radioCheck}>{'✓'}</BText>}
                  </View>
                </TouchableOpacity>
              );
            })}
          </Pressable>
        </Pressable>
      </Modal>

      <ParentalGate
        visible={parentalGateVisible}
        onSuccess={handleGateSuccess}
        onCancel={handleGateCancel}
        onDismiss={handleGateDismissed}
      />
    </SkyBackground>
  );
}

const styles = StyleSheet.create({
  header: { paddingBottom: 10 },
  headerInner: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  backButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.cloud,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadow.row,
  },
  backSpacer: { width: 48, height: 48 },
  backText: { fontSize: 32, lineHeight: 38, color: colors.ink, marginTop: 4 },
  headerTitle: { fontSize: 30, color: colors.ink },
  scrollView: { flex: 1 },
  sectionHeader: { fontSize: 14, letterSpacing: 1.5, color: colors.soft, marginTop: 22, marginBottom: 8, marginLeft: 12 },
  sectionCard: { overflow: 'hidden', paddingHorizontal: 12 },
  row: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 6,
    paddingHorizontal: 8,
    gap: 12,
  },
  rowTextWrap: { flex: 1 },
  rowText: { fontSize: 19, color: colors.ink },
  subtitle: { fontSize: 15, lineHeight: 20, color: colors.soft },
  chevron: { fontSize: 28, color: colors.soft },
  detailText: { fontSize: 17, color: colors.soft },
  separator: { height: StyleSheet.hairlineWidth * 2, backgroundColor: 'rgba(43,45,92,0.12)', marginHorizontal: 8 },
  valuePill: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.field,
    borderRadius: radius.pill,
    paddingHorizontal: 16,
  },
  valueText: { fontSize: 19, color: colors.ink },
  scrim: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32 },
  modalCard: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: '#F7F9FF',
    borderRadius: radius.card,
    padding: 20,
    ...shadow.card,
  },
  modalTitle: { fontSize: 28, color: colors.ink, textAlign: 'center' },
  modalBody: { fontSize: 16, lineHeight: 22, color: colors.soft, textAlign: 'center', marginTop: 4, marginBottom: 16 },
  option: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.field,
    borderRadius: radius.pill,
    paddingHorizontal: 22,
    marginBottom: 10,
    borderWidth: 3,
    borderColor: 'transparent',
  },
  optionSelected: { backgroundColor: colors.white, borderColor: colors.violetTop },
  optionText: { fontSize: 22, color: colors.ink },
  radio: { width: 30, height: 30, borderRadius: 15, borderWidth: 3, borderColor: colors.toggleOff, alignItems: 'center', justifyContent: 'center' },
  radioSelected: { backgroundColor: colors.violetBottom, borderColor: colors.violetBottom },
  radioCheck: { fontSize: 16, lineHeight: 20, color: colors.white },
});
