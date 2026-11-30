import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import { COLORS as DARK_COLORS, LIGHT_COLORS } from '../../constants/arcane-colors';
import { BORDER_RADIUS, FONT_SIZES, FONT_WEIGHTS, SPACING } from '../../constants/theme';
import { MainTabParamList } from '../../navigation/types';
import { apiService, SepayOrder, SepayPackage } from '../../services/api/apiService';
import { useArcaneThemeStore } from '../../store/arcaneThemeStore';
import { usePlayerStore } from '../../store/playerStore';

type Props = BottomTabScreenProps<MainTabParamList, 'Payment'>;

const formatVnd = (amount: number) => `${amount.toLocaleString('vi-VN')} đ`;

export const PaymentScreen: React.FC<Props> = ({ navigation }) => {
  const isDark = useArcaneThemeStore(state => state.isDark);
  const colors = isDark ? DARK_COLORS : LIGHT_COLORS;
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const setCurrency = usePlayerStore(state => state.setCurrency);
  const [packages, setPackages] = useState<SepayPackage[]>([]);
  const [selectedId, setSelectedId] = useState('');
  const [order, setOrder] = useState<SepayOrder | null>(null);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');

  const loadPackages = useCallback(async () => {
    setLoading(true);
    const result = await apiService.getSepayPackages();
    if (!result.data) {
      setMessage(result.error || 'Không tải được gói nạp SePay.');
      setLoading(false);
      return;
    }
    setPackages(result.data.packages);
    setSelectedId(result.data.packages[0]?.id || '');
    setMessage('Giá và số gem được xác nhận bởi máy chủ.');
    setLoading(false);
  }, []);

  useEffect(() => {
    void loadPackages();
  }, [loadPackages]);

  const refreshOrder = useCallback(async (current: SepayOrder, showError = false) => {
    const result = await apiService.getSepayOrder(current.orderCode);
    if (!result.data) {
      if (showError) Alert.alert('Chưa kiểm tra được', result.error || 'Hãy thử lại sau.');
      return;
    }
    setOrder(previous => ({ ...previous, ...result.data }));
    if (result.data.status === 'COMPLETED') {
      const wallet = await apiService.getWallet();
      if (wallet.data) setCurrency(wallet.data.gold, wallet.data.gems);
      setMessage(`Đã thanh toán và cộng ${result.data.gems} gem vào tài khoản.`);
    } else if (result.data.status === 'EXPIRED') {
      setMessage('Đơn đã hết hạn. Hãy tạo đơn mới trước khi chuyển khoản.');
    } else {
      setMessage('Đang chờ SePay xác nhận giao dịch...');
    }
  }, [setCurrency]);

  useEffect(() => {
    if (!order || order.status !== 'PENDING') return;
    const timer = setInterval(() => void refreshOrder(order), 5_000);
    return () => clearInterval(timer);
  }, [order, refreshOrder]);

  const createOrder = async () => {
    if (!selectedId) return;
    setLoading(true);
    const result = await apiService.createSepayOrder(selectedId);
    setLoading(false);
    if (!result.data) {
      Alert.alert('Không tạo được đơn', result.error || 'Hãy kiểm tra cấu hình SePay trên backend.');
      return;
    }
    setOrder(result.data);
    setMessage('Chuyển đúng số tiền và giữ nguyên nội dung chuyển khoản bên dưới.');
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.header}>
        <Pressable onPress={() => navigation.goBack()} style={styles.backButton}>
          <Text style={styles.backText}>‹</Text>
        </Pressable>
        <Text style={styles.title}>Nạp gem qua SePay</Text>
        <View style={styles.headerSpacer} />
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.notice}>{message}</Text>
        {loading && <ActivityIndicator color={colors.primary} size="large" />}

        {!order && packages.map(item => (
          <Pressable
            key={item.id}
            onPress={() => setSelectedId(item.id)}
            style={[styles.packageCard, selectedId === item.id && styles.packageSelected]}
          >
            <View>
              <Text style={styles.packageName}>{item.name}</Text>
              <Text style={styles.packageGems}>💎 {item.gems.toLocaleString('vi-VN')} gem</Text>
            </View>
            <Text style={styles.packagePrice}>{formatVnd(item.priceVnd)}</Text>
          </Pressable>
        ))}

        {!order && !loading && (
          <Pressable style={styles.primaryButton} onPress={() => void createOrder()}>
            <Text style={styles.primaryButtonText}>Tạo mã thanh toán</Text>
          </Pressable>
        )}

        {order && (
          <View style={styles.orderCard}>
            <View style={styles.statusRow}>
              <Text style={styles.orderTitle}>Đơn {order.orderCode}</Text>
              <Text style={[
                styles.status,
                order.status === 'COMPLETED' && styles.statusSuccess,
                order.status === 'EXPIRED' && styles.statusError,
              ]}>{order.status}</Text>
            </View>

            {order.qrUrl && order.status === 'PENDING' && (
              <Image source={{ uri: order.qrUrl }} style={styles.qr} resizeMode="contain" />
            )}
            <Text style={styles.label}>Số tiền</Text>
            <Text style={styles.value}>{formatVnd(order.amountVnd)}</Text>
            <Text style={styles.label}>Nội dung chuyển khoản</Text>
            <Text selectable style={styles.code}>{order.orderCode}</Text>
            {order.bank && (
              <>
                <Text style={styles.label}>Tài khoản nhận</Text>
                <Text selectable style={styles.value}>{order.bank.code} · {order.bank.accountNumber}</Text>
                {order.bank.accountName && <Text style={styles.secondary}>{order.bank.accountName}</Text>}
              </>
            )}
            <Text style={styles.secondary}>Hết hạn: {new Date(order.expiresAt).toLocaleString('vi-VN')}</Text>

            {order.status === 'PENDING' && (
              <Pressable style={styles.secondaryButton} onPress={() => void refreshOrder(order, true)}>
                <Text style={styles.secondaryButtonText}>Tôi đã chuyển khoản · Kiểm tra</Text>
              </Pressable>
            )}
            {order.status !== 'PENDING' && (
              <Pressable style={styles.primaryButton} onPress={() => setOrder(null)}>
                <Text style={styles.primaryButtonText}>Tạo đơn mới</Text>
              </Pressable>
            )}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
};

const makeStyles = (COLORS: typeof DARK_COLORS) => StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: COLORS.background },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    padding: SPACING.md, borderBottomWidth: 1, borderBottomColor: COLORS.border,
  },
  backButton: { width: 42, height: 42, alignItems: 'center', justifyContent: 'center' },
  backText: { color: COLORS.textPrimary, fontSize: 38, lineHeight: 40 },
  title: { color: COLORS.textPrimary, fontSize: FONT_SIZES.xl, fontWeight: FONT_WEIGHTS.bold },
  headerSpacer: { width: 42 },
  content: { padding: SPACING.lg, gap: SPACING.md, paddingBottom: SPACING.xxxl },
  notice: { color: COLORS.textSecondary, textAlign: 'center', lineHeight: 20 },
  packageCard: {
    backgroundColor: COLORS.backgroundCard, borderWidth: 1, borderColor: COLORS.border,
    borderRadius: BORDER_RADIUS.lg, padding: SPACING.lg, flexDirection: 'row',
    alignItems: 'center', justifyContent: 'space-between',
  },
  packageSelected: { borderColor: COLORS.primary, borderWidth: 2 },
  packageName: { color: COLORS.textPrimary, fontSize: FONT_SIZES.lg, fontWeight: FONT_WEIGHTS.bold },
  packageGems: { color: COLORS.accent, marginTop: SPACING.xs },
  packagePrice: { color: COLORS.primary, fontSize: FONT_SIZES.lg, fontWeight: FONT_WEIGHTS.bold },
  primaryButton: {
    backgroundColor: COLORS.primary, borderRadius: BORDER_RADIUS.lg,
    padding: SPACING.md, alignItems: 'center', marginTop: SPACING.sm,
  },
  primaryButtonText: { color: '#17120A', fontSize: FONT_SIZES.md, fontWeight: FONT_WEIGHTS.bold },
  orderCard: {
    backgroundColor: COLORS.backgroundCard, borderWidth: 1, borderColor: COLORS.border,
    borderRadius: BORDER_RADIUS.lg, padding: SPACING.lg, gap: SPACING.sm,
  },
  statusRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  orderTitle: { color: COLORS.textPrimary, fontWeight: FONT_WEIGHTS.bold },
  status: { color: COLORS.primary, fontSize: FONT_SIZES.sm, fontWeight: FONT_WEIGHTS.bold },
  statusSuccess: { color: COLORS.accentGreen },
  statusError: { color: COLORS.accentRed },
  qr: { width: 260, height: 260, alignSelf: 'center', backgroundColor: '#FFFFFF', borderRadius: 12 },
  label: { color: COLORS.textMuted, fontSize: FONT_SIZES.sm, marginTop: SPACING.xs },
  value: { color: COLORS.textPrimary, fontSize: FONT_SIZES.lg, fontWeight: FONT_WEIGHTS.bold },
  code: {
    color: COLORS.accent, fontSize: FONT_SIZES.xl, fontWeight: FONT_WEIGHTS.bold,
    textAlign: 'center', padding: SPACING.md, backgroundColor: COLORS.surface, borderRadius: 10,
  },
  secondary: { color: COLORS.textSecondary },
  secondaryButton: {
    borderWidth: 1, borderColor: COLORS.primary, borderRadius: BORDER_RADIUS.lg,
    padding: SPACING.md, alignItems: 'center', marginTop: SPACING.md,
  },
  secondaryButtonText: { color: COLORS.primary, fontWeight: FONT_WEIGHTS.bold },
});
