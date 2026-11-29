import React, { useMemo, useState, useEffect } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { COLORS as DARK_COLORS, LIGHT_COLORS } from '../../constants/arcane-colors';
import { useArcaneThemeStore } from '../../store/arcaneThemeStore';
import { useAuthStore } from '../../store/authStore';
import { supabaseAuth } from '../../services/supabaseAuth';
import { RootStackParamList } from '../../navigation/types';

type Palette = {
  background: string;
  panel: string;
  input: string;
  border: string;
  gold: string;
  goldDark: string;
  cyan: string;
  cream: string;
  muted: string;
  white: string;
  error: string;
  success: string;
};

const getPalette = (isDark: boolean): Palette => {
  const palette = isDark ? DARK_COLORS : LIGHT_COLORS;
  return {
    background: palette.background,
    panel: palette.backgroundCard,
    input: isDark ? palette.backgroundDark : palette.surface,
    border: palette.border,
    gold: palette.primary,
    goldDark: isDark ? '#8E5100' : '#713F12',
    cyan: isDark ? palette.accent : palette.accentBlue,
    cream: palette.textPrimary,
    muted: palette.textMuted,
    white: palette.textPrimary,
    error: palette.accentRed,
    success: palette.accentGreen,
  };
};

export const ForgotPasswordScreen: React.FC = () => {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const route = useRoute<RouteProp<RootStackParamList, 'ForgotPassword'>>();
  const isDark = useArcaneThemeStore(state => state.isDark);
  const toggleTheme = useArcaneThemeStore(state => state.toggleTheme);
  const enterGuestMode = useAuthStore(state => state.enterGuestMode);

  const colors = useMemo(() => getPalette(isDark), [isDark]);
  const styles = useMemo(() => makeStyles(colors), [colors]);

  const [step, setStep] = useState<'request' | 'verify'>('request');
  const [email, setEmail] = useState('');
  const [otpToken, setOtpToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const [countdown, setCountdown] = useState(0);

  useEffect(() => {
    if (route.params?.email) {
      setEmail(route.params.email);
    }
  }, [route.params?.email]);

  useEffect(() => {
    let timer: NodeJS.Timeout;
    if (countdown > 0) {
      timer = setTimeout(() => setCountdown(countdown - 1), 1000);
    }
    return () => clearTimeout(timer);
  }, [countdown]);

  const validateEmail = (val: string) => {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val.trim());
  };

  const handleRequestReset = async () => {
    setErrorMessage(null);
    setSuccessMessage(null);
    const cleanEmail = email.trim();

    if (!cleanEmail) {
      setErrorMessage('Vui lòng nhập địa chỉ email của bạn.');
      return;
    }

    if (!validateEmail(cleanEmail)) {
      setErrorMessage('Địa chỉ email không hợp lệ (ví dụ: tenban@gmail.com).');
      return;
    }

    setIsLoading(true);
    try {
      await supabaseAuth.resetPasswordForEmail(cleanEmail);
      setSuccessMessage(
        `Đã gửi yêu cầu khôi phục tới ${cleanEmail}. Vui lòng kiểm tra hòm thư đến hoặc thư rác (Spam).`
      );
      setStep('verify');
      setCountdown(60);
    } catch (err: any) {
      // If server or Supabase returns error
      const message = err?.message || 'Không thể gửi email khôi phục. Vui lòng thử lại sau.';
      setErrorMessage(message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleResend = async () => {
    if (countdown > 0 || isLoading) return;
    await handleRequestReset();
  };

  const handleResetPasswordWithOtp = async () => {
    setErrorMessage(null);
    setSuccessMessage(null);

    const cleanOtp = otpToken.trim();
    if (!cleanOtp) {
      setErrorMessage('Vui lòng nhập mã xác nhận (OTP) từ email.');
      return;
    }

    if (!newPassword || newPassword.length < 8) {
      setErrorMessage('Mật khẩu mới phải có ít nhất 8 ký tự.');
      return;
    }

    if (newPassword !== confirmPassword) {
      setErrorMessage('Mật khẩu xác nhận không trùng khớp.');
      return;
    }

    setIsLoading(true);
    try {
      await supabaseAuth.verifyOtpAndResetPassword(email.trim(), cleanOtp, newPassword);
      Alert.alert(
        'Đổi mật khẩu thành công',
        'Mật khẩu của bạn đã được cập nhật. Bạn có thể đăng nhập ngay bây giờ!',
        [
          {
            text: 'Đăng nhập ngay',
            onPress: () => navigation.navigate('Login'),
          },
        ]
      );
    } catch (err: any) {
      setErrorMessage(err?.message || 'Xác thực mã thất bại hoặc mã đã hết hạn.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />

      {/* Top bar */}
      <View style={styles.topBar}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => navigation.goBack()}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <Text style={styles.backButtonText}>← Quay lại</Text>
        </TouchableOpacity>

        <View style={styles.topBarActions}>
          <View style={styles.serverInfo}>
            <View style={styles.statusDot} />
            <Text style={styles.serverName}>ARCANE</Text>
          </View>

          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Đổi giao diện sáng tối"
            style={styles.themeButton}
            onPress={toggleTheme}
          >
            <Text style={styles.themeButtonText}>{isDark ? '☀' : '🌙'}</Text>
          </TouchableOpacity>
        </View>
      </View>

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.keyboardArea}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Logo & Branding */}
          <View style={styles.branding}>
            <View style={styles.logoFrame}>
              <Image
                source={require('../../assets/images/arcane-chess-logo.png')}
                style={styles.logo}
                resizeMode="cover"
              />
            </View>
            <Text style={styles.brandTitle}>KHÔI PHỤC MẬT KHẨU</Text>
            <Text style={styles.tagline}>HỆ THỐNG BẢO MẬT ĐẠI KIỆN TƯỚNG</Text>
          </View>

          {/* Form Card */}
          <View style={styles.formCard}>
            {step === 'request' ? (
              <>
                <View style={styles.cardHeader}>
                  <Text style={styles.cardIcon}>🔑</Text>
                  <Text style={styles.cardTitle}>Quên mật khẩu?</Text>
                  <Text style={styles.cardSubtitle}>
                    Đừng lo lắng! Hãy nhập địa chỉ email đã đăng ký. Chúng tôi sẽ gửi hướng dẫn và mã đặt lại mật khẩu cho bạn.
                  </Text>
                </View>

                {errorMessage && (
                  <View style={styles.errorBox}>
                    <Text style={styles.errorText}>⚠️  {errorMessage}</Text>
                  </View>
                )}

                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>ĐỊA CHỈ EMAIL</Text>
                  <View style={styles.inputContainer}>
                    <TextInput
                      style={styles.textInput}
                      value={email}
                      onChangeText={(t) => {
                        setEmail(t);
                        setErrorMessage(null);
                      }}
                      placeholder="vidu@gmail.com"
                      placeholderTextColor={colors.muted}
                      keyboardType="email-address"
                      autoCapitalize="none"
                      autoCorrect={false}
                      returnKeyType="done"
                      onSubmitEditing={handleRequestReset}
                    />
                  </View>
                </View>

                <TouchableOpacity
                  accessibilityRole="button"
                  disabled={isLoading}
                  style={[styles.submitButton, isLoading && styles.submitButtonDisabled]}
                  onPress={handleRequestReset}
                >
                  {isLoading ? (
                    <ActivityIndicator color={colors.goldDark} />
                  ) : (
                    <Text style={styles.submitButtonText}>✉  GỬI YÊU CẦU KHÔI PHỤC</Text>
                  )}
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.switchStepBtn}
                  onPress={() => {
                    setErrorMessage(null);
                    setStep('verify');
                  }}
                >
                  <Text style={styles.switchStepText}>Đã có mã xác nhận OTP? Nhập mã tại đây  →</Text>
                </TouchableOpacity>
              </>
            ) : (
              <>
                <View style={styles.cardHeader}>
                  <Text style={styles.cardIcon}>🛡️</Text>
                  <Text style={styles.cardTitle}>Xác nhận & Đặt mật khẩu mới</Text>
                  <Text style={styles.cardSubtitle}>
                    Nhập mã xác nhận (OTP) đã được gửi đến email <Text style={styles.highlightEmail}>{email || 'của bạn'}</Text> cùng mật khẩu mới.
                  </Text>
                </View>

                {successMessage && (
                  <View style={styles.successBox}>
                    <Text style={styles.successText}>✓  {successMessage}</Text>
                  </View>
                )}

                {errorMessage && (
                  <View style={styles.errorBox}>
                    <Text style={styles.errorText}>⚠️  {errorMessage}</Text>
                  </View>
                )}

                {/* OTP Input */}
                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>MÃ XÁC NHẬN (OTP)</Text>
                  <View style={styles.inputContainer}>
                    <TextInput
                      style={styles.textInput}
                      value={otpToken}
                      onChangeText={(t) => {
                        setOtpToken(t);
                        setErrorMessage(null);
                      }}
                      placeholder="Nhập mã 6 chữ số từ email"
                      placeholderTextColor={colors.muted}
                      keyboardType="number-pad"
                      autoCapitalize="none"
                    />
                  </View>
                </View>

                {/* New Password Input */}
                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>MẬT KHẨU MỚI (TỐI THIỂU 8 KÝ TỰ)</Text>
                  <View style={styles.inputContainer}>
                    <TextInput
                      style={styles.textInput}
                      value={newPassword}
                      onChangeText={(t) => {
                        setNewPassword(t);
                        setErrorMessage(null);
                      }}
                      placeholder="Nhập mật khẩu mới"
                      placeholderTextColor={colors.muted}
                      secureTextEntry={!showPassword}
                      autoCapitalize="none"
                    />
                    <TouchableOpacity
                      hitSlop={8}
                      onPress={() => setShowPassword(!showPassword)}
                    >
                      <Text style={styles.visibilityIcon}>{showPassword ? '◉' : '◎'}</Text>
                    </TouchableOpacity>
                  </View>
                </View>

                {/* Confirm New Password Input */}
                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>XÁC NHẬN MẬT KHẨU MỚI</Text>
                  <View style={styles.inputContainer}>
                    <TextInput
                      style={styles.textInput}
                      value={confirmPassword}
                      onChangeText={(t) => {
                        setConfirmPassword(t);
                        setErrorMessage(null);
                      }}
                      placeholder="Nhập lại mật khẩu mới"
                      placeholderTextColor={colors.muted}
                      secureTextEntry={!showPassword}
                      autoCapitalize="none"
                      returnKeyType="go"
                      onSubmitEditing={handleResetPasswordWithOtp}
                    />
                  </View>
                </View>

                <TouchableOpacity
                  accessibilityRole="button"
                  disabled={isLoading}
                  style={[styles.submitButton, isLoading && styles.submitButtonDisabled]}
                  onPress={handleResetPasswordWithOtp}
                >
                  {isLoading ? (
                    <ActivityIndicator color={colors.goldDark} />
                  ) : (
                    <Text style={styles.submitButtonText}>⚔  CẬP NHẬT MẬT KHẨU</Text>
                  )}
                </TouchableOpacity>

                <View style={styles.resendRow}>
                  <TouchableOpacity
                    disabled={countdown > 0 || isLoading}
                    onPress={handleResend}
                  >
                    <Text style={[styles.resendText, countdown > 0 && styles.resendDisabled]}>
                      {countdown > 0 ? `Gửi lại mã sau (${countdown}s)` : 'Chưa nhận được mã? Gửi lại'}
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    onPress={() => {
                      setErrorMessage(null);
                      setSuccessMessage(null);
                      setStep('request');
                    }}
                  >
                    <Text style={styles.changeEmailText}>Đổi email</Text>
                  </TouchableOpacity>
                </View>
              </>
            )}

            <View style={styles.dividerRow}>
              <View style={styles.dividerLine} />
              <Text style={styles.dividerText}>◆  HOẶC  ◆</Text>
              <View style={styles.dividerLine} />
            </View>

            <TouchableOpacity
              style={styles.backToLoginBtn}
              onPress={() => navigation.navigate('Login')}
            >
              <Text style={styles.backToLoginText}>← Trở lại màn hình Đăng nhập</Text>
            </TouchableOpacity>
          </View>

          {/* Guest mode fallback */}
          <TouchableOpacity style={styles.guestButton} onPress={enterGuestMode}>
            <Text style={styles.guestText}>Chơi ngay không cần tài khoản (Khách)  →</Text>
          </TouchableOpacity>

          <View style={styles.footer}>
            <Text style={styles.securityText}>◇  KẾT NỐI ĐƯỢC BẢO VỆ BỞI ARCANE</Text>
            <Text style={styles.versionText}>Arcane Chess  •  Grandmaster Network</Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

export default ForgotPasswordScreen;

const makeStyles = (COLORS: Palette) =>
  StyleSheet.create({
    safeArea: {
      flex: 1,
      backgroundColor: COLORS.background,
    },
    topBar: {
      minHeight: 44,
      paddingHorizontal: 18,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    backButton: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingVertical: 6,
      paddingHorizontal: 10,
      borderRadius: 12,
      backgroundColor: COLORS.panel,
      borderWidth: 1,
      borderColor: COLORS.border,
    },
    backButtonText: {
      color: COLORS.gold,
      fontSize: 14,
      fontWeight: '700',
    },
    topBarActions: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
    },
    serverInfo: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    statusDot: {
      width: 8,
      height: 8,
      borderRadius: 4,
      backgroundColor: COLORS.cyan,
    },
    serverName: {
      color: COLORS.cyan,
      fontSize: 12,
      fontWeight: '800',
      letterSpacing: 1.4,
    },
    themeButton: {
      width: 34,
      height: 34,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: 17,
      backgroundColor: COLORS.panel,
      borderWidth: 1,
      borderColor: COLORS.border,
    },
    themeButtonText: {
      color: COLORS.gold,
      fontSize: 18,
      fontWeight: '700',
    },
    keyboardArea: {
      flex: 1,
    },
    scrollContent: {
      flexGrow: 1,
      alignItems: 'center',
      paddingHorizontal: 20,
      paddingBottom: 24,
    },
    branding: {
      alignItems: 'center',
      marginTop: 10,
      marginBottom: 20,
    },
    logoFrame: {
      width: 100,
      height: 100,
      borderRadius: 20,
      padding: 5,
      backgroundColor: COLORS.panel,
      marginBottom: 12,
      borderWidth: 1,
      borderColor: COLORS.border,
    },
    logo: {
      width: '100%',
      height: '100%',
      borderRadius: 15,
    },
    brandTitle: {
      color: COLORS.gold,
      fontSize: 24,
      fontWeight: '900',
      letterSpacing: 1.5,
      textAlign: 'center',
      textShadowColor: COLORS.gold + '4D',
      textShadowOffset: { width: 0, height: 2 },
      textShadowRadius: 10,
    },
    tagline: {
      color: COLORS.cyan,
      fontSize: 11,
      fontWeight: '800',
      letterSpacing: 1.2,
      marginTop: 4,
    },
    formCard: {
      width: '100%',
      borderRadius: 20,
      padding: 20,
      backgroundColor: COLORS.panel,
      borderWidth: 1,
      borderColor: COLORS.border,
      marginBottom: 16,
    },
    cardHeader: {
      alignItems: 'center',
      marginBottom: 18,
    },
    cardIcon: {
      fontSize: 32,
      marginBottom: 8,
    },
    cardTitle: {
      color: COLORS.cream,
      fontSize: 18,
      fontWeight: '800',
      marginBottom: 6,
      textAlign: 'center',
    },
    cardSubtitle: {
      color: COLORS.muted,
      fontSize: 13,
      lineHeight: 18,
      textAlign: 'center',
    },
    highlightEmail: {
      color: COLORS.gold,
      fontWeight: '700',
    },
    errorBox: {
      backgroundColor: COLORS.error + '20',
      borderWidth: 1,
      borderColor: COLORS.error + '60',
      borderRadius: 12,
      padding: 12,
      marginBottom: 14,
    },
    errorText: {
      color: COLORS.error,
      fontSize: 13,
      lineHeight: 18,
      fontWeight: '600',
    },
    successBox: {
      backgroundColor: COLORS.success + '20',
      borderWidth: 1,
      borderColor: COLORS.success + '60',
      borderRadius: 12,
      padding: 12,
      marginBottom: 14,
    },
    successText: {
      color: COLORS.success,
      fontSize: 13,
      lineHeight: 18,
      fontWeight: '600',
    },
    fieldGroup: {
      marginBottom: 14,
    },
    fieldLabel: {
      color: COLORS.gold,
      fontSize: 11,
      fontWeight: '800',
      letterSpacing: 1,
      marginBottom: 6,
    },
    inputContainer: {
      flexDirection: 'row',
      alignItems: 'center',
      minHeight: 48,
      borderRadius: 12,
      paddingHorizontal: 14,
      backgroundColor: COLORS.input,
      borderWidth: 1,
      borderColor: COLORS.border,
    },
    textInput: {
      flex: 1,
      color: COLORS.white,
      fontSize: 15,
      paddingVertical: 10,
    },
    visibilityIcon: {
      color: COLORS.gold,
      fontSize: 18,
      paddingLeft: 8,
    },
    submitButton: {
      minHeight: 50,
      borderRadius: 14,
      backgroundColor: COLORS.gold,
      alignItems: 'center',
      justifyContent: 'center',
      marginTop: 8,
      shadowColor: COLORS.gold,
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.35,
      shadowRadius: 10,
      elevation: 5,
    },
    submitButtonDisabled: {
      opacity: 0.6,
    },
    submitButtonText: {
      color: COLORS.goldDark,
      fontSize: 15,
      fontWeight: '900',
      letterSpacing: 1,
    },
    switchStepBtn: {
      alignItems: 'center',
      paddingVertical: 12,
      marginTop: 4,
    },
    switchStepText: {
      color: COLORS.cyan,
      fontSize: 13,
      fontWeight: '600',
    },
    resendRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginTop: 14,
      paddingHorizontal: 4,
    },
    resendText: {
      color: COLORS.gold,
      fontSize: 13,
      fontWeight: '700',
    },
    resendDisabled: {
      color: COLORS.muted,
    },
    changeEmailText: {
      color: COLORS.cyan,
      fontSize: 13,
      fontWeight: '600',
    },
    dividerRow: {
      flexDirection: 'row',
      alignItems: 'center',
      marginVertical: 16,
    },
    dividerLine: {
      flex: 1,
      height: 1,
      backgroundColor: COLORS.border,
    },
    dividerText: {
      color: COLORS.muted,
      fontSize: 10,
      fontWeight: '700',
      letterSpacing: 1,
      marginHorizontal: 10,
    },
    backToLoginBtn: {
      alignItems: 'center',
      paddingVertical: 10,
    },
    backToLoginText: {
      color: COLORS.gold,
      fontSize: 14,
      fontWeight: '700',
    },
    guestButton: {
      paddingVertical: 12,
      paddingHorizontal: 16,
    },
    guestText: {
      color: COLORS.cyan,
      fontSize: 14,
      fontWeight: '700',
      textAlign: 'center',
    },
    footer: {
      alignItems: 'center',
      marginTop: 20,
    },
    securityText: {
      color: COLORS.muted,
      fontSize: 10,
      fontWeight: '700',
      letterSpacing: 1,
      marginBottom: 4,
    },
    versionText: {
      color: COLORS.muted,
      fontSize: 11,
      opacity: 0.8,
    },
  });
