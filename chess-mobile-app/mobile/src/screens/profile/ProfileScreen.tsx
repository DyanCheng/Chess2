import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  SafeAreaView,
  ScrollView,
  TouchableOpacity,
  Modal,
  Image,
  Alert,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { COLORS, SPACING, BORDER_RADIUS, FONT_SIZES, FONT_WEIGHTS } from '../../constants/theme';
import { usePlayerStore } from '../../store/playerStore';
import { PlayerAvatar } from '../../components/common/PlayerAvatar';
import { GradientButton } from '../../components/common/GradientButton';
import { useAuthStore } from '../../store/authStore';
import { apiService } from '../../services/api/apiService';
import { TopUpModal } from '../../components/common/TopUpModal';
import { TopUpPackage } from '../../constants/topup';

const PRESET_AVATARS = [
  { id: '1', name: 'Đại kiện tướng', url: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=200&auto=format&fit=crop&q=80' },
  { id: '2', name: 'Pháp sư Arcane', url: 'https://images.unsplash.com/photo-1570295999919-56ceb5ecca61?w=200&auto=format&fit=crop&q=80' },
  { id: '3', name: 'Hiệp sĩ thép', url: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=200&auto=format&fit=crop&q=80' },
  { id: '4', name: 'Nữ hoàng', url: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=200&auto=format&fit=crop&q=80' },
  { id: '5', name: 'Nhà vô địch', url: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=200&auto=format&fit=crop&q=80' },
  { id: '6', name: 'Bí ẩn', url: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?w=200&auto=format&fit=crop&q=80' },
];

export const ProfileScreen = () => {
  const navigation = useNavigation<NativeStackNavigationProp<any>>();
  const { profile, stats, updateProfileInfo } = usePlayerStore();
  const { isAuthenticated, username, email, logout, exitGuestMode, updateUsername } = useAuthStore();

  const [isEditModalVisible, setIsEditModalVisible] = useState(false);
  const [isTopUpVisible, setIsTopUpVisible] = useState(false);
  const [editUsername, setEditUsername] = useState('');
  const [editAvatarUrl, setEditAvatarUrl] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  if (!profile) {
    return (
      <View style={styles.centerContainer}>
        <Text style={styles.text}>Hồ sơ khách chưa sẵn sàng</Text>
        <GradientButton title="Về trang chủ" onPress={() => navigation.navigate('Home')} />
      </View>
    );
  }

  const handleOpenEditModal = () => {
    setEditUsername(profile.username || '');
    setEditAvatarUrl(profile.avatarUrl || '');
    setErrorMessage(null);
    setIsEditModalVisible(true);
  };

  const handlePickImage = async () => {
    try {
      const permissionResult = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permissionResult.granted) {
        Alert.alert('Cần quyền truy cập', 'Vui lòng cấp quyền truy cập thư viện ảnh để đổi ảnh đại diện.');
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        setEditAvatarUrl(result.assets[0].uri);
      }
    } catch (err: any) {
      Alert.alert('Lỗi', err.message || 'Không thể chọn ảnh từ thiết bị.');
    }
  };

  const handleSaveProfile = async () => {
    const trimmedName = editUsername.trim();
    if (!trimmedName) {
      setErrorMessage('Tên người chơi không được để trống.');
      return;
    }
    if (trimmedName.length < 2 || trimmedName.length > 30) {
      setErrorMessage('Tên người chơi phải từ 2 đến 30 ký tự.');
      return;
    }

    setIsSaving(true);
    setErrorMessage(null);

    try {
      // If user is authenticated with backend, update backend profile
      if (isAuthenticated) {
        const res = await apiService.updateProfile({ username: trimmedName });
        if (res.error) {
          throw new Error(res.error);
        }
        updateUsername(trimmedName);
      }

      // Update local profile store
      updateProfileInfo({
        username: trimmedName,
        avatarUrl: editAvatarUrl,
      });

      setIsEditModalVisible(false);
      Alert.alert('Thành công', 'Đã cập nhật hồ sơ người chơi!');
    } catch (err: any) {
      setErrorMessage(err.message || 'Có lỗi xảy ra khi lưu thông tin hồ sơ.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.topBar}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => {
            if (navigation.canGoBack()) navigation.goBack();
            else navigation.navigate('Home');
          }}
          accessibilityRole="button"
          accessibilityLabel="Quay lại"
        >
          <Text style={styles.backButtonText}>← Quay lại</Text>
        </TouchableOpacity>
        <Text style={styles.topBarTitle}>Hồ Sơ Cá Nhân</Text>
        <View style={{ width: 75 }} />
      </View>
      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity activeOpacity={0.8} onPress={handleOpenEditModal} style={styles.avatarTouchable}>
            <PlayerAvatar
              username={profile.username}
              avatarUrl={profile.avatarUrl}
              level={profile.level}
              size="large"
              showLevel
            />
            <View style={styles.avatarEditBadge}>
              <Text style={styles.avatarEditBadgeText}>📷</Text>
            </View>
          </TouchableOpacity>

          <Text style={styles.username}>{profile.username}</Text>
          <Text style={styles.rating}>Elo: {profile.rating}</Text>

          <TouchableOpacity style={styles.editProfileBtn} onPress={handleOpenEditModal}>
            <Text style={styles.editProfileBtnText}>✏️ Đổi tên & ảnh</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.statsContainer}>
          <Text style={styles.sectionTitle}>Thống kê</Text>
          <View style={styles.statsGrid}>
            <View style={styles.statCard}>
              <Text style={styles.statValue}>{profile.wins}</Text>
              <Text style={styles.statLabel}>Thắng</Text>
            </View>
            <View style={styles.statCard}>
              <Text style={styles.statValue}>{profile.draws}</Text>
              <Text style={styles.statLabel}>Hòa</Text>
            </View>
            <View style={styles.statCard}>
              <Text style={styles.statValue}>{profile.losses}</Text>
              <Text style={styles.statLabel}>Thua</Text>
            </View>
            <View style={styles.statCard}>
              <Text style={styles.statValue}>{stats?.winRate?.toFixed(1) || 0}%</Text>
              <Text style={styles.statLabel}>Tỉ lệ thắng</Text>
            </View>
          </View>
        </View>

        <View style={styles.currencyContainer}>
          <View style={styles.currencyBox}>
            <Text style={styles.currencyLabel}>Vàng</Text>
            <Text style={styles.currencyValue}>🟡 {profile.gold}</Text>
          </View>
          <View style={styles.currencyBox}>
            <View style={styles.currencyLabelRow}>
              <Text style={styles.currencyLabel}>Kim cương</Text>
              <TouchableOpacity
                style={styles.addGemBtn}
                onPress={() => setIsTopUpVisible(true)}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                accessibilityRole="button"
                accessibilityLabel="Nạp thêm kim cương"
              >
                <Text style={styles.addGemBtnText}>+</Text>
              </TouchableOpacity>
            </View>
            <Text style={styles.currencyValue}>💎 {profile.gems}</Text>
          </View>
        </View>

        <View style={styles.actionsContainer}>
          <Text style={styles.text}>
            {isAuthenticated ? `Tài khoản Supabase: ${username || email}` : 'Bạn đang chơi với hồ sơ khách cục bộ.'}
          </Text>
          {isAuthenticated ? (
            <GradientButton title="Đăng xuất" onPress={() => { void logout(); }} variant="outline" fullWidth style={styles.actionBtn} />
          ) : (
            <GradientButton title="Đăng nhập / Đăng ký" onPress={exitGuestMode} fullWidth style={styles.actionBtn} />
          )}
          <GradientButton
            title="Cài đặt máy chủ"
            onPress={() => navigation.navigate('Settings')}
            variant="outline"
            fullWidth
            style={styles.actionBtn}
          />
        </View>
      </ScrollView>

      {/* Edit Profile Modal */}
      <Modal
        visible={isEditModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setIsEditModalVisible(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.modalOverlay}
        >
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Chỉnh sửa hồ sơ</Text>
              <TouchableOpacity onPress={() => setIsEditModalVisible(false)} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
                <Text style={styles.modalCloseText}>✕</Text>
              </TouchableOpacity>
            </View>

            <ScrollView contentContainerStyle={styles.modalBody}>
              {/* Avatar Preview */}
              <View style={styles.editAvatarSection}>
                <PlayerAvatar
                  username={editUsername || profile.username}
                  avatarUrl={editAvatarUrl}
                  level={profile.level}
                  size="large"
                  showLevel={false}
                />

                <View style={styles.avatarActionsRow}>
                  <TouchableOpacity style={styles.pickerBtn} onPress={handlePickImage}>
                    <Text style={styles.pickerBtnText}>📁 Chọn ảnh từ máy</Text>
                  </TouchableOpacity>

                  {editAvatarUrl ? (
                    <TouchableOpacity
                      style={styles.clearAvatarBtn}
                      onPress={() => setEditAvatarUrl('')}
                    >
                      <Text style={styles.clearAvatarBtnText}>🗑️ Xóa ảnh</Text>
                    </TouchableOpacity>
                  ) : null}
                </View>
              </View>

              {/* Preset Avatars */}
              <Text style={styles.subTitle}>Ảnh đại diện có sẵn:</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.presetsRow}>
                {PRESET_AVATARS.map((preset) => {
                  const isSelected = editAvatarUrl === preset.url;
                  return (
                    <TouchableOpacity
                      key={preset.id}
                      style={[styles.presetItem, isSelected && styles.presetItemSelected]}
                      onPress={() => setEditAvatarUrl(preset.url)}
                    >
                      <Image source={{ uri: preset.url }} style={styles.presetImage} />
                      <Text style={styles.presetName} numberOfLines={1}>{preset.name}</Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>

              {/* Custom Image URL */}
              <Text style={styles.inputLabel}>Hoặc nhập liên kết URL ảnh:</Text>
              <TextInput
                style={styles.textInput}
                value={editAvatarUrl}
                onChangeText={setEditAvatarUrl}
                placeholder="https://example.com/avatar.png"
                placeholderTextColor={COLORS.textMuted}
                autoCapitalize="none"
                autoCorrect={false}
              />

              {/* Username Input */}
              <Text style={styles.inputLabel}>Tên người chơi:</Text>
              <TextInput
                style={styles.textInput}
                value={editUsername}
                onChangeText={setEditUsername}
                placeholder="Nhập tên hiển thị..."
                placeholderTextColor={COLORS.textMuted}
                maxLength={30}
              />
              <Text style={styles.charCounter}>{editUsername.length}/30 ký tự</Text>

              {errorMessage && (
                <Text style={styles.errorText}>{errorMessage}</Text>
              )}
            </ScrollView>

            <View style={styles.modalFooter}>
              <TouchableOpacity
                style={styles.cancelButton}
                onPress={() => setIsEditModalVisible(false)}
                disabled={isSaving}
              >
                <Text style={styles.cancelButtonText}>Hủy</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.saveButton, isSaving && styles.saveButtonDisabled]}
                onPress={handleSaveProfile}
                disabled={isSaving}
              >
                {isSaving ? (
                  <ActivityIndicator color={COLORS.white} size="small" />
                ) : (
                  <Text style={styles.saveButtonText}>Lưu thay đổi</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      <TopUpModal
        visible={isTopUpVisible}
        onClose={() => setIsTopUpVisible(false)}
        onSelectPackage={(pkg) => {
          setIsTopUpVisible(false);
          navigation.navigate('Payment', {
            packageId: pkg.id,
            packageName: pkg.name,
            gems: pkg.gems,
            bonusGems: pkg.bonusGems,
            price: pkg.price,
          });
        }}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.bgDark,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.surfaceBorder,
    backgroundColor: COLORS.bgDark,
  },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },
  backButtonText: {
    color: COLORS.accentLight,
    fontSize: 14,
    fontWeight: 'bold',
  },
  topBarTitle: {
    color: COLORS.textPrimary,
    fontSize: 16,
    fontWeight: 'bold',
  },
  centerContainer: {
    flex: 1,
    backgroundColor: COLORS.bgDark,
    alignItems: 'center',
    justifyContent: 'center',
    padding: SPACING.xl,
  },
  text: {
    color: COLORS.textPrimary,
    marginBottom: SPACING.lg,
  },
  container: {
    padding: SPACING.lg,
  },
  header: {
    alignItems: 'center',
    marginBottom: SPACING.xl,
  },
  avatarTouchable: {
    position: 'relative',
  },
  avatarEditBadge: {
    position: 'absolute',
    right: -4,
    bottom: -4,
    backgroundColor: COLORS.primary,
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: COLORS.bgDark,
  },
  avatarEditBadgeText: {
    fontSize: 14,
  },
  username: {
    fontSize: FONT_SIZES.xxl,
    fontWeight: FONT_WEIGHTS.bold,
    color: COLORS.textPrimary,
    marginTop: SPACING.md,
  },
  rating: {
    fontSize: FONT_SIZES.md,
    color: COLORS.primary,
    fontWeight: FONT_WEIGHTS.semibold,
    marginTop: SPACING.xs,
  },
  editProfileBtn: {
    marginTop: SPACING.sm,
    backgroundColor: COLORS.surfaceLight,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.xs + 2,
    borderRadius: BORDER_RADIUS.full,
    borderWidth: 1,
    borderColor: COLORS.surfaceBorder,
  },
  editProfileBtnText: {
    color: COLORS.accentLight,
    fontSize: FONT_SIZES.sm,
    fontWeight: FONT_WEIGHTS.medium,
  },
  sectionTitle: {
    fontSize: FONT_SIZES.lg,
    fontWeight: FONT_WEIGHTS.bold,
    color: COLORS.textPrimary,
    marginBottom: SPACING.md,
  },
  statsContainer: {
    marginBottom: SPACING.xl,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.md,
  },
  statCard: {
    flex: 1,
    minWidth: '45%',
    backgroundColor: COLORS.surface,
    padding: SPACING.md,
    borderRadius: BORDER_RADIUS.md,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.surfaceBorder,
  },
  statValue: {
    fontSize: FONT_SIZES.xl,
    fontWeight: FONT_WEIGHTS.bold,
    color: COLORS.textPrimary,
    marginBottom: SPACING.xs,
  },
  statLabel: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
  },
  currencyContainer: {
    flexDirection: 'row',
    gap: SPACING.md,
    marginBottom: SPACING.xl,
  },
  currencyBox: {
    flex: 1,
    backgroundColor: COLORS.surface,
    padding: SPACING.md,
    borderRadius: BORDER_RADIUS.md,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.surfaceBorder,
  },
  currencyLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: SPACING.xs,
  },
  currencyLabel: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
  },
  addGemBtn: {
    backgroundColor: '#A855F7',
    width: 20,
    height: 20,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#A855F7',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.4,
    shadowRadius: 2,
    elevation: 2,
  },
  addGemBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: 'bold',
    lineHeight: 16,
    textAlign: 'center',
  },
  currencyValue: {
    fontSize: FONT_SIZES.lg,
    fontWeight: FONT_WEIGHTS.bold,
    color: COLORS.textPrimary,
  },
  actionsContainer: {
    gap: SPACING.md,
  },
  actionBtn: {
    marginBottom: SPACING.sm,
  },

  /* Modal Styles */
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.75)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: COLORS.bgCard,
    borderTopLeftRadius: BORDER_RADIUS.xl,
    borderTopRightRadius: BORDER_RADIUS.xl,
    paddingTop: SPACING.lg,
    paddingHorizontal: SPACING.lg,
    paddingBottom: Platform.OS === 'ios' ? SPACING.xxl : SPACING.lg,
    maxHeight: '90%',
    borderWidth: 1,
    borderColor: COLORS.surfaceBorder,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.md,
  },
  modalTitle: {
    fontSize: FONT_SIZES.xl,
    fontWeight: FONT_WEIGHTS.bold,
    color: COLORS.textPrimary,
  },
  modalCloseText: {
    color: COLORS.textMuted,
    fontSize: FONT_SIZES.lg,
    padding: SPACING.xs,
  },
  modalBody: {
    paddingBottom: SPACING.lg,
  },
  editAvatarSection: {
    alignItems: 'center',
    marginBottom: SPACING.lg,
  },
  avatarActionsRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
    marginTop: SPACING.md,
  },
  pickerBtn: {
    backgroundColor: COLORS.primaryDark,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.xs + 3,
    borderRadius: BORDER_RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.primaryLight,
  },
  pickerBtnText: {
    color: COLORS.textPrimary,
    fontSize: FONT_SIZES.sm,
    fontWeight: FONT_WEIGHTS.medium,
  },
  clearAvatarBtn: {
    backgroundColor: 'rgba(239, 68, 68, 0.2)',
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.xs + 3,
    borderRadius: BORDER_RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.danger,
  },
  clearAvatarBtnText: {
    color: COLORS.danger,
    fontSize: FONT_SIZES.sm,
    fontWeight: FONT_WEIGHTS.medium,
  },
  subTitle: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
    marginBottom: SPACING.sm,
  },
  presetsRow: {
    flexDirection: 'row',
    gap: SPACING.md,
    paddingVertical: SPACING.xs,
    marginBottom: SPACING.md,
  },
  presetItem: {
    alignItems: 'center',
    borderWidth: 2,
    borderColor: 'transparent',
    borderRadius: BORDER_RADIUS.md,
    padding: 4,
    backgroundColor: COLORS.surface,
  },
  presetItemSelected: {
    borderColor: COLORS.accent,
    backgroundColor: COLORS.surfaceLight,
  },
  presetImage: {
    width: 56,
    height: 56,
    borderRadius: 28,
    marginBottom: 4,
  },
  presetName: {
    fontSize: FONT_SIZES.xs,
    color: COLORS.textSecondary,
    maxWidth: 60,
    textAlign: 'center',
  },
  inputLabel: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
    marginBottom: SPACING.xs,
    marginTop: SPACING.xs,
  },
  textInput: {
    backgroundColor: COLORS.surface,
    color: COLORS.textPrimary,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    borderRadius: BORDER_RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.surfaceBorder,
    fontSize: FONT_SIZES.md,
    marginBottom: SPACING.xs,
  },
  charCounter: {
    fontSize: FONT_SIZES.xs,
    color: COLORS.textMuted,
    textAlign: 'right',
    marginBottom: SPACING.md,
  },
  errorText: {
    color: COLORS.danger,
    fontSize: FONT_SIZES.sm,
    marginBottom: SPACING.sm,
  },
  modalFooter: {
    flexDirection: 'row',
    gap: SPACING.md,
    paddingTop: SPACING.sm,
    borderTopWidth: 1,
    borderTopColor: COLORS.surfaceBorder,
  },
  cancelButton: {
    flex: 1,
    backgroundColor: COLORS.surface,
    paddingVertical: SPACING.md,
    borderRadius: BORDER_RADIUS.md,
    alignItems: 'center',
  },
  cancelButtonText: {
    color: COLORS.textSecondary,
    fontSize: FONT_SIZES.md,
    fontWeight: FONT_WEIGHTS.medium,
  },
  saveButton: {
    flex: 2,
    backgroundColor: COLORS.primary,
    paddingVertical: SPACING.md,
    borderRadius: BORDER_RADIUS.md,
    alignItems: 'center',
  },
  saveButtonDisabled: {
    opacity: 0.6,
  },
  saveButtonText: {
    color: COLORS.white,
    fontSize: FONT_SIZES.md,
    fontWeight: FONT_WEIGHTS.bold,
  },
});
