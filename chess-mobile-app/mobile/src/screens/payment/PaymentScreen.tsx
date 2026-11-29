// ============================================================
// PaymentScreen - Payment and Top-up Processing Screen with SePay
// ============================================================

import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  SafeAreaView,
  ActivityIndicator,
  TextInput,
  Alert,
  Clipboard,
  Image,
  Modal,
  Linking,
} from 'react-native';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList } from '../../navigation/types';
import { COLORS as DARK_COLORS, LIGHT_COLORS } from '../../constants/arcane-colors';
import { SPACING, BORDER_RADIUS, FONT_SIZES, FONT_WEIGHTS } from '../../constants/theme';
import { useArcaneThemeStore } from '../../store/arcaneThemeStore';
import { usePlayerStore } from '../../store/playerStore';
import {
  DEFAULT_SEPAY_CONFIG,
  SePayConfig,
  checkSePayTransaction,
  generateSePayQrUrl,
  loadSePayConfig,
  saveSePayConfig,
} from '../../services/payment/sepayService';
import { apiService } from '../../services/api/apiService';
import {
  sendPaymentEmail,
  loadEmailConfig,
  saveEmailConfig,
  DEFAULT_EMAIL_CONFIG,
} from '../../services/email/emailNotificationService';

type PaymentScreenRouteProp = RouteProp<RootStackParamList, 'Payment'>;
type NavigationProp = NativeStackNavigationProp<RootStackParamList>;

const POPULAR_BANKS = [
  'MBBank',
  'Vietcombank',
  'Techcombank',
  'ACB',
  'TPBank',
  'VPBank',
  'BIDV',
  'VietinBank',
  'Agribank',
  'OCB',
];

export const PaymentScreen: React.FC = () => {
  const navigation = useNavigation<NavigationProp>();
  const route = useRoute<PaymentScreenRouteProp>();
  const isDark = useArcaneThemeStore(s => s.isDark);
  const colors = isDark ? DARK_COLORS : LIGHT_COLORS;

  const { profile, addGems } = usePlayerStore();

  const {
    packageName = 'Gói Kim Cương',
    gems = 100,
    bonusGems = 10,
    price = 20000,
  } = route.params || {};

  const totalGems = gems + bonusGems;

  const [selectedMethod] = useState<string>('sepay');
  const [orderCode] = useState(() => `ARC${Math.floor(100000 + Math.random() * 900000)}`);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);
  const [verifyStatus, setVerifyStatus] = useState<'checking' | 'success' | 'not_found'>('checking');
  const [verifyMessage, setVerifyMessage] = useState('');
  const [isSuccess, setIsSuccess] = useState(false);
  const [qrLoaded, setQrLoaded] = useState(false);

  // SePay Configuration State
  const [sepayConfig, setSepayConfig] = useState<SePayConfig>(DEFAULT_SEPAY_CONFIG);
  const [isConfigModalVisible, setIsConfigModalVisible] = useState(false);
  const [editBank, setEditBank] = useState(DEFAULT_SEPAY_CONFIG.bank);
  const [editAcc, setEditAcc] = useState(DEFAULT_SEPAY_CONFIG.accountNumber);
  const [editName, setEditName] = useState(DEFAULT_SEPAY_CONFIG.accountName);
  const [editApiKey, setEditApiKey] = useState('');
  const [editResendKey, setEditResendKey] = useState('');
  const [editRecipientEmail, setEditRecipientEmail] = useState(DEFAULT_EMAIL_CONFIG.recipientEmail);

  // Auto-polling state
  const [isAutoChecking, setIsAutoChecking] = useState(false);
  const pollTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Load SePay & Email config on mount
  useEffect(() => {
    loadSePayConfig().then(cfg => {
      setSepayConfig(cfg);
      setEditBank(cfg.bank);
      setEditAcc(cfg.accountNumber);
      setEditName(cfg.accountName);
      setEditApiKey(cfg.apiKey || '');
    });
    loadEmailConfig().then(cfg => {
      setEditResendKey(cfg.resendApiKey || '');
      setEditRecipientEmail(cfg.recipientEmail || DEFAULT_EMAIL_CONFIG.recipientEmail);
    });
  }, []);

  // Auto-check SePay transactions
  useEffect(() => {
    if (selectedMethod === 'sepay' && !isSuccess && !isVerifying) {
      pollTimerRef.current = setInterval(async () => {
        setIsAutoChecking(true);
        try {
          const res = await checkSePayTransaction({
            orderCode,
            expectedAmount: price,
            apiKey: sepayConfig.apiKey,
          });
          if (res.isPaid) {
            setIsVerifying(true);
            setVerifyStatus('success');
            setVerifyMessage('✅ Cổng SePay đã tự động nhận chuyển khoản thành công!');
            setTimeout(() => handleCompletePayment(), 1200);
          }
        } catch {
        } finally {
          setIsAutoChecking(false);
        }
      }, 5000);
    }

    return () => {
      if (pollTimerRef.current) clearInterval(pollTimerRef.current);
    };
  }, [selectedMethod, isSuccess, isVerifying, orderCode, price, sepayConfig.apiKey]);

  const sepayQrUrl = generateSePayQrUrl({
    bank: sepayConfig.bank,
    accountNumber: sepayConfig.accountNumber,
    amount: price,
    description: orderCode,
  });

  const copyToClipboard = (text: string, label: string) => {
    try {
      Clipboard.setString(text);
      Alert.alert('Đã sao chép', `Đã sao chép ${label}: ${text}`);
    } catch {
      Alert.alert('Thông báo', `${label}: ${text}`);
    }
  };

  const handleSaveConfig = async () => {
    const updated: SePayConfig = {
      bank: editBank.trim() || DEFAULT_SEPAY_CONFIG.bank,
      accountNumber: editAcc.trim() || DEFAULT_SEPAY_CONFIG.accountNumber,
      accountName: editName.trim() || DEFAULT_SEPAY_CONFIG.accountName,
      apiKey: editApiKey.trim(),
    };
    await saveSePayConfig(updated);
    setSepayConfig(updated);

    await saveEmailConfig({
      recipientEmail: editRecipientEmail.trim() || DEFAULT_EMAIL_CONFIG.recipientEmail,
      resendApiKey: editResendKey.trim(),
    });

    setIsConfigModalVisible(false);
    Alert.alert('Thành công', 'Đã lưu cấu hình tài khoản SePay và Email thông báo!');
  };

  const handleResetConfig = async () => {
    await saveSePayConfig(DEFAULT_SEPAY_CONFIG);
    await saveEmailConfig(DEFAULT_EMAIL_CONFIG);
    setSepayConfig(DEFAULT_SEPAY_CONFIG);
    setEditBank(DEFAULT_SEPAY_CONFIG.bank);
    setEditAcc(DEFAULT_SEPAY_CONFIG.accountNumber);
    setEditName(DEFAULT_SEPAY_CONFIG.accountName);
    setEditApiKey('');
    setEditResendKey('');
    setEditRecipientEmail(DEFAULT_EMAIL_CONFIG.recipientEmail);
    setIsConfigModalVisible(false);
    Alert.alert('Đã khôi phục', 'Đã khôi phục cấu hình mặc định!');
  };

  const handleManualCheckSePay = async () => {
    setIsVerifying(true);
    setVerifyStatus('checking');
    setVerifyMessage('Đang kết nối SePay kiểm tra biến động số dư...');

    try {
      const res = await checkSePayTransaction({
        orderCode,
        expectedAmount: price,
        apiKey: sepayConfig.apiKey,
      });

      if (res.isPaid) {
        setVerifyStatus('success');
        setVerifyMessage('✅ Đã nhận diện giao dịch SePay thành công! Đang cộng kim cương...');
        setTimeout(() => handleCompletePayment(), 1200);
      } else {
        setTimeout(() => {
          setVerifyStatus('not_found');
          setVerifyMessage(
            `Hệ thống chưa tìm thấy giao dịch chuyển khoản cho mã [${orderCode}] với số tiền ${price.toLocaleString('vi-VN')} đ.\n\nNếu bạn đã chuyển tiền, vui lòng đợi 10-30 giây để SePay đồng bộ từ ngân hàng.`
          );
        }, 1200);
      }
    } catch {
      setTimeout(() => {
        setVerifyStatus('not_found');
        setVerifyMessage(
          `Chưa tìm thấy giao dịch cho mã [${orderCode}]. Vui lòng quét mã QR chuyển khoản trước khi kiểm tra.`
        );
      }, 1200);
    }
  };

  const handleSimulatePayment = () => {
    setIsVerifying(true);
    setVerifyStatus('checking');
    setVerifyMessage('Mô phỏng thử nghiệm: Đang gửi tín hiệu SePay...');
    setTimeout(() => {
      setVerifyStatus('success');
      setVerifyMessage('⚡ Mô phỏng thành công! Đang cộng kim cương vào tài khoản...');
      setTimeout(() => handleCompletePayment(), 1200);
    }, 1500);
  };

  const handleCompletePayment = () => {
    if (pollTimerRef.current) clearInterval(pollTimerRef.current);
    addGems(totalGems);
    setIsVerifying(false);
    setIsSuccess(true);

    // Send email notification to panhhh0710@gmail.com
    sendPaymentEmail({
      orderCode,
      amount: price,
      gems: totalGems,
      username: profile?.username || 'Kỳ thủ',
      paymentMethod: 'SePay VietQR',
    }).then(res => {
      console.log('📧 Kết quả gửi email:', res.message);
    }).catch(err => {
      console.log('📧 Lỗi gửi email:', err);
    });
  };

  const handleConfirmPayment = () => {
    handleManualCheckSePay();
  };

  // Verifying payment - loading or result transition screen
  if (isVerifying) {
    const isChecking = verifyStatus === 'checking';
    const isSuccessVerify = verifyStatus === 'success';
    const isNotFound = verifyStatus === 'not_found';

    return (
      <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.backgroundDark }]}>
        <View style={styles.verifyingContainer}>
          <View style={[styles.verifyingCard, { backgroundColor: colors.backgroundCard, borderColor: colors.border }]}>
            {isChecking && (
              <ActivityIndicator size="large" color="#A855F7" style={styles.verifyingSpinner} />
            )}
            <Text style={styles.verifyingIcon}>
              {isSuccessVerify ? '✅' : isNotFound ? '⏳' : '🔍'}
            </Text>
            <Text style={[styles.verifyingTitle, { color: colors.textPrimary }]}>
              {isSuccessVerify
                ? 'Xác Nhận Thành Công!'
                : isNotFound
                ? 'Chưa Nhận Được Thanh Toán'
                : 'Đang Kiểm Tra Giao Dịch'}
            </Text>
            <Text style={[styles.verifyingSubtitle, { color: colors.textSecondary }]}>
              {verifyMessage}
            </Text>

            <View style={[styles.verifyingInfoBox, { backgroundColor: isDark ? 'rgba(168, 85, 247, 0.1)' : '#F3E8FF' }]}>
              <View style={styles.verifyingInfoRow}>
                <Text style={[styles.verifyingInfoLabel, { color: colors.textSecondary }]}>Mã giao dịch:</Text>
                <Text style={[styles.verifyingInfoValue, { color: colors.primary }]}>{orderCode}</Text>
              </View>
              <View style={styles.verifyingInfoRow}>
                <Text style={[styles.verifyingInfoLabel, { color: colors.textSecondary }]}>Số tiền:</Text>
                <Text style={[styles.verifyingInfoValue, { color: '#EF4444' }]}>{price.toLocaleString('vi-VN')} đ</Text>
              </View>
              <View style={styles.verifyingInfoRow}>
                <Text style={[styles.verifyingInfoLabel, { color: colors.textSecondary }]}>Kim cương:</Text>
                <Text style={[styles.verifyingInfoValue, { color: '#10B981' }]}>💎 +{totalGems.toLocaleString('vi-VN')}</Text>
              </View>
            </View>

            {isChecking && (
              <View style={[styles.verifyingProgressBar, { backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : '#E5E7EB' }]}>
                <View style={styles.verifyingProgressFill} />
              </View>
            )}

            {isSuccessVerify && (
              <View style={[styles.verifyingProgressBar, { backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : '#E5E7EB' }]}>
                <View style={[styles.verifyingProgressFill, styles.verifyingProgressDone]} />
              </View>
            )}

            {isNotFound ? (
              <View style={styles.verifyingActionCol}>
                <TouchableOpacity
                  style={[styles.primaryBtn, { backgroundColor: colors.primary }]}
                  onPress={() => setIsVerifying(false)}
                >
                  <Text style={styles.primaryBtnText}>← Quay lại quét mã QR</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.secondaryBtn, { borderColor: colors.border }]}
                  onPress={handleManualCheckSePay}
                >
                  <Text style={[styles.secondaryBtnText, { color: colors.textPrimary }]}>🔄 Thử kiểm tra lại</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <Text style={[styles.verifyingNote, { color: colors.textMuted }]}>
                Vui lòng không tắt ứng dụng trong quá trình xử lý...
              </Text>
            )}
          </View>
        </View>
      </SafeAreaView>
    );
  }

  if (isSuccess) {
    return (
      <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.backgroundDark }]}>
        <View style={styles.successContainer}>
          <View style={[styles.successCard, { backgroundColor: colors.backgroundCard, borderColor: colors.border }]}>
            <Text style={styles.successIcon}>🎉</Text>
            <View style={styles.sepaySuccessBadge}>
              <Text style={styles.sepaySuccessBadgeText}>⚡ SEPAY PAYMENT VERIFIED</Text>
            </View>
            <Text style={[styles.successTitle, { color: colors.textPrimary }]}>Thanh Toán Thành Công!</Text>
            <Text style={[styles.successSubtitle, { color: colors.textSecondary }]}>
              Giao dịch qua cổng SePay đã được hệ thống xác thực tự động.
            </Text>

            <View style={[styles.rewardBox, { backgroundColor: isDark ? 'rgba(168, 85, 247, 0.15)' : '#F3E8FF', borderColor: colors.primary }]}>
              <Text style={styles.rewardDiamondIcon}>💎</Text>
              <Text style={[styles.rewardAmount, { color: colors.textPrimary }]}>+{totalGems.toLocaleString('vi-VN')} Kim Cương</Text>
              <Text style={[styles.rewardDetail, { color: colors.textSecondary }]}>
                Đã cộng trực tiếp vào tài khoản {profile?.username || 'kỳ thủ'}
              </Text>
            </View>

            <View style={styles.currentBalanceRow}>
              <Text style={[styles.balanceLabel, { color: colors.textMuted }]}>Số dư hiện tại:</Text>
              <Text style={[styles.balanceValue, { color: colors.textPrimary }]}>💎 {(profile?.gems ?? 0).toLocaleString('vi-VN')} Kim Cương</Text>
            </View>

            <View style={styles.successActions}>
              <TouchableOpacity
                style={[styles.primaryBtn, { backgroundColor: colors.primary }]}
                onPress={() => navigation.navigate('MainTabs', { screen: 'Home' })}
                accessibilityRole="button"
              >
                <Text style={styles.primaryBtnText}>Về Trang Chủ</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.secondaryBtn, { borderColor: colors.border }]}
                onPress={() => navigation.navigate('MainTabs', { screen: 'Shop' })}
                accessibilityRole="button"
              >
                <Text style={[styles.secondaryBtnText, { color: colors.textPrimary }]}>Đến Cửa Hàng</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.backgroundDark }]}>
      {/* Header */}
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <TouchableOpacity
          style={[styles.backBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}
          onPress={() => navigation.goBack()}
          accessibilityRole="button"
          accessibilityLabel="Quay lại"
        >
          <Text style={[styles.backBtnText, { color: colors.textPrimary }]}>← Quay lại</Text>
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: colors.textPrimary }]}>Thanh Toán Nạp Kim Cương</Text>
        <TouchableOpacity
          style={[styles.configIconBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}
          onPress={() => setIsConfigModalVisible(true)}
          accessibilityRole="button"
          accessibilityLabel="Cài đặt SePay"
        >
          <Text style={styles.configIconText}>⚙️</Text>
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Order Summary */}
        <View style={[styles.card, { backgroundColor: colors.backgroundCard, borderColor: colors.border }]}>
          <Text style={[styles.sectionHeader, { color: colors.textPrimary }]}>📋 Thông Tin Đơn Hàng</Text>

          <View style={styles.orderRow}>
            <Text style={[styles.orderLabel, { color: colors.textSecondary }]}>Gói nạp:</Text>
            <Text style={[styles.orderValue, { color: colors.textPrimary }]}>{packageName}</Text>
          </View>

          <View style={styles.orderRow}>
            <Text style={[styles.orderLabel, { color: colors.textSecondary }]}>Nhận được:</Text>
            <View style={styles.gemTotalRow}>
              <Text style={styles.gemTotalValue}>+{totalGems.toLocaleString('vi-VN')}</Text>
              <Text style={styles.gemIcon}>💎</Text>
              {bonusGems > 0 && <Text style={styles.bonusTag}>(+{bonusGems} thưởng)</Text>}
            </View>
          </View>

          <View style={styles.orderRow}>
            <Text style={[styles.orderLabel, { color: colors.textSecondary }]}>Mã giao dịch:</Text>
            <Text style={[styles.orderCodeText, { color: colors.primary }]}>{orderCode}</Text>
          </View>

          <View style={[styles.divider, { backgroundColor: colors.border }]} />

          <View style={styles.orderRow}>
            <Text style={[styles.totalLabel, { color: colors.textPrimary }]}>Số tiền thanh toán:</Text>
            <Text style={styles.totalPrice}>{price.toLocaleString('vi-VN')} đ</Text>
          </View>
        </View>

        {/* SePay VietQR Payment Card */}
        <View style={[styles.card, { backgroundColor: colors.backgroundCard, borderColor: colors.border }]}>
          <View style={styles.methodDetailContainer}>
            <View style={styles.sepayHeaderRow}>
              <View style={styles.sepayTitleBlock}>
                <Text style={styles.sepayLogoText}>⚡ QUÉT MÃ VIETQR SEPAY</Text>
                <Text style={[styles.detailSubtitle, { color: colors.textSecondary }]}>
                  Liên kết tự động qua my.sepay.vn để duyệt chuyển khoản 24/7
                </Text>
              </View>
              <View style={styles.sepayHeaderButtons}>
                <TouchableOpacity
                  style={[styles.sepayConfigBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}
                  onPress={() => setIsConfigModalVisible(true)}
                >
                  <Text style={styles.sepayConfigBtnText}>🔗 my.sepay.vn</Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* SePay Real QR Image */}
            <View style={styles.qrContainer}>
              <View style={styles.qrBox}>
                <Text style={styles.qrBankLabel}>{sepayConfig.bank} · SEPAY VIETQR</Text>
                <Text style={styles.qrAmountLabel}>{price.toLocaleString('vi-VN')} VND</Text>
                
                <View style={styles.realQrWrapper}>
                  <Image
                    source={{ uri: sepayQrUrl }}
                    style={styles.sepayRealQrImage}
                    resizeMode="contain"
                    onLoad={() => setQrLoaded(true)}
                  />
                  {!qrLoaded && (
                    <View style={styles.qrLoadingPlaceholder}>
                      <ActivityIndicator color="#A855F7" size="large" />
                      <Text style={styles.qrLoadingText}>Đang tải mã SePay VietQR...</Text>
                    </View>
                  )}
                </View>

                <Text style={styles.qrMemoLabel}>Nội dung: {orderCode}</Text>
              </View>
            </View>

            {/* SePay Auto Checking Indicator */}
            <View style={[styles.sepayAutoCheckBar, { backgroundColor: isDark ? 'rgba(16, 185, 129, 0.1)' : '#ECFDF5' }]}>
              <ActivityIndicator size="small" color="#10B981" />
              <Text style={styles.sepayAutoCheckText}>
                {isAutoChecking
                  ? 'Đang kết nối SePay kiểm tra giao dịch...'
                  : 'Đang lắng nghe chuyển khoản từ SePay (Tự động duyệt 24/7)'}
              </Text>
            </View>

            {/* Bank Transfer Details with 1-tap Copy */}
            <View style={styles.bankInfoList}>
              <View style={styles.bankInfoItem}>
                <Text style={[styles.infoLabel, { color: colors.textSecondary }]}>Ngân hàng thụ hưởng:</Text>
                <Text style={[styles.infoValue, { color: colors.textPrimary }]}>{sepayConfig.bank}</Text>
              </View>

              <View style={styles.bankInfoItem}>
                <Text style={[styles.infoLabel, { color: colors.textSecondary }]}>Số tài khoản:</Text>
                <View style={styles.copyRow}>
                  <Text style={[styles.infoValueHighlight, { color: colors.primary }]}>{sepayConfig.accountNumber}</Text>
                  <TouchableOpacity
                    style={styles.copyBtn}
                    onPress={() => copyToClipboard(sepayConfig.accountNumber, 'Số tài khoản')}
                  >
                    <Text style={styles.copyBtnText}>Sao chép</Text>
                  </TouchableOpacity>
                </View>
              </View>

              <View style={styles.bankInfoItem}>
                <Text style={[styles.infoLabel, { color: colors.textSecondary }]}>Chủ tài khoản:</Text>
                <Text style={[styles.infoValue, { color: colors.textPrimary }]}>{sepayConfig.accountName}</Text>
              </View>

              <View style={styles.bankInfoItem}>
                <Text style={[styles.infoLabel, { color: colors.textSecondary }]}>Số tiền:</Text>
                <View style={styles.copyRow}>
                  <Text style={[styles.infoValueHighlight, { color: '#EF4444' }]}>{price.toLocaleString('vi-VN')} đ</Text>
                  <TouchableOpacity
                    style={styles.copyBtn}
                    onPress={() => copyToClipboard(String(price), 'Số tiền')}
                  >
                    <Text style={styles.copyBtnText}>Sao chép</Text>
                  </TouchableOpacity>
                </View>
              </View>

              <View style={styles.bankInfoItem}>
                <Text style={[styles.infoLabel, { color: colors.textSecondary }]}>Nội dung chuyển khoản:</Text>
                <View style={styles.copyRow}>
                  <Text style={[styles.infoValueHighlight, { color: colors.primary }]}>{orderCode}</Text>
                  <TouchableOpacity
                    style={styles.copyBtn}
                    onPress={() => copyToClipboard(orderCode, 'Nội dung chuyển tiền')}
                  >
                    <Text style={styles.copyBtnText}>Sao chép</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>

            <Text style={styles.sepayNoticeWarning}>
              ⚠️ Lưu ý: Vui lòng nhập chính xác mã nội dung [{orderCode}] để cổng SePay tự động cộng kim cương vào tài khoản.
            </Text>

            {/* SePay Instant Action Buttons */}
            <View style={styles.sepayActionRow}>
              <TouchableOpacity
                style={[styles.sepayCheckBtn, { borderColor: colors.primary }]}
                onPress={handleManualCheckSePay}
                disabled={isProcessing}
              >
                <Text style={[styles.sepayCheckBtnText, { color: colors.primary }]}>🔄 Kiểm tra giao dịch ngay</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.sepaySimulateBtn}
                onPress={handleSimulatePayment}
              >
                <Text style={styles.sepaySimulateBtnText}>⚡ Mô phỏng nạp SePay</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>

        {/* Action Button */}
        <TouchableOpacity
          style={[styles.confirmBtn, { backgroundColor: colors.primary }]}
          onPress={handleConfirmPayment}
          disabled={isProcessing}
          accessibilityRole="button"
          activeOpacity={0.8}
        >
          {isProcessing ? (
            <View style={styles.processingRow}>
              <ActivityIndicator color="#FFF" size="small" />
              <Text style={styles.confirmBtnText}>Đang xác thực qua SePay...</Text>
            </View>
          ) : (
            <Text style={styles.confirmBtnText}>
              Xác Nhận Đã Chuyển Khoản ({price.toLocaleString('vi-VN')} đ)
            </Text>
          )}
        </TouchableOpacity>

        <Text style={[styles.secureNote, { color: colors.textMuted }]}>
          🛡️ Hệ thống SePay bảo mật mã hóa SSL 256-bit. Kim cương được tự động cộng vào tài khoản sau khi nhận diện giao dịch.
        </Text>
      </ScrollView>

      {/* SePay Configuration Modal */}
      <Modal
        visible={isConfigModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setIsConfigModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, { backgroundColor: colors.backgroundCard, borderColor: colors.border }]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: colors.textPrimary }]}>🔗 Liên Kết Cổng my.sepay.vn</Text>
              <TouchableOpacity onPress={() => setIsConfigModalVisible(false)}>
                <Text style={styles.modalCloseText}>✕</Text>
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              {/* SePay Link Guide Box */}
              <View style={[styles.sepayGuideCard, { backgroundColor: isDark ? 'rgba(245, 158, 11, 0.12)' : '#FEF3C7', borderColor: '#F59E0B' }]}>
                <Text style={styles.sepayGuideTitle}>⚡ Hướng dẫn liên kết SePay tự động:</Text>
                <Text style={[styles.sepayGuideStep, { color: colors.textPrimary }]}>
                  1. Mở trang <Text style={styles.linkHighlight}>my.sepay.vn</Text> và đăng nhập tài khoản.
                </Text>
                <Text style={[styles.sepayGuideStep, { color: colors.textPrimary }]}>
                  2. Vào mục <Text style={styles.linkHighlight}>Tích hợp Web</Text> ➔ <Text style={styles.linkHighlight}>API Token</Text> ➔ Tạo & Sao chép mã Token.
                </Text>
                <Text style={[styles.sepayGuideStep, { color: colors.textPrimary }]}>
                  3. Dán Token vào ô <Text style={styles.linkHighlight}>SePay API Token</Text> bên dưới.
                </Text>
                <TouchableOpacity
                  style={styles.openSepayWebBtn}
                  onPress={() => Linking.openURL('https://my.sepay.vn/')}
                >
                  <Text style={styles.openSepayWebBtnText}>🌐 Mở trang my.sepay.vn ↗</Text>
                </TouchableOpacity>
              </View>

              <Text style={[styles.configFieldLabel, { color: colors.textSecondary }]}>
                🔑 SePay API Token (Lấy từ my.sepay.vn để tự động xác nhận):
              </Text>
              <TextInput
                style={[styles.input, { backgroundColor: colors.surface, borderColor: '#F59E0B', color: colors.textPrimary }]}
                value={editApiKey}
                onChangeText={setEditApiKey}
                placeholder="Dán mã API Token từ my.sepay.vn tại đây"
                placeholderTextColor={colors.textMuted}
                autoCapitalize="none"
              />

              <Text style={[styles.configFieldLabel, { color: colors.textSecondary }]}>Ngân hàng thụ hưởng:</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.bankChoiceScroll}>
                {POPULAR_BANKS.map(b => (
                  <TouchableOpacity
                    key={b}
                    style={[
                      styles.bankChoiceBtn,
                      {
                        backgroundColor: editBank === b ? colors.primary : colors.surface,
                        borderColor: editBank === b ? colors.primary : colors.border,
                      },
                    ]}
                    onPress={() => setEditBank(b)}
                  >
                    <Text style={[styles.bankChoiceText, { color: editBank === b ? '#FFF' : colors.textPrimary }]}>
                      {b}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>

              <Text style={[styles.configFieldLabel, { color: colors.textSecondary }]}>Số tài khoản ngân hàng:</Text>
              <TextInput
                style={[styles.input, { backgroundColor: colors.surface, borderColor: colors.border, color: colors.textPrimary }]}
                value={editAcc}
                onChangeText={setEditAcc}
                placeholder="Ví dụ: 0987654321"
                placeholderTextColor={colors.textMuted}
                keyboardType="numeric"
              />

              <Text style={[styles.configFieldLabel, { color: colors.textSecondary }]}>Tên chủ tài khoản:</Text>
              <TextInput
                style={[styles.input, { backgroundColor: colors.surface, borderColor: colors.border, color: colors.textPrimary }]}
                value={editName}
                onChangeText={setEditName}
                placeholder="Ví dụ: ARCANE CHESS VIETNAM"
                placeholderTextColor={colors.textMuted}
                autoCapitalize="characters"
              />

              {/* Email Notification Configuration */}
              <View style={[styles.divider, { backgroundColor: colors.border, marginVertical: 12 }]} />
              <Text style={[styles.configSectionHeader, { color: colors.textPrimary }]}>📧 Cấu Hình Email Nhận Thông Báo</Text>

              <Text style={[styles.configFieldLabel, { color: colors.textSecondary }]}>Email nhận thông báo:</Text>
              <TextInput
                style={[styles.input, { backgroundColor: colors.surface, borderColor: colors.border, color: colors.textPrimary }]}
                value={editRecipientEmail}
                onChangeText={setEditRecipientEmail}
                placeholder="panhhh0710@gmail.com"
                placeholderTextColor={colors.textMuted}
                keyboardType="email-address"
                autoCapitalize="none"
              />

              <Text style={[styles.configFieldLabel, { color: colors.textSecondary }]}>
                Resend API Key (Tùy chọn - để gửi email thực tế miễn phí qua resend.com):
              </Text>
              <TextInput
                style={[styles.input, { backgroundColor: colors.surface, borderColor: colors.border, color: colors.textPrimary }]}
                value={editResendKey}
                onChangeText={setEditResendKey}
                placeholder="re_xxxxxxxxxxxx"
                placeholderTextColor={colors.textMuted}
                autoCapitalize="none"
              />

              <View style={styles.modalActions}>
                <TouchableOpacity
                  style={[styles.modalSaveBtn, { backgroundColor: colors.primary }]}
                  onPress={handleSaveConfig}
                >
                  <Text style={styles.modalSaveBtnText}>💾 Lưu & Liên Kết SePay</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.modalResetBtn, { borderColor: colors.border }]}
                  onPress={handleResetConfig}
                >
                  <Text style={[styles.modalResetBtnText, { color: colors.textSecondary }]}>Khôi phục mặc định</Text>
                </TouchableOpacity>
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    borderBottomWidth: 1,
  },
  backBtn: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: BORDER_RADIUS.md,
    borderWidth: 1,
  },
  backBtnText: {
    fontSize: FONT_SIZES.sm,
    fontWeight: FONT_WEIGHTS.bold,
  },
  headerTitle: {
    fontSize: FONT_SIZES.md,
    fontWeight: FONT_WEIGHTS.bold,
    textAlign: 'center',
  },
  configIconBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  configIconText: {
    fontSize: 16,
  },
  scrollContent: {
    padding: SPACING.md,
    gap: SPACING.md,
    paddingBottom: SPACING.xxl,
  },
  card: {
    borderRadius: BORDER_RADIUS.lg,
    borderWidth: 1,
    padding: SPACING.md,
  },
  sectionHeader: {
    fontSize: FONT_SIZES.md,
    fontWeight: FONT_WEIGHTS.bold,
    marginBottom: SPACING.md,
  },
  orderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: SPACING.sm,
  },
  orderLabel: {
    fontSize: FONT_SIZES.sm,
  },
  orderValue: {
    fontSize: FONT_SIZES.sm,
    fontWeight: FONT_WEIGHTS.bold,
  },
  gemTotalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  gemTotalValue: {
    fontSize: FONT_SIZES.md,
    fontWeight: FONT_WEIGHTS.extrabold,
    color: '#A855F7',
  },
  gemIcon: {
    fontSize: 14,
  },
  bonusTag: {
    fontSize: 11,
    color: '#10B981',
    fontWeight: 'bold',
  },
  orderCodeText: {
    fontSize: FONT_SIZES.sm,
    fontWeight: FONT_WEIGHTS.bold,
    letterSpacing: 1,
  },
  divider: {
    height: 1,
    marginVertical: SPACING.sm,
  },
  totalLabel: {
    fontSize: FONT_SIZES.md,
    fontWeight: FONT_WEIGHTS.bold,
  },
  totalPrice: {
    fontSize: FONT_SIZES.lg,
    fontWeight: FONT_WEIGHTS.extrabold,
    color: '#EF4444',
  },
  methodItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: SPACING.md,
    borderRadius: BORDER_RADIUS.md,
    borderWidth: 1.5,
    marginBottom: SPACING.xs,
  },
  methodLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    flex: 1,
  },
  methodIcon: {
    fontSize: 24,
  },
  methodTextGroup: {
    flex: 1,
  },
  methodNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.xs,
  },
  methodName: {
    fontSize: FONT_SIZES.sm,
    fontWeight: FONT_WEIGHTS.bold,
  },
  methodBadge: {
    backgroundColor: '#10B981',
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 8,
  },
  sepayBadge: {
    backgroundColor: '#F59E0B',
  },
  methodBadgeText: {
    color: '#FFF',
    fontSize: 9,
    fontWeight: 'bold',
  },
  methodSubtitle: {
    fontSize: 11,
    marginTop: 2,
  },
  radioCircle: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    justifyContent: 'center',
    alignItems: 'center',
  },
  radioDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  methodDetailContainer: {
    paddingVertical: SPACING.xs,
  },
  sepayHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: SPACING.sm,
  },
  sepayTitleBlock: {
    flex: 1,
  },
  sepayLogoText: {
    fontSize: FONT_SIZES.md,
    fontWeight: '900',
    color: '#F59E0B',
    letterSpacing: 0.5,
  },
  sepayConfigBtn: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
  },
  sepayConfigBtnText: {
    fontSize: 11,
    fontWeight: 'bold',
  },
  detailTitle: {
    fontSize: FONT_SIZES.md,
    fontWeight: FONT_WEIGHTS.bold,
    marginBottom: 4,
  },
  detailSubtitle: {
    fontSize: FONT_SIZES.xs,
    lineHeight: 18,
    marginBottom: SPACING.sm,
  },
  qrContainer: {
    alignItems: 'center',
    marginVertical: SPACING.sm,
  },
  qrBox: {
    width: 250,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: SPACING.md,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#F59E0B',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 8,
  },
  realQrWrapper: {
    width: 200,
    height: 200,
    marginVertical: 6,
    justifyContent: 'center',
    alignItems: 'center',
  },
  sepayRealQrImage: {
    width: '100%',
    height: '100%',
  },
  qrLoadingPlaceholder: {
    position: 'absolute',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
  },
  qrLoadingText: {
    color: '#6B7280',
    fontSize: 11,
  },
  qrBankLabel: {
    color: '#002B66',
    fontWeight: 'bold',
    fontSize: 12,
    letterSpacing: 0.5,
  },
  qrAmountLabel: {
    color: '#EF4444',
    fontWeight: 'bold',
    fontSize: 14,
    marginVertical: 2,
  },
  qrMemoLabel: {
    color: '#475569',
    fontSize: 11,
    fontWeight: 'bold',
    marginTop: 2,
  },
  sepayAutoCheckBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    borderRadius: 8,
    marginVertical: SPACING.xs,
  },
  sepayAutoCheckText: {
    color: '#10B981',
    fontSize: 11,
    fontWeight: '600',
    flex: 1,
  },
  bankInfoList: {
    marginTop: SPACING.sm,
    gap: SPACING.xs,
  },
  bankInfoItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  infoLabel: {
    fontSize: FONT_SIZES.xs,
  },
  infoValue: {
    fontSize: FONT_SIZES.xs,
    fontWeight: FONT_WEIGHTS.bold,
  },
  infoValueHighlight: {
    fontSize: FONT_SIZES.sm,
    fontWeight: FONT_WEIGHTS.bold,
  },
  copyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.xs,
  },
  copyBtn: {
    backgroundColor: 'rgba(168, 85, 247, 0.15)',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#8F5ED6',
  },
  copyBtnText: {
    color: '#A855F7',
    fontSize: 11,
    fontWeight: 'bold',
  },
  sepayNoticeWarning: {
    fontSize: 11,
    color: '#F59E0B',
    lineHeight: 16,
    marginTop: SPACING.sm,
    fontWeight: '500',
  },
  sepayActionRow: {
    flexDirection: 'row',
    gap: SPACING.xs,
    marginTop: SPACING.md,
  },
  sepayCheckBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 8,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sepayCheckBtnText: {
    fontSize: 12,
    fontWeight: 'bold',
  },
  sepaySimulateBtn: {
    flex: 1,
    backgroundColor: '#10B981',
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sepaySimulateBtnText: {
    color: '#FFF',
    fontSize: 12,
    fontWeight: 'bold',
  },
  telcoSelector: {
    flexDirection: 'row',
    gap: SPACING.xs,
    marginBottom: SPACING.sm,
  },
  telcoBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: BORDER_RADIUS.md,
    borderWidth: 1,
    alignItems: 'center',
  },
  telcoBtnText: {
    fontSize: FONT_SIZES.xs,
    fontWeight: FONT_WEIGHTS.bold,
  },
  input: {
    borderWidth: 1,
    borderRadius: BORDER_RADIUS.md,
    paddingHorizontal: SPACING.md,
    paddingVertical: 10,
    fontSize: FONT_SIZES.sm,
    marginBottom: SPACING.xs,
  },
  confirmBtn: {
    paddingVertical: 14,
    borderRadius: BORDER_RADIUS.lg,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 6,
  },
  confirmBtnText: {
    color: '#FFFFFF',
    fontSize: FONT_SIZES.md,
    fontWeight: FONT_WEIGHTS.bold,
  },
  processingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  secureNote: {
    fontSize: 11,
    textAlign: 'center',
    lineHeight: 16,
  },
  successContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: SPACING.lg,
  },
  successCard: {
    width: '100%',
    maxWidth: 420,
    borderRadius: BORDER_RADIUS.xl,
    borderWidth: 1.5,
    padding: SPACING.xl,
    alignItems: 'center',
  },
  successIcon: {
    fontSize: 56,
    marginBottom: SPACING.xs,
  },
  sepaySuccessBadge: {
    backgroundColor: '#10B981',
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 12,
    marginBottom: SPACING.sm,
  },
  sepaySuccessBadgeText: {
    color: '#FFF',
    fontSize: 10,
    fontWeight: 'bold',
    letterSpacing: 0.5,
  },
  successTitle: {
    fontSize: FONT_SIZES.xl,
    fontWeight: FONT_WEIGHTS.extrabold,
    marginBottom: 6,
    textAlign: 'center',
  },
  successSubtitle: {
    fontSize: FONT_SIZES.xs,
    textAlign: 'center',
    marginBottom: SPACING.lg,
    lineHeight: 18,
  },
  rewardBox: {
    width: '100%',
    borderRadius: BORDER_RADIUS.lg,
    borderWidth: 1.5,
    padding: SPACING.md,
    alignItems: 'center',
    marginBottom: SPACING.md,
  },
  rewardDiamondIcon: {
    fontSize: 36,
    marginBottom: 4,
  },
  rewardAmount: {
    fontSize: FONT_SIZES.xl,
    fontWeight: FONT_WEIGHTS.extrabold,
    marginBottom: 2,
  },
  rewardDetail: {
    fontSize: FONT_SIZES.xs,
  },
  currentBalanceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: SPACING.lg,
  },
  balanceLabel: {
    fontSize: FONT_SIZES.xs,
  },
  balanceValue: {
    fontSize: FONT_SIZES.xs,
    fontWeight: FONT_WEIGHTS.bold,
  },
  successActions: {
    width: '100%',
    gap: SPACING.sm,
  },
  primaryBtn: {
    width: '100%',
    paddingVertical: 12,
    borderRadius: BORDER_RADIUS.md,
    alignItems: 'center',
  },
  primaryBtnText: {
    color: '#FFF',
    fontSize: FONT_SIZES.sm,
    fontWeight: FONT_WEIGHTS.bold,
  },
  secondaryBtn: {
    width: '100%',
    paddingVertical: 12,
    borderRadius: BORDER_RADIUS.md,
    borderWidth: 1,
    alignItems: 'center',
  },
  secondaryBtnText: {
    fontSize: FONT_SIZES.sm,
    fontWeight: FONT_WEIGHTS.semibold,
  },

  /* Modal Config Styles */
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: SPACING.md,
  },
  modalCard: {
    width: '100%',
    maxWidth: 440,
    maxHeight: '85%',
    borderRadius: 16,
    borderWidth: 1.5,
    padding: SPACING.lg,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.md,
    paddingBottom: SPACING.xs,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.08)',
  },
  modalTitle: {
    fontSize: FONT_SIZES.md,
    fontWeight: 'bold',
  },
  modalCloseText: {
    fontSize: 18,
    color: '#9CA3AF',
    fontWeight: 'bold',
  },
  configFieldLabel: {
    fontSize: 12,
    fontWeight: '600',
    marginTop: 8,
    marginBottom: 4,
  },
  configSectionHeader: {
    fontSize: 13,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  bankChoiceScroll: {
    marginBottom: SPACING.sm,
  },
  bankChoiceBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    marginRight: 6,
  },
  bankChoiceText: {
    fontSize: 11,
    fontWeight: 'bold',
  },
  modalActions: {
    gap: SPACING.sm,
    marginTop: SPACING.md,
  },
  modalSaveBtn: {
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  modalSaveBtnText: {
    color: '#FFF',
    fontWeight: 'bold',
    fontSize: 14,
  },
  modalResetBtn: {
    paddingVertical: 10,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
  },
  modalResetBtnText: {
    fontSize: 12,
    fontWeight: '600',
  },

  /* Verifying Loading Screen Styles */
  verifyingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: SPACING.lg,
  },
  verifyingCard: {
    width: '100%',
    maxWidth: 420,
    borderRadius: BORDER_RADIUS.xl,
    borderWidth: 1.5,
    padding: SPACING.xl,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 12,
    elevation: 10,
  },
  verifyingSpinner: {
    marginBottom: SPACING.md,
    transform: [{ scale: 1.3 }],
  },
  verifyingIcon: {
    fontSize: 44,
    marginBottom: SPACING.xs,
  },
  verifyingTitle: {
    fontSize: FONT_SIZES.lg,
    fontWeight: FONT_WEIGHTS.extrabold,
    marginBottom: 6,
    textAlign: 'center',
  },
  verifyingSubtitle: {
    fontSize: FONT_SIZES.sm,
    textAlign: 'center',
    marginBottom: SPACING.lg,
    lineHeight: 20,
    fontWeight: '500',
  },
  verifyingInfoBox: {
    width: '100%',
    borderRadius: BORDER_RADIUS.lg,
    padding: SPACING.md,
    marginBottom: SPACING.lg,
    gap: 8,
  },
  verifyingInfoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  verifyingInfoLabel: {
    fontSize: FONT_SIZES.xs,
  },
  verifyingInfoValue: {
    fontSize: FONT_SIZES.sm,
    fontWeight: FONT_WEIGHTS.bold,
  },
  verifyingProgressBar: {
    width: '100%',
    height: 6,
    borderRadius: 3,
    overflow: 'hidden',
    marginBottom: SPACING.md,
  },
  verifyingProgressFill: {
    width: '70%',
    height: '100%',
    backgroundColor: '#A855F7',
    borderRadius: 3,
  },
  verifyingProgressDone: {
    width: '100%',
    backgroundColor: '#10B981',
  },
  verifyingNote: {
    fontSize: 12,
    textAlign: 'center',
    fontStyle: 'italic',
  },
  verifyingActionCol: {
    width: '100%',
    gap: SPACING.sm,
    marginTop: SPACING.xs,
  },

  /* SePay Link & Guide Styles */
  sepayHeaderButtons: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  sepayGuideCard: {
    borderRadius: BORDER_RADIUS.md,
    borderWidth: 1,
    padding: SPACING.md,
    marginBottom: SPACING.md,
  },
  sepayGuideTitle: {
    fontSize: 13,
    fontWeight: 'bold',
    color: '#D97706',
    marginBottom: 6,
  },
  sepayGuideStep: {
    fontSize: 12,
    lineHeight: 18,
    marginBottom: 4,
  },
  linkHighlight: {
    fontWeight: 'bold',
    color: '#A855F7',
  },
  openSepayWebBtn: {
    marginTop: 8,
    backgroundColor: '#F59E0B',
    paddingVertical: 7,
    paddingHorizontal: 12,
    borderRadius: 6,
    alignSelf: 'flex-start',
  },
  openSepayWebBtnText: {
    color: '#FFF',
    fontSize: 12,
    fontWeight: 'bold',
  },
});
