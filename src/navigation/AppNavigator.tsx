import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import SetupScreen from '../screens/SetupScreen';
import TimerScreen from '../screens/TimerScreen';
import { SettingsScreen } from '../screens/SettingsScreen';
import { Player } from '../types';

if (__DEV__) {
  console.log('[AppNavigator] Module loaded successfully');
}

export type RootStackParamList = {
  Setup: undefined;
  Timer: {
    players: Player[];
    turnDuration: number;
    soundId: string;
  };
  Settings: undefined;
};

const Stack = createNativeStackNavigator<RootStackParamList>();

export const AppNavigator: React.FC = () => {
  if (__DEV__) {
    console.log('[AppNavigator] Rendering AppNavigator');
  }

  try {
    return (
      <Stack.Navigator
        initialRouteName="Setup"
        screenOptions={{
          headerShown: false,
        }}
      >
        <Stack.Screen name="Setup" component={SetupScreen} />
        <Stack.Screen name="Timer" component={TimerScreen} />
        <Stack.Screen name="Settings" component={SettingsScreen} />
      </Stack.Navigator>
    );
  } catch (error) {
    if (__DEV__) console.error('[AppNavigator] Error rendering navigator:', error);
    throw error;
  }
};
