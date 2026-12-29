import React, { useState } from 'react';
import { StyleSheet, View, type NativeSyntheticEvent, type ViewProps } from 'react-native';
import { requireNativeView, requireOptionalNativeModule } from 'expo';
import { FoldContext, type FoldState } from './FoldContext';

type FoldEvent = NativeSyntheticEvent<{
  status: FoldState['status'];
  x?: number | null;
  y?: number | null;
  width?: number | null;
  height?: number | null;
}>;

// Missing in builds made before the module existed, and on Android.
const NativeFold = requireOptionalNativeModule('DuoFold')
  ? requireNativeView<ViewProps & { onFoldChange: (e: FoldEvent) => void }>('DuoFold')
  : null;

export function FoldProvider({ children }: { children: React.ReactNode }) {
  const [fold, setFold] = useState<FoldState>({ status: 'none', frame: null });
  return (
    <FoldContext.Provider value={fold}>
      <View style={styles.fill}>
        {children}
        {NativeFold && (
          <NativeFold
            pointerEvents="none"
            style={StyleSheet.absoluteFill}
            onFoldChange={({ nativeEvent: e }) =>
              setFold({
                status: e.status,
                frame: e.x == null ? null : { x: e.x, y: e.y ?? 0, width: e.width ?? 0, height: e.height ?? 0 },
              })
            }
          />
        )}
      </View>
    </FoldContext.Provider>
  );
}

const styles = StyleSheet.create({ fill: { flex: 1 } });
