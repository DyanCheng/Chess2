// ============================================================
// AppNavigator - Main navigation configuration
// ============================================================

import React, { useEffect, useState } from 'react';
import { NavigationContainer, NavigationProp, useNavigation } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { ActivityIndicator, Alert, View } from 'react-native';

// Import Screens
import { HomeScreen } from '../screens/home/HomeScreen';
import { GameScreen } from '../screens/game/GameScreen';
import { OnlineGameScreen } from '../screens/game/OnlineGameScreen';
import { MatchmakingScreen } from '../screens/game/MatchmakingScreen';
import { ShopScreen } from '../screens/shop/ShopScreen';
import { CardsScreen } from '../screens/cards/CardsScreen';
import { HistoryScreen } from '../screens/history/HistoryScreen';
import { SettingsScreen } from '../screens/settings/SettingsScreen';
import { ProfileScreen } from '../screens/profile/ProfileScreen';
import ModesScreen from '../screens/modes/ModesScreen';
import PuzzleScreen from '../screens/puzzle/PuzzleScreen';
import RankingScreen from '../screens/ranking/RankingScreen';
import { PaymentScreen } from '../screens/payment/PaymentScreen';
import { BOT_LEVELS } from '../constants/game';
import { COLORS as ARCANE_COLORS, LIGHT_COLORS } from '../constants/arcane-colors';
import { LoginScreen } from '../screens/auth/LoginScreen';
import { RegisterScreen } from '../screens/auth/RegisterScreen';
import { useAuthStore } from '../store/authStore';
import { useArcaneThemeStore } from '../store/arcaneThemeStore';
import { AppIcon, AppIconName } from '../components/common/AppIcon';
import { FONT_FAMILIES } from '../constants/theme';

import { RootStackParamList, MainTabParamList } from './types';

const Stack = createNativeStackNavigator<RootStackParamList>();
const Tab = createBottomTabNavigator<MainTabParamList>();

const TAB_ICONS: Partial<Record<keyof MainTabParamList, AppIconName>> = {
  Home: 'home',
  Modes: 'swords',
  Puzzle: 'puzzle',
  Shop: 'shop',
};

const navigateArcane = (
  navigation: NavigationProp<RootStackParamList>,
  target: string,
  params?: {
    queueType: 'RANKED' | 'CASUAL'; timeControlId: string; gameModeCode?: string;
  } | {
    gameId: string; color: 'w' | 'b'; opponentId: string; playerId: string;
  },
) => {
  switch (target) {
    case 'modes':
      navigation.navigate('MainTabs', { screen: 'Modes' });
      break;
    case 'puzzle':
      navigation.navigate('MainTabs', { screen: 'Puzzle' });
      break;
    case 'ranking':
      navigation.navigate('MainTabs', { screen: 'Ranking' });
      break;
    case 'shop':
      navigation.navigate('MainTabs', { screen: 'Shop' });
      break;
    case 'login':
      useAuthStore.getState().exitGuestMode();
      break;
    case 'matchmaking':
      if (!useAuthStore.getState().isAuthenticated) {
        const { isGuest, exitGuestMode } = useAuthStore.getState();
        Alert.alert(
          'Cần tài khoản để chơi PvP',
          'Bạn có thể tiếp tục chơi với bot ở chế độ khách hoặc đăng nhập để tìm đối thủ.',
          isGuest
            ? [
                { text: 'Để sau', style: 'cancel' },
                { text: 'Đăng nhập', onPress: exitGuestMode },
              ]
            : [{ text: 'Đóng', style: 'cancel' }],
        );
        break;
      }
      navigation.navigate('Matchmaking', 'queueType' in (params ?? {}) ? params as {
        queueType: 'RANKED' | 'CASUAL'; timeControlId: string; gameModeCode?: string;
      } : {
        queueType: 'CASUAL',
        timeControlId: 'blitz',
        gameModeCode: 'STANDARD',
      });
      break;
    case 'room-game':
      if (params && 'gameId' in params) navigation.navigate('GamePvP', params);
      break;
    case 'local-game':
      navigation.navigate('GameLocal');
      break;
    case 'bot':
      navigation.navigate('GamePvE', { botId: BOT_LEVELS[0].id });
      break;
    default:
      if (target.startsWith('bot:')) {
        const index = Number(target.slice(4)) - 1;
        navigation.navigate('GamePvE', { botId: BOT_LEVELS[index]?.id ?? BOT_LEVELS[0].id });
        break;
      }
      navigation.navigate('MainTabs', { screen: 'Home' });
      break;
  }
};

const ArcaneModesRoute = () => {
  const navigation = useNavigation<NavigationProp<RootStackParamList>>();
  return <ModesScreen onNavigate={(target, params) => navigateArcane(navigation, target, params)} />;
};

const MainTabs = () => {
  const isDark = useArcaneThemeStore(state => state.isDark);
  const tabColors = isDark ? ARCANE_COLORS : LIGHT_COLORS;

  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarStyle: {
          backgroundColor: tabColors.tabBarBg,
          borderTopColor: tabColors.border,
          height: 66,
          paddingBottom: 9,
          paddingTop: 7,
        },
        tabBarHideOnKeyboard: true,
        tabBarLabelStyle: { fontFamily: FONT_FAMILIES.semibold, fontSize: 11 },
        tabBarActiveTintColor: tabColors.tabBarActive,
        tabBarInactiveTintColor: tabColors.tabBarInactive,
        tabBarIcon: ({ color }) => {
          const icon = TAB_ICONS[route.name] ?? 'home';
          return <AppIcon name={icon} size={21} color={color} strokeWidth={2} />;
        },
      })}
    >
      <Tab.Screen name="Home" component={HomeScreen} options={{ title: 'Trang chủ' }} />
      <Tab.Screen name="Modes" component={ArcaneModesRoute} options={{ title: 'Chơi' }} />
      <Tab.Screen name="Puzzle" component={PuzzleScreen} options={{ title: 'Giải đố' }} />
      <Tab.Screen name="Shop" component={ShopScreen} options={{ title: 'Cửa hàng' }} />
      <Tab.Screen
        name="Payment"
        component={PaymentScreen}
        options={{ tabBarButton: () => null, tabBarItemStyle: { display: 'none' } }}
      />
      <Tab.Screen
        name="Ranking"
        component={RankingScreen}
        options={{ tabBarButton: () => null, tabBarItemStyle: { display: 'none' } }}
      />
      <Tab.Screen
        name="Cards"
        component={CardsScreen}
        options={{ tabBarButton: () => null, tabBarItemStyle: { display: 'none' } }}
      />
      <Tab.Screen
        name="History"
        component={HistoryScreen}
        options={{ tabBarButton: () => null, tabBarItemStyle: { display: 'none' } }}
      />
      <Tab.Screen
        name="Profile"
        component={ProfileScreen}
        options={{ tabBarButton: () => null, tabBarItemStyle: { display: 'none' } }}
      />
      <Tab.Screen
        name="Settings"
        component={SettingsScreen}
        options={{ tabBarButton: () => null, tabBarItemStyle: { display: 'none' } }}
      />
    </Tab.Navigator>
  );
};

export const AppNavigator = () => {
  const isAuthenticated = useAuthStore(state => state.isAuthenticated);
  const isGuest = useAuthStore(state => state.isGuest);
  const isHydrated = useAuthStore(state => state.isHydrated);
  const isDark = useArcaneThemeStore(state => state.isDark);
  const [isThemeHydrated, setIsThemeHydrated] = useState(
    useArcaneThemeStore.persist.hasHydrated(),
  );
  useEffect(() => {
    if (useArcaneThemeStore.persist.hasHydrated()) {
      setIsThemeHydrated(true);
      return;
    }

    return useArcaneThemeStore.persist.onFinishHydration(() => setIsThemeHydrated(true));
  }, []);
  const screenBackground = isDark ? ARCANE_COLORS.background : LIGHT_COLORS.background;
  const canPlay = isAuthenticated || isGuest;

  if (!isHydrated || !isThemeHydrated) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: screenBackground }}>
        <ActivityIndicator color={isDark ? ARCANE_COLORS.primary : LIGHT_COLORS.primary} />
      </View>
    );
  }

  return (
    <NavigationContainer>
      <Stack.Navigator
        key={canPlay ? 'game' : 'auth'}
        initialRouteName={canPlay ? 'MainTabs' : 'Login'}
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: screenBackground },
        }}
      >
        {canPlay ? (
          <>
            <Stack.Screen name="MainTabs" component={MainTabs} />
            {isAuthenticated && (
              <>
                <Stack.Screen name="GamePvP" component={OnlineGameScreen} />
                <Stack.Screen
                  name="Matchmaking"
                  component={MatchmakingScreen}
                  options={{ presentation: 'modal' }}
                />
              </>
            )}
            <Stack.Screen name="GamePvE" component={GameScreen} />
            <Stack.Screen name="GameLocal" component={GameScreen} />
          </>
        ) : (
          <>
            <Stack.Screen name="Login" component={LoginScreen} />
            <Stack.Screen name="Register" component={RegisterScreen} />
          </>
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
};
