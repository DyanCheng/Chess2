import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, TextInput, StyleSheet, Switch, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { GradientButton } from '../../components/common/GradientButton';
import { serverConfig } from '../../services/serverConfig';
import { useAuthStore } from '../../store/authStore';
import { useAppTheme } from '../../hooks/useAppTheme';
import { ThemeToggleButton } from '../../components/common/ThemeToggleButton';

export const SettingsScreen = () => {
  const { legacyColors: COLORS } = useAppTheme();
  const styles = useMemo(() => makeStyles(COLORS), [COLORS]);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [notificationsEnabled, setNotificationsEnabled] = useState(true);
  const [serverUrl, setServerUrl] = useState('');
  const [serverStatus, setServerStatus] = useState('Chơi với bot không cần máy chủ.');
  const [databaseStatus, setDatabaseStatus] = useState('');

  useEffect(() => {
    serverConfig.getUrl().then(setServerUrl).catch(() => setServerStatus('Không đọc được cấu hình máy chủ.'));
  }, []);

  const saveServer = async () => {
    try {
      await serverConfig.setUrl(serverUrl);
      const url = await serverConfig.getUrl();
      if (!url) {
        setServerStatus('Đã tắt máy chủ online. Bạn vẫn có thể chơi với bot.');
        return;
      }
      const response = await fetch(`${url}/health`);
      setServerStatus(response.ok ? 'Đã kết nối máy chủ. Có thể tìm trận PvP.' : `Máy chủ trả về HTTP ${response.status}.`);
      if (response.ok) await useAuthStore.getState().hydrate();
    } catch (reason) {
      setServerStatus(reason instanceof Error ? reason.message : 'Không kết nối được máy chủ.');
    }
  };

  const checkDatabase = async () => {
    try {
      const url = await serverConfig.getUrl();
      if (!url) {
        setDatabaseStatus('Lưu địa chỉ backend trước khi kiểm tra Supabase.');
        return;
      }
      const response = await fetch(`${url}/health/database`);
      setDatabaseStatus(response.ok ? 'Backend đã kết nối Supabase.' : 'Supabase chưa sẵn sàng trên backend.');
    } catch {
      setDatabaseStatus('Không liên lạc được backend để kiểm tra Supabase.');
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
      <View style={styles.header}><Text style={styles.title}>Cài Đặt</Text><ThemeToggleButton /></View>
      <Text style={styles.settingLabel}>Máy chủ PvP trên cùng mạng Wi-Fi</Text>
      <TextInput style={styles.input} value={serverUrl} onChangeText={setServerUrl}
        placeholder="http://192.168.1.10:8081" placeholderTextColor={COLORS.textMuted}
        autoCapitalize="none" autoCorrect={false} keyboardType="url" />
      <GradientButton title="Lưu và kiểm tra kết nối" onPress={saveServer} size="small" />
      <Text style={styles.hint}>{serverStatus}</Text>
      <GradientButton title="Kiểm tra Supabase" onPress={() => { void checkDatabase(); }} size="small" />
      {!!databaseStatus && <Text style={styles.hint}>{databaseStatus}</Text>}
      
      <View style={styles.settingItem}>
        <Text style={styles.settingLabel}>Âm thanh</Text>
        <Switch
          value={soundEnabled}
          onValueChange={setSoundEnabled}
          trackColor={{ false: COLORS.surfaceBorder, true: COLORS.primary }}
          thumbColor={'white'}
        />
      </View>
      
      <View style={styles.settingItem}>
        <Text style={styles.settingLabel}>Thông báo</Text>
        <Switch
          value={notificationsEnabled}
          onValueChange={setNotificationsEnabled}
          trackColor={{ false: COLORS.surfaceBorder, true: COLORS.primary }}
          thumbColor={'white'}
        />
      </View>
      
      <View style={styles.versionContainer}>
        <Text style={styles.versionText}>Phiên bản 1.0.0</Text>
      </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const makeStyles = (COLORS: ReturnType<typeof useAppTheme>["legacyColors"]) => StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: COLORS.bgDark },
  container: { flexGrow: 1, padding: 20, paddingTop: 20, gap: 8 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
    marginBottom: 30,
  },
  settingItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: COLORS.bgCard,
    padding: 15,
    borderRadius: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: COLORS.surfaceBorder,
  },
  settingLabel: {
    color: COLORS.textPrimary,
    fontSize: 16,
  },
  input: { backgroundColor: COLORS.bgCard, color: COLORS.textPrimary, borderWidth: 1,
    borderColor: COLORS.surfaceBorder, borderRadius: 10, padding: 12, marginBottom: 12 },
  hint: { color: COLORS.textMuted, marginVertical: 14 },
  versionContainer: {
    marginTop: 'auto',
    alignItems: 'center',
    paddingBottom: 20,
  },
  versionText: {
    color: COLORS.textMuted,
    fontSize: 12,
  }
});
