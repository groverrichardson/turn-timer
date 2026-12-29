import React, { Component, ReactNode } from 'react';
import { View, StyleSheet } from 'react-native';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';
import { SkyBackground, CandyButton, BText } from './ui';
import { colors } from '../constants/theme';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
}

export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(_: Error): State {
    return { hasError: true };
  }

  handleReset = () => {
    this.setState({ hasError: false });
  };

  render() {
    if (this.state.hasError) {
      return (
        <SafeAreaInsetsContext.Consumer>{(insets) => (
        <SkyBackground style={[styles.container, { paddingLeft: 32 + (insets?.left ?? 0), paddingRight: 32 + (insets?.right ?? 0) }]} testID="error-boundary">
          <View style={styles.face}>
            <View style={styles.ring} />
            <View style={styles.eyes}>
              <View style={styles.eye} />
              <View style={styles.eye} />
            </View>
            <View style={styles.frown} />
          </View>
          <BText weight="extrabold" style={styles.title}>Something went wrong</BText>
          <BText weight="medium" style={styles.subtitle}>The app ran into an issue. Please try again.</BText>
          <CandyButton variant="violet" onPress={this.handleReset} accessibilityRole="button" testID="error-boundary-retry">
            <BText weight="extrabold" style={styles.buttonText}>Try Again</BText>
          </CandyButton>
        </SkyBackground>
        )}</SafeAreaInsetsContext.Consumer>
      );
    }
    return this.props.children;
  }
}

const FACE = 128;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 32,
  },
  face: {
    width: FACE,
    height: FACE,
    borderRadius: FACE / 2,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 32,
  },
  ring: {
    position: 'absolute',
    width: FACE + 16,
    height: FACE + 16,
    borderRadius: (FACE + 16) / 2,
    borderWidth: 7,
    borderColor: 'transparent',
    borderTopColor: colors.violetTop,
    borderRightColor: colors.violetTop,
    transform: [{ rotate: '-10deg' }],
  },
  eyes: { flexDirection: 'row', gap: 30, marginTop: -8 },
  eye: { width: 13, height: 13, borderRadius: 7, backgroundColor: colors.ink },
  frown: {
    width: 34,
    height: 17,
    marginTop: 14,
    borderTopLeftRadius: 17,
    borderTopRightRadius: 17,
    borderWidth: 4,
    borderBottomWidth: 0,
    borderColor: colors.ink,
  },
  title: { fontSize: 34, lineHeight: 40, textAlign: 'center', marginBottom: 8 },
  subtitle: { fontSize: 19, lineHeight: 26, textAlign: 'center', color: colors.soft, marginBottom: 32, maxWidth: 320 },
  buttonText: { fontSize: 21, color: colors.white },
});
