import React, { useEffect } from 'react';
import {
  useFonts,
  Baloo2_500Medium,
  Baloo2_600SemiBold,
  Baloo2_700Bold,
  Baloo2_800ExtraBold,
} from '@expo-google-fonts/baloo-2';
import { NavigationContainer } from '@react-navigation/native';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AppNavigator } from './src/navigation/AppNavigator';
import { FoldProvider } from './src/providers/FoldProvider';
import { ErrorBoundary } from './src/components/ErrorBoundary';
import { useSessionTracking } from './src/hooks/useSessionTracking';
import { SkyBackground } from './src/components/ui';

function AppContent() {
  const { incrementSessionCount } = useSessionTracking();

  useEffect(() => {
    incrementSessionCount();
  }, []);

  return (
    <NavigationContainer>
      <AppNavigator />
      <StatusBar style="auto" />
    </NavigationContainer>
  );
}

export default function App() {
  if (__DEV__) console.log('[App] ========== App Initialization ==========');

  const [fontsLoaded, fontError] = useFonts({
    Baloo2_500Medium,
    Baloo2_600SemiBold,
    Baloo2_700Bold,
    Baloo2_800ExtraBold,
  });

  // Hold on a plain sky screen until Baloo 2 is ready (falls through on error
  // so the app still opens with the system font).
  if (!fontsLoaded && !fontError) {
    return <SkyBackground />;
  }

  return (
    <SafeAreaProvider>
      <ErrorBoundary>
        <FoldProvider>
          <GestureHandlerRootView style={{ flex: 1 }}>
            <AppContent />
          </GestureHandlerRootView>
        </FoldProvider>
      </ErrorBoundary>
    </SafeAreaProvider>
  );
}
