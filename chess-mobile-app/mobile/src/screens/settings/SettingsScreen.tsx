import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import { AppIcon } from '../../components/common/AppIcon';
import { ThemeToggleButton } from '../../components/common/ThemeToggleButton';
import { COLORS as DARK_COLORS, LIGHT_COLORS } from '../../constants/arcane-colors';
import { BORDER_RADIUS, FONT_SIZES, FONT_WEIGHTS, SPACING } from '../../constants/theme';
import { MainTabParamList } from '../../navigation/types';
import { serverConfig } from '../../services/serverConfig';
import { useArcaneThemeStore } from '../../store/arcaneThemeStore';
import { useAuthStore } from '../../store/authStore';

type SettingsNavigation = BottomTabNavigationProp<MainTabParamList, 'Settings'>;
type ConnectionState = 'idle' | 'checking' | 'success' | 'error';

export const SettingsScreen: React.FC = () => {
  const navigation = useNavigation<SettingsNavigation>();
  const isDark = useArcaneThemeStore(state => state.isDark);
  const colors = isDark ? DARK_COLORS : LIGHT_COLORS;
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const [serverUrl, setServerUrl] = useState('');
  const [connectionState, setConnectionState] = useState<ConnectionState>('idle');
  const [message, setMessage] = useState('Chỉ thay đổi địa chỉ này khi chạy backend trong mạng LAN hoặc môi trường riêng.');

  useEffect(() => {
    serverConfig.getUrl()
      .then(setServerUrl)
      .catch(() => {
        setConnectionState('error');
        setMessage('Không đọc được cấu hình máy chủ đã lưu.');
      });
  }, []);

  const saveAndCheck = async () => {
    setConnectionState('checking');
    setMessage('Đang kiểm tra kết nối…');
    try {
      await serverConfig.setUrl(serverUrl);
      const url = await serverConfig.getUrl();
      if (!url) {
        setConnectionState('idle');
        setMessage('Đã tắt máy chủ online. Chế độ chơi với máy vẫn hoạt động.');
        return;
      }
      const response = await fetch(`${url}/health`);
      if (!response.ok) throw new Error(`Máy chủ trả về HTTP ${response.status}.`);
      setConnectionState('success');
      setMessage('Kết nối thành công. PvP và đồng bộ tài khoản đã sẵn sàng.');
      await useAuthStore.getState().hydrate();
    } catch (reason) {
      setConnectionState('error');
      setMessage(reason instanceof Error ? reason.message : 'Không kết nối được máy chủ.');
    }
  };

  const statusColor = connectionState === 'success'
    ? colors.accentGreen
    : connectionState === 'error' ? colors.accentRed : colors.textMuted;

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.header}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Quay về trang chủ"
            onPress={() => navigation.navigate('Home')}
            style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}
          >
            <AppIcon name="back" size={22} color={colors.textPrimary} />
          </Pressable>
          <Text style={styles.title}>Cài đặt</Text>
          <ThemeToggleButton />
        </View>

        <View style={styles.section}>
          <View style={styles.sectionHeading}>
            <AppIcon name="wifi" size={23} color={colors.primary} />
            <View style={styles.headingCopy}>
              <Text style={styles.sectionTitle}>Máy chủ trò chơi</Text>
              <Text style={styles.sectionDescription}>Dùng cho đăng nhập, PvP và dữ liệu Supabase.</Text>
            </View>
          </View>

          <Text style={styles.label}>Địa chỉ backend</Text>
          <TextInput
            accessibilityLabel="Địa chỉ backend"
            style={styles.input}
            value={serverUrl}
            onChangeText={setServerUrl}
            placeholder="https://arcane-chess-backend-preview.onrender.com"
            placeholderTextColor={colors.textMuted}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
          />

          <View style={styles.statusRow}>
            {connectionState === 'checking' ? (
              <ActivityIndicator size="small" color={colors.primary} />
            ) : (
              <View style={[styles.statusDot, { backgroundColor: statusColor }]} />
            )}
            <Text style={[styles.statusText, connectionState === 'error' && styles.errorText]}>{message}</Text>
          </View>

          <Pressable
            accessibilityRole="button"
            accessibilityState={{ disabled: connectionState === 'checking' }}
            disabled={connectionState === 'checking'}
            onPress={() => { void saveAndCheck(); }}
            style={({ pressed }) => [styles.saveButton, pressed && styles.pressed, connectionState === 'checking' && styles.disabled]}
          >
            <Text style={styles.saveButtonText}>Lưu và kiểm tra</Text>
          </Pressable>
        </View>

        <View style={styles.infoRow}>
          <AppIcon name="shield" size={20} color={colors.accent} />
          <Text style={styles.infoText}>
            Secret Supabase và SePay chỉ nằm trên backend; ứng dụng không lưu các khóa đặc quyền.
          </Text>
        </View>

        <Text style={styles.version}>Arcane Chess · Phiên bản 1.0.0</Text>
      </ScrollView>
    </SafeAreaView>
  );
};

const makeStyles = (COLORS: typeof DARK_COLORS) => StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: COLORS.background },
  content: { flexGrow: 1, padding: SPACING.lg, paddingBottom: SPACING.xxxl, gap: SPACING.xxl },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  iconButton: {
    width: 44, height: 44, borderRadius: 22, backgroundColor: COLORS.backgroundCard,
    alignItems: 'center', justifyContent: 'center',
  },
  title: { color: COLORS.textPrimary, fontSize: FONT_SIZES.xxl, fontWeight: FONT_WEIGHTS.extrabold },
  section: { backgroundColor: COLORS.backgroundCard, borderRadius: BORDER_RADIUS.lg, padding: SPACING.lg, gap: SPACING.md },
  sectionHeading: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md, marginBottom: SPACING.xs },
  headingCopy: { flex: 1, gap: 3 },
  sectionTitle: { color: COLORS.textPrimary, fontSize: FONT_SIZES.lg, fontWeight: FONT_WEIGHTS.bold },
  sectionDescription: { color: COLORS.textMuted, fontSize: FONT_SIZES.sm, lineHeight: 19 },
  label: { color: COLORS.textSecondary, fontSize: FONT_SIZES.sm, fontWeight: FONT_WEIGHTS.semibold },
  input: {
    minHeight: 50, backgroundColor: COLORS.surface, color: COLORS.textPrimary,
    borderRadius: BORDER_RADIUS.md, paddingHorizontal: SPACING.md, fontSize: FONT_SIZES.md,
  },
  statusRow: { minHeight: 42, flexDirection: 'row', alignItems: 'center', gap: SPACING.sm },
  statusDot: { width: 8, height: 8, borderRadius: 4 },
  statusText: { flex: 1, color: COLORS.textSecondary, fontSize: FONT_SIZES.sm, lineHeight: 19 },
  errorText: { color: COLORS.accentRed },
  saveButton: {
    minHeight: 50, borderRadius: BORDER_RADIUS.md, backgroundColor: COLORS.primary,
    alignItems: 'center', justifyContent: 'center',
  },
  saveButtonText: { color: COLORS.backgroundDark, fontSize: FONT_SIZES.md, fontWeight: FONT_WEIGHTS.extrabold },
  disabled: { opacity: 0.55 },
  infoRow: {
    flexDirection: 'row', alignItems: 'flex-start', gap: SPACING.md,
    padding: SPACING.md, borderRadius: BORDER_RADIUS.md, backgroundColor: COLORS.accent + '12',
  },
  infoText: { flex: 1, color: COLORS.textSecondary, fontSize: FONT_SIZES.sm, lineHeight: 20 },
  version: { marginTop: 'auto', textAlign: 'center', color: COLORS.textMuted, fontSize: FONT_SIZES.xs },
  pressed: { opacity: 0.72, transform: [{ scale: 0.985 }] },
});
