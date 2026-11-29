import React, { useEffect } from 'react';
import {
  Platform,
  StatusBar,
  Text,
  TextInput,
  Alert,
} from 'react-native';
import { useFonts } from 'expo-font';
import { AppNavigator } from './src/navigation/AppNavigator';
import { useAuthStore } from './src/store/authStore';
import { ErrorBoundary } from './src/components/common/ErrorBoundary';

const MINECRAFT_FONT = 'MinecraftUniform-Regular';

// Web Alert polyfill: React Native Web does not implement Alert.alert
if (Platform.OS === 'web') {
  Alert.alert = (title?: string, message?: string, buttons?: any[]) => {
    const text = [title, message].filter(Boolean).join('\n');
    if (!buttons || buttons.length === 0) {
      if (typeof window !== 'undefined') window.alert(text);
      return;
    }
    if (buttons.length === 1) {
      if (typeof window !== 'undefined') window.alert(text);
      buttons[0]?.onPress?.();
      return;
    }
    const cancelBtn = buttons.find(b => b.style === 'cancel');
    const actionBtn = buttons.find(b => b.style !== 'cancel') || buttons[0];
    const ok = typeof window !== 'undefined' ? window.confirm(text) : true;
    if (ok) {
      actionBtn?.onPress?.();
    } else {
      cancelBtn?.onPress?.();
    }
  };
}

// 1. Web: Apply global CSS style for Minecraft font cleanly
if (Platform.OS === 'web' && typeof document !== 'undefined') {
  const fontStyleId = 'minecraft-global-font-style';
  if (!document.getElementById(fontStyleId)) {
    const style = document.createElement('style');
    style.id = fontStyleId;
    style.textContent = `
      * {
        font-family: 'MinecraftUniform-Regular', 'Minecraft-Regular', monospace !important;
      }
      input, textarea, select, button {
        font-family: 'MinecraftUniform-Regular', 'Minecraft-Regular', monospace !important;
      }
    `;
    document.head.appendChild(style);
  }
}

// 2. React Native (Android / iOS): Safe defaultProps without touching element tree
try {
  if ((Text as any).defaultProps == null) {
    (Text as any).defaultProps = {};
  }
  (Text as any).defaultProps.style = { fontFamily: MINECRAFT_FONT };

  if ((TextInput as any).defaultProps == null) {
    (TextInput as any).defaultProps = {};
  }
  (TextInput as any).defaultProps.style = { fontFamily: MINECRAFT_FONT };
} catch {
  // Graceful fallback
}

const App = () => {
  const [fontsLoaded] = useFonts({
    'Minecraft-Regular': require('./src/assets/fonts/Minecraft-Regular.ttf'),
    'Minecraft-Bold': require('./src/assets/fonts/Minecraft-Bold.ttf'),
    'MinecraftUniform-Regular': require('./src/assets/fonts/MinecraftUniform-Regular.ttf'),
    'MinecraftUniform-Bold': require('./src/assets/fonts/MinecraftUniform-Bold.ttf'),
  });

  useEffect(() => {
    void useAuthStore.getState().hydrate();
  }, []);

  return (
    <ErrorBoundary>
      <StatusBar barStyle="light-content" backgroundColor="#0F0A1A" />
      <AppNavigator />
    </ErrorBoundary>
  );
};

export default App;
