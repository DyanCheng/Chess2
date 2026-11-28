// ============================================================
// AppNavigator - Main navigation configuration
// ============================================================

import React, { useEffect, useState } from 'react';
import { NavigationContainer, NavigationProp, useNavigation } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { ActivityIndicator, Alert, Text, View } from 'react-native';

// Import Screens
import { HomeScreen } from '../screens/home/HomeScreen';
import { GameScreen } from '../screens/game/GameScreen';
import { OnlineGameScreen } from '../screens/game/OnlineGameScreen';
import { MatchmakingScreen } from '../screens/game/MatchmakingScreen';
import { FriendRoomScreen } from '../screens/game/FriendRoomScreen';
import { MistakeAnalysisScreen } from '../screens/analysis/MistakeAnalysisScreen';
import { EndgameScreen } from '../screens/endgames/EndgameScreen';
import { ShopScreen } from '../screens/shop/ShopScreen';
import { CardsScreen } from '../screens/cards/CardsScreen';
import { HistoryScreen } from '../screens/history/HistoryScreen';
import { SettingsScreen } from '../screens/settings/SettingsScreen';
import { ProfileScreen } from '../screens/profile/ProfileScreen';
import { AdminScreen } from '../screens/admin/AdminScreen';
import ModesScreen from '../screens/modes/ModesScreen';
import PuzzleScreen from '../screens/puzzle/PuzzleScreen';
import RankingScreen from '../screens/ranking/RankingScreen';
import { BOT_LEVELS } from '../constants/game';
import { COLORS as ARCANE_COLORS, LIGHT_COLORS } from '../constants/arcane-colors';
import { LoginScreen } from '../screens/auth/LoginScreen';
import { RegisterScreen } from '../screens/auth/RegisterScreen';
import { useAuthStore } from '../store/authStore';
import { useArcaneThemeStore } from '../store/arcaneThemeStore';
import { AppIcon, AppIconName } from '../components/common/AppIcon';

import { RootStackParamList, MainTabParamList } from './types';

const Stack = createNativeStackNavigator<RootStackParamList>();
const Tab = createBottomTabNavigator<MainTabParamList>();
const TAB_ICONS: Record<keyof MainTabParamList, AppIconName> = {
  Home: 'home', Modes: 'modes', Puzzle: 'puzzle', Ranking: 'trophy', Shop: 'shop',
  Cards: 'cards', History: 'history', Profile: 'profile', Settings: 'settings',
};

const navigateArcane = async (
  navigation: NavigationProp<RootStackParamList>,
  target: string,
  params?: {
    queueType: 'RANKED' | 'CASUAL';
    timeControlId: string;
    gameModeCode?: string;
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
      navigation.navigate('Matchmaking', params ?? {
        queueType: 'CASUAL',
        timeControlId: 'blitz',
        gameModeCode: 'STANDARD',
      });
      break;
    case 'friend-room':
      if (useAuthStore.getState().isAuthenticated) {
        navigation.navigate('FriendRoom');
      } else {
        const { isGuest, exitGuestMode } = useAuthStore.getState();
        Alert.alert('Cần đăng nhập', 'Đăng nhập để chơi cùng bạn bè.', isGuest
          ? [{ text: 'Để sau', style: 'cancel' }, { text: 'Đăng nhập', onPress: exitGuestMode }]
          : [{ text: 'Đóng', style: 'cancel' }]);
      }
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
  return <ModesScreen onNavigate={(target, params) => { void navigateArcane(navigation, target, params); }} />;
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
          height: 60,
          paddingBottom: 8,
        },
        tabBarActiveTintColor: tabColors.tabBarActive,
        tabBarInactiveTintColor: tabColors.tabBarInactive,
        tabBarIcon: ({ color, focused }) => <AppIcon name={TAB_ICONS[route.name]} size={focused ? 21 : 19} color={color} strokeWidth={focused ? 2.1 : 1.7} />,
      })}
    >
      <Tab.Screen name="Home" component={HomeScreen} options={{ title: 'Trang chủ' }} />
      <Tab.Screen name="Modes" component={ArcaneModesRoute} options={{ title: 'Chế độ' }} />
      <Tab.Screen name="Puzzle" component={PuzzleScreen} options={{ title: 'Giải đố' }} />
      <Tab.Screen name="Ranking" component={RankingScreen} options={{ title: 'Xếp hạng' }} />
      <Tab.Screen name="Shop" component={ShopScreen} options={{ title: 'Cửa hàng' }} />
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
  const isAdmin = useAuthStore(state => state.isAdmin);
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
  const initialRoute = isAdmin ? 'Admin' : canPlay ? 'MainTabs' : 'Login';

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
        key={isAdmin ? 'admin' : canPlay ? 'game' : 'auth'}
        initialRouteName={initialRoute}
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
                <Stack.Screen name="FriendRoom" component={FriendRoomScreen} />
                <Stack.Screen name="GamePvP" component={OnlineGameScreen} />
                <Stack.Screen
                  name="Matchmaking"
                  component={MatchmakingScreen}
                  options={{ presentation: 'modal' }}
                />
                <Stack.Screen name="MistakeAnalysis" component={MistakeAnalysisScreen} />
                <Stack.Screen name="Admin" component={AdminScreen} />
              </>
            )}
            <Stack.Screen name="Endgame" component={EndgameScreen} />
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
