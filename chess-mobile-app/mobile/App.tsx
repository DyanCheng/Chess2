import React, { useEffect } from 'react';
import { ActivityIndicator, StatusBar, StyleSheet, Text, View } from 'react-native';
import { useFonts } from 'expo-font';
import { AppNavigator } from './src/navigation/AppNavigator';
import { admobService } from './src/services/ads/admobService';
import { useAuthStore } from './src/store/authStore';
import { FONT_FAMILIES } from './src/constants/theme';

const App = () => {
  const [fontsLoaded, fontError] = useFonts({
    [FONT_FAMILIES.display]: require('@expo-google-fonts/fraunces/700Bold/Fraunces_700Bold.ttf'),
    [FONT_FAMILIES.body]: require('@expo-google-fonts/manrope/400Regular/Manrope_400Regular.ttf'),
    [FONT_FAMILIES.medium]: require('@expo-google-fonts/manrope/500Medium/Manrope_500Medium.ttf'),
    [FONT_FAMILIES.semibold]: require('@expo-google-fonts/manrope/600SemiBold/Manrope_600SemiBold.ttf'),
    [FONT_FAMILIES.bold]: require('@expo-google-fonts/manrope/700Bold/Manrope_700Bold.ttf'),
  });

  useEffect(() => {
    void useAuthStore.getState().hydrate();
    void admobService.initialize();
  }, []);

  const fontsReady = fontsLoaded || Boolean(fontError);
  if (!fontsReady) {
    return (
      <View style={styles.loading}>
        <Text style={styles.loadingMark}>A</Text>
        <ActivityIndicator size="small" color="#FFB347" />
      </View>
    );
  }

  return (
    <>
      <StatusBar barStyle="light-content" backgroundColor="#0F0A1A" />
      <AppNavigator />
    </>
  );
};

const styles = StyleSheet.create({
  loading: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
    backgroundColor: '#0D0D14',
  },
  loadingMark: {
    color: '#FFB347',
    fontFamily: FONT_FAMILIES.display,
    fontSize: 38,
  },
});

export default App;
