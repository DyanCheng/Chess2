import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { COLORS as DARK_COLORS, LIGHT_COLORS } from '../../constants/arcane-colors';
import {
  AdminMatch,
  AdminShopItem,
  AdminShopItemInput,
  AdminUser,
  apiService,
} from '../../services/api/apiService';
import { useArcaneThemeStore } from '../../store/arcaneThemeStore';
import { useAuthStore } from '../../store/authStore';
import { RootStackParamList } from '../../navigation/types';

type Palette = typeof DARK_COLORS;
type Section = 'overview' | 'users' | 'matches' | 'shop';
type ShopDraft = Omit<AdminShopItemInput, 'price' | 'stock' | 'rewardCurrency' | 'rewardGems'> & {
  price: string;
  stock: string;
  rewardCurrency: string;
  rewardGems: string;
};

const emptyDraft = (): ShopDraft => ({
  name: '',
  description: '',
  itemType: 'SKIN',
  price: '0',
  currencyType: 'GOLD',
  stock: '',
  isActive: true,
  rewardCurrency: '0',
  rewardGems: '0',
  isRepeatable: false,
});

export const AdminScreen: React.FC = () => {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const isDark = useArcaneThemeStore(state => state.isDark);
  const { width } = useWindowDimensions();
  const isWide = width >= 720;
  const email = useAuthStore(state => state.email);
  const colors: Palette = isDark ? DARK_COLORS : LIGHT_COLORS;
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const [section, setSection] = useState<Section>('overview');
  const [overview, setOverview] = useState<{
    users: number;
    matches: number;
    activeShopItems: number;
    inactiveShopItems: number;
  } | null>(null);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [matches, setMatches] = useState<AdminMatch[]>([]);
  const [usersPage, setUsersPage] = useState(1);
  const [matchesPage, setMatchesPage] = useState(1);
  const [shopItems, setShopItems] = useState<AdminShopItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadedSection, setLoadedSection] = useState<Section | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [editingItem, setEditingItem] = useState<AdminShopItem | null>(null);
  const [draft, setDraft] = useState<ShopDraft>(emptyDraft);

  const loadSection = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      if (section === 'overview') {
        const [overviewResponse, usersResponse, matchesResponse] = await Promise.all([
          apiService.getAdminOverview(),
          apiService.getAdminUsers(1, 5),
          apiService.getAdminMatches(1, 5),
        ]);
        if (overviewResponse.error || !overviewResponse.data) {
          throw new Error(overviewResponse.error || 'Không tải được thống kê.');
        }
        if (usersResponse.error || !usersResponse.data) {
          throw new Error(usersResponse.error || 'Không tải được danh sách người chơi.');
        }
        if (matchesResponse.error || !matchesResponse.data) {
          throw new Error(matchesResponse.error || 'Không tải được trận đấu gần đây.');
        }
        setOverview(overviewResponse.data);
        setUsers(usersResponse.data.users);
        setMatches(matchesResponse.data.matches);
      } else if (section === 'users') {
        const response = await apiService.getAdminUsers(usersPage);
        if (response.error || !response.data) throw new Error(response.error || 'Không tải được người dùng.');
        setUsers(response.data.users);
      } else if (section === 'matches') {
        const response = await apiService.getAdminMatches(matchesPage);
        if (response.error || !response.data) throw new Error(response.error || 'Không tải được trận đấu.');
        setMatches(response.data.matches);
      } else {
        const response = await apiService.getAdminShopItems();
        if (response.error || !response.data) throw new Error(response.error || 'Không tải được cửa hàng.');
        setShopItems(response.data.items);
      }
      setLoadedSection(section);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Đã xảy ra lỗi khi tải dữ liệu.');
    } finally {
      setLoading(false);
    }
  }, [matchesPage, section, usersPage]);

  useEffect(() => {
    void loadSection();
  }, [loadSection]);

  const confirmBlock = (user: AdminUser) => {
    const blocked = !user.blocked;
    Alert.alert(
      blocked ? 'Khóa tài khoản?' : 'Mở khóa tài khoản?',
      `${user.email} sẽ ${blocked ? 'không thể đăng nhập' : 'có thể đăng nhập lại'}.`,
      [
        { text: 'Hủy', style: 'cancel' },
        { text: 'Xác nhận', style: blocked ? 'destructive' : 'default', onPress: () => { void updateUserBlock(user, blocked); } },
      ],
    );
  };

  const updateUserBlock = async (user: AdminUser, blocked: boolean) => {
    setSaving(true);
    setError(null);
    const response = await apiService.setAdminUserBlocked(user.id, blocked);
    setSaving(false);
    if (response.error || !response.data) {
      setError(response.error || 'Không cập nhật được trạng thái tài khoản.');
      return;
    }
    setUsers(current => current.map(item => item.id === user.id
      ? { ...item, blocked: response.data!.blocked }
      : item));
  };

  const confirmDeleteMatch = (match: AdminMatch) => {
    Alert.alert(
      'Xóa trận đấu?',
      'Lịch sử trận đấu sẽ bị xóa vĩnh viễn. Thao tác này không thể hoàn tác.',
      [
        { text: 'Hủy', style: 'cancel' },
        { text: 'Xóa trận', style: 'destructive', onPress: () => { void removeMatch(match); } },
      ],
    );
  };

  const removeMatch = async (match: AdminMatch) => {
    setSaving(true);
    setError(null);
    const response = await apiService.deleteAdminMatch(match.id);
    setSaving(false);
    if (response.error || !response.data) {
      setError(response.error || 'Không xóa được trận đấu.');
      return;
    }
    setMatches(current => current.filter(item => item.id !== match.id));
  };

  const startEditing = (item: AdminShopItem) => {
    if (item.item_type === 'CARD') return;
    setEditingItem(item);
    setDraft({
      name: item.name,
      description: item.description ?? '',
      itemType: item.item_type,
      price: String(item.price),
      currencyType: item.currency_type,
      stock: item.stock == null || item.stock < 0 ? '' : String(item.stock),
      isActive: item.is_active,
      rewardCurrency: String(item.reward_currency),
      rewardGems: String(item.reward_gems),
      isRepeatable: item.is_repeatable,
    });
  };

  const saveShopItem = async () => {
    const price = Number(draft.price);
    const rewardCurrency = Number(draft.rewardCurrency);
    const rewardGems = Number(draft.rewardGems);
    const stock = draft.stock.trim() ? Number(draft.stock) : null;
    if (
      !draft.name.trim() ||
      !Number.isSafeInteger(price) || price < 0 ||
      !Number.isSafeInteger(rewardCurrency) || rewardCurrency < 0 ||
      !Number.isSafeInteger(rewardGems) || rewardGems < 0 ||
      (stock !== null && (!Number.isInteger(stock) || stock < 0))
    ) {
      setError('Vui lòng nhập tên, giá, phần thưởng và số lượng hợp lệ.');
      return;
    }
    const input: AdminShopItemInput = {
      ...draft,
      price,
      rewardCurrency,
      rewardGems,
      stock,
    };
    setSaving(true);
    setError(null);
    const response = editingItem
      ? await apiService.updateAdminShopItem(editingItem.id, input)
      : await apiService.createAdminShopItem(input);
    setSaving(false);
    if (response.error || !response.data) {
      setError(response.error || 'Không lưu được mặt hàng.');
      return;
    }
    setShopItems(current => editingItem
      ? current.map(item => item.id === response.data!.id ? response.data! : item)
      : [response.data!, ...current]);
    setEditingItem(null);
    setDraft(emptyDraft());
  };

  const toggleItem = async (item: AdminShopItem) => {
    setSaving(true);
    setError(null);
    const response = await apiService.setAdminShopItemActive(item.id, !item.is_active);
    setSaving(false);
    if (response.error || !response.data) {
      setError(response.error || 'Không cập nhật được trạng thái mặt hàng.');
      return;
    }
    setShopItems(current => current.map(value => value.id === item.id
      ? { ...value, is_active: response.data!.is_active }
      : value));
  };

  const filteredUsers = users.filter(user =>
    `${user.email} ${user.profile?.username ?? ''} ${user.profile?.display_name ?? ''}`
      .toLowerCase()
      .includes(search.trim().toLowerCase()),
  );
  const filteredMatches = matches.filter(match =>
    `${match.id} ${match.status} ${match.match_players.map(player => player.profiles?.username ?? '').join(' ')}`
      .toLowerCase()
      .includes(search.trim().toLowerCase()),
  );

  const renderButton = (label: string, onPress: () => void, variant: 'primary' | 'subtle' | 'danger' = 'subtle') => (
    <TouchableOpacity
      accessibilityRole="button"
      disabled={saving}
      onPress={onPress}
      style={[styles.button, variant === 'primary' && styles.primaryButton, variant === 'danger' && styles.dangerButton]}
    >
      <Text style={[styles.buttonText, variant === 'primary' && styles.primaryText, variant === 'danger' && styles.dangerText]}>
        {label}
      </Text>
    </TouchableOpacity>
  );

  const renderSection = () => {
    const hasData = loadedSection === section;
    if (loading && !hasData) {
      return <View style={styles.stateCard}><ActivityIndicator color={colors.primary} /><Text style={styles.bodyText}>Đang tải dữ liệu...</Text></View>;
    }
    if (error && !hasData) {
      return <View style={styles.stateCard}><Text style={styles.stateTitle}>Không thể tải dữ liệu</Text><Text style={styles.bodyText}>{error}</Text>{renderButton('Thử lại', () => { void loadSection(); }, 'primary')}</View>;
    }
    if (section === 'overview') {
      return overview ? (
        <View style={styles.dashboard}>
          <View style={styles.grid}>
            <StatCard label="Người chơi" value={overview.users} accent="#34D399" isWide={isWide} styles={styles} />
            <StatCard label="Tổng trận đấu" value={overview.matches} accent="#FBBF24" isWide={isWide} styles={styles} />
            <StatCard label="Đang bán" value={overview.activeShopItems} accent="#A78BFA" isWide={isWide} styles={styles} />
            <StatCard label="Đã ẩn" value={overview.inactiveShopItems} accent="#38BDF8" isWide={isWide} styles={styles} />
          </View>
          <View style={[styles.dashboardColumns, !isWide && styles.mobileColumns]}>
            <View style={[styles.panel, styles.playersPanel]}>
              <View style={styles.panelHeading}>
                <View style={styles.liveDot} />
                <Text style={styles.panelTitle}>Người chơi gần đây</Text>
              </View>
              <Text style={styles.mutedText}>Tài khoản và trạng thái quản lý</Text>
              {users.length ? users.map(user => (
                <View key={user.id} style={styles.playerRow}>
                  <View style={styles.playerAvatar}>
                    <Text style={styles.avatarText}>
                      {(user.profile?.username || user.email || '?').slice(0, 1).toUpperCase()}
                    </Text>
                  </View>
                  <View style={styles.playerInfo}>
                    <Text style={styles.cardTitle} numberOfLines={1}>
                      {user.profile?.display_name || user.profile?.username || user.email || 'Người chơi'}
                    </Text>
                    <Text style={styles.mutedText} numberOfLines={1}>{user.email}</Text>
                  </View>
                  <View style={[styles.statusPill, user.blocked ? styles.blockedPill : styles.activePill]}>
                    <Text style={[styles.statusText, user.blocked ? styles.blockedText : styles.activeText]}>
                      {user.blocked ? 'Đã khóa' : 'Hoạt động'}
                    </Text>
                  </View>
                  {renderButton(
                    user.blocked ? 'Mở' : 'Khóa',
                    () => confirmBlock(user),
                    user.blocked ? 'primary' : 'danger',
                  )}
                </View>
              )) : <EmptyState text="Chưa có tài khoản người chơi." styles={styles} />}
              <View style={styles.panelFooter}>
                <Text style={styles.mutedText}>Tổng cộng {overview.users.toLocaleString('vi-VN')} người chơi</Text>
                {renderButton('Quản lý tất cả', () => setSection('users'))}
              </View>
            </View>
            <View style={[styles.panel, styles.matchesPanel]}>
              <View style={styles.panelHeading}>
                <Text style={styles.panelIcon}>◷</Text>
                <Text style={styles.panelTitle}>Trận đấu gần đây</Text>
              </View>
              <Text style={styles.mutedText}>Lịch sử trận đấu mới nhất</Text>
              {matches.length ? matches.map(match => (
                <View key={match.id} style={styles.matchRow}>
                  <View style={styles.matchRowCopy}>
                    <Text style={styles.cardTitle} numberOfLines={1}>
                      {match.match_players.map(player =>
                        player.profiles?.username || player.user_id.slice(0, 8),
                      ).join(' · ') || match.match_type}
                    </Text>
                    <Text style={styles.mutedText}>
                      {new Date(match.created_at).toLocaleString('vi-VN')}
                    </Text>
                    <View style={styles.statusPill}>
                      <Text style={styles.statusText}>{match.status}</Text>
                    </View>
                  </View>
                  {renderButton('×', () => confirmDeleteMatch(match), 'danger')}
                </View>
              )) : <EmptyState text="Chưa có trận đấu." styles={styles} />}
              <View style={styles.panelFooter}>
                <Text style={styles.mutedText}>Tổng cộng {overview.matches.toLocaleString('vi-VN')} trận</Text>
                {renderButton('Xem tất cả', () => setSection('matches'))}
              </View>
            </View>
          </View>
          <View style={styles.systemNote}>
            <Text style={styles.panelIcon}>i</Text>
            <Text style={styles.mutedText}>
              Trạng thái online, doanh thu và ping chưa được cung cấp bởi API quản trị; các số liệu này không hiển thị dưới dạng ước tính.
            </Text>
          </View>
        </View>
      ) : <Text style={styles.bodyText}>Chưa có thống kê.</Text>;
    }
    if (section === 'users') {
      return (
        <View style={styles.list}>
          {!filteredUsers.length ? <EmptyState text={search ? 'Không tìm thấy người dùng trong trang này.' : 'Chưa có người dùng.'} styles={styles} /> : filteredUsers.map(user => (
            <View key={user.id} style={styles.card}>
              <Text style={styles.cardTitle}>{user.profile?.display_name || user.profile?.username || 'Người chơi'}</Text>
              <Text style={styles.bodyText} selectable>{user.email}</Text>
              <Text style={styles.mutedText}>Cấp {user.profile?.level ?? 1} · {user.blocked ? 'Đã khóa' : 'Đang hoạt động'}</Text>
              {renderButton(user.blocked ? 'Mở khóa tài khoản' : 'Khóa tài khoản', () => confirmBlock(user), user.blocked ? 'primary' : 'danger')}
            </View>
          ))}
          <View style={styles.inline}>
            {usersPage > 1 ? renderButton('Trang trước', () => setUsersPage(page => page - 1)) : null}
            <Text style={styles.mutedText}>Trang {usersPage}</Text>
            {users.length === 25 ? renderButton('Trang sau', () => setUsersPage(page => page + 1)) : null}
          </View>
        </View>
      );
    }
    if (section === 'matches') {
      return (
        <View style={styles.list}>
          {!filteredMatches.length ? <EmptyState text={search ? 'Không tìm thấy trận đấu trong trang này.' : 'Chưa có trận đấu.'} styles={styles} /> : filteredMatches.map(match => (
            <View key={match.id} style={styles.card}>
              <Text style={styles.cardTitle}>{match.match_type} · {match.status}</Text>
              <Text style={styles.bodyText}>{match.match_players.map(player => player.profiles?.username || player.user_id.slice(0, 8)).join('  ·  ') || 'Chưa có người chơi'}</Text>
              <Text style={styles.mutedText}>{new Date(match.created_at).toLocaleString('vi-VN')}</Text>
              {renderButton('Xóa trận đấu', () => confirmDeleteMatch(match), 'danger')}
            </View>
          ))}
          <View style={styles.inline}>
            {matchesPage > 1 ? renderButton('Trang trước', () => setMatchesPage(page => page - 1)) : null}
            <Text style={styles.mutedText}>Trang {matchesPage}</Text>
            {matches.length === 25 ? renderButton('Trang sau', () => setMatchesPage(page => page + 1)) : null}
          </View>
        </View>
      );
    }
    return (
      <View style={styles.list}>
        <View style={styles.card}>
          <Text style={styles.cardTitle}>{editingItem ? 'Chỉnh sửa mặt hàng' : 'Thêm mặt hàng'}</Text>
          <TextInput style={styles.input} placeholder="Tên mặt hàng" placeholderTextColor={colors.textMuted} value={draft.name} onChangeText={name => setDraft(current => ({ ...current, name }))} />
          <TextInput style={styles.input} placeholder="Mô tả" placeholderTextColor={colors.textMuted} value={draft.description} onChangeText={description => setDraft(current => ({ ...current, description }))} />
          <View style={styles.inline}>
            {(['SKIN', 'CURRENCY_PACK'] as const).map(itemType => renderButton(itemType === 'SKIN' ? 'Trang phục' : 'Gói tiền', () => setDraft(current => ({ ...current, itemType })), draft.itemType === itemType ? 'primary' : 'subtle'))}
          </View>
          <TextInput style={styles.input} placeholder="Giá (số nguyên)" placeholderTextColor={colors.textMuted} keyboardType="number-pad" value={draft.price} onChangeText={value => setDraft(current => ({ ...current, price: value }))} />
          <View style={styles.inline}>
            {(['GOLD', 'GEM'] as const).map(currencyType => renderButton(currencyType === 'GOLD' ? 'Vàng' : 'Ngọc', () => setDraft(current => ({ ...current, currencyType })), draft.currencyType === currencyType ? 'primary' : 'subtle'))}
          </View>
          <TextInput style={styles.input} placeholder="Số lượng (trống = không giới hạn)" placeholderTextColor={colors.textMuted} keyboardType="number-pad" value={draft.stock} onChangeText={stock => setDraft(current => ({ ...current, stock }))} />
          {draft.itemType === 'CURRENCY_PACK' ? (
            <View style={styles.inline}>
              <TextInput style={[styles.input, styles.flexInput]} placeholder="Thưởng vàng" placeholderTextColor={colors.textMuted} keyboardType="number-pad" value={draft.rewardCurrency} onChangeText={value => setDraft(current => ({ ...current, rewardCurrency: value }))} />
              <TextInput style={[styles.input, styles.flexInput]} placeholder="Thưởng ngọc" placeholderTextColor={colors.textMuted} keyboardType="number-pad" value={draft.rewardGems} onChangeText={value => setDraft(current => ({ ...current, rewardGems: value }))} />
            </View>
          ) : null}
          <View style={styles.inline}>
            {renderButton(draft.isActive ? 'Đang hiển thị' : 'Đang ẩn', () => setDraft(current => ({ ...current, isActive: !current.isActive })))}
            {renderButton(draft.isRepeatable ? 'Mua nhiều lần' : 'Mua một lần', () => setDraft(current => ({ ...current, isRepeatable: !current.isRepeatable })))}
          </View>
          <View style={styles.inline}>
            {renderButton(saving ? 'Đang lưu...' : editingItem ? 'Lưu thay đổi' : 'Tạo mặt hàng', () => { void saveShopItem(); }, 'primary')}
            {editingItem ? renderButton('Hủy sửa', () => { setEditingItem(null); setDraft(emptyDraft()); }) : null}
          </View>
        </View>
        {!shopItems.length ? <EmptyState text="Chưa có mặt hàng." styles={styles} /> : shopItems.map(item => (
          <View key={item.id} style={styles.card}>
            <Text style={styles.cardTitle}>{item.name}</Text>
            <Text style={styles.bodyText}>{item.price} {item.currency_type} · {item.item_type === 'CARD' ? 'Thẻ' : item.item_type === 'SKIN' ? 'Trang phục' : 'Gói tiền'}</Text>
            <Text style={styles.mutedText}>{item.is_active ? 'Đang bán' : 'Đã ẩn'}</Text>
            <View style={styles.inline}>
              {item.item_type !== 'CARD' ? renderButton('Chỉnh sửa', () => startEditing(item)) : null}
              {renderButton(item.is_active ? 'Ẩn khỏi cửa hàng' : 'Hiện trong cửa hàng', () => { void toggleItem(item); })}
            </View>
          </View>
        ))}
      </View>
    );
  };

  const sections: Array<{ key: Section; label: string }> = [
    { key: 'overview', label: 'Tổng quan' },
    { key: 'users', label: 'Người chơi' },
    { key: 'matches', label: 'Trận đấu' },
    { key: 'shop', label: 'Cửa hàng' },
  ];

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />
      <View style={[styles.layout, isWide && styles.wideLayout]}>
        {isWide ? (
          <View style={styles.sidebar}>
            <View style={styles.brand}>
              <View style={styles.brandMark}><Text style={styles.brandMarkText}>♟</Text></View>
              <View>
                <Text style={styles.brandTitle}>ARCANE CHESS</Text>
                <Text style={styles.brandSubtitle}>ADMIN PORTAL</Text>
              </View>
            </View>
            <Text style={styles.sidebarLabel}>QUẢN TRỊ HỆ THỐNG</Text>
            <View style={styles.sidebarNav}>
              {sections.map((item, index) => (
                <TouchableOpacity
                  key={item.key}
                  accessibilityRole="button"
                  onPress={() => { setSection(item.key); setSearch(''); }}
                  style={[styles.sidebarItem, section === item.key && styles.sidebarItemActive]}
                >
                  <Text style={[styles.sidebarGlyph, section === item.key && styles.sidebarTextActive]}>
                    {['▦', '♙', '◷', '♧'][index]}
                  </Text>
                  <Text style={[styles.sidebarText, section === item.key && styles.sidebarTextActive]}>
                    {item.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
            <View style={styles.sidebarBottom}>
              <View style={styles.adminIdentity}>
                <View style={styles.adminAvatar}><Text style={styles.adminAvatarText}>A</Text></View>
                <View style={styles.playerInfo}>
                  <Text style={styles.cardTitle}>Quản trị viên</Text>
                  <Text style={styles.mutedText} numberOfLines={1}>{email}</Text>
                </View>
              </View>
              <TouchableOpacity
                accessibilityRole="button"
                onPress={() => navigation.navigate('MainTabs', { screen: 'Profile' })}
                style={styles.exitButton}
              >
                <Text style={styles.exitButtonText}>‹  Về ứng dụng</Text>
              </TouchableOpacity>
            </View>
          </View>
        ) : null}
        <View style={styles.main}>
          {isWide ? (
            <View style={styles.desktopHeader}>
              <View style={styles.headerCopy}>
                <Text style={styles.title}>Arcane Portal</Text>
                <Text style={styles.subtitle}>Quản trị hệ thống · {sections.find(item => item.key === section)?.label}</Text>
              </View>
              <View style={styles.headerActions}>
                <View style={styles.adminBadge}><View style={styles.liveDot} /><Text style={styles.adminBadgeText}>ADMIN</Text></View>
                {renderButton('Làm mới', () => { void loadSection(); })}
              </View>
            </View>
          ) : null}
          <ScrollView
            contentContainerStyle={[styles.content, isWide && styles.desktopContent]}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {!isWide ? (
              <>
                <View style={styles.header}>
                  <TouchableOpacity
                    accessibilityRole="button"
                    onPress={() => {
                      if (navigation.canGoBack()) navigation.goBack();
                      else navigation.navigate('MainTabs', { screen: 'Profile' });
                    }}
                    style={styles.backButton}
                  >
                    <Text style={styles.backText}>‹</Text>
                  </TouchableOpacity>
                  <View style={styles.headerCopy}>
                    <Text style={styles.title}>QUẢN TRỊ</Text>
                    <Text style={styles.subtitle}>Bảng điều khiển Arcane Chess</Text>
                  </View>
                  {renderButton('Làm mới', () => { void loadSection(); })}
                </View>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabs}>
                  {sections.map(item => (
                    <TouchableOpacity
                      key={item.key}
                      accessibilityRole="button"
                      onPress={() => { setSection(item.key); setSearch(''); }}
                      style={[styles.tab, section === item.key && styles.selectedTab]}
                    >
                      <Text style={[styles.tabText, section === item.key && styles.selectedTabText]}>
                        {item.label}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </>
            ) : null}
            {section === 'users' || section === 'matches' ? (
              <TextInput
                style={styles.input}
                placeholder={section === 'users' ? '⌕  Tìm email hoặc người chơi' : '⌕  Tìm trận đấu'}
                placeholderTextColor={colors.textMuted}
                value={search}
                onChangeText={setSearch}
              />
            ) : null}
            {error ? (
              <View style={styles.errorCard}>
                <Text style={styles.errorText}>{error}</Text>
                {renderButton('Thử lại', () => { void loadSection(); })}
              </View>
            ) : null}
            {saving ? <ActivityIndicator color={colors.primary} /> : null}
            {renderSection()}
          </ScrollView>
        </View>
      </View>
    </SafeAreaView>
  );
};

const StatCard = ({ label, value, accent, isWide, styles }: {
  label: string;
  value: number;
  accent: string;
  isWide: boolean;
  styles: ReturnType<typeof makeStyles>;
}) => (
  <View style={[styles.statCard, isWide && styles.wideStatCard]}>
    <Text style={[styles.statValue, { color: accent }]}>{value.toLocaleString('vi-VN')}</Text>
    <Text style={styles.mutedText}>{label}</Text>
  </View>
);

const EmptyState = ({ text, styles }: { text: string; styles: ReturnType<typeof makeStyles> }) => (
  <View style={styles.stateCard}><Text style={styles.bodyText}>{text}</Text></View>
);

const makeStyles = (colors: Palette) => StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.background },
  layout: { flex: 1, backgroundColor: colors.background },
  wideLayout: { flexDirection: 'row' },
  main: { flex: 1, minWidth: 0 },
  content: { padding: 16, gap: 12, paddingBottom: 28 },
  desktopContent: { padding: 16, gap: 12, paddingBottom: 24 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  desktopHeader: {
    minHeight: 62,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    backgroundColor: colors.tabBarBg,
  },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  backButton: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.backgroundCard, borderWidth: 1, borderColor: colors.border },
  backText: { color: colors.primary, fontSize: 28, lineHeight: 30 },
  headerCopy: { flex: 1, gap: 3 },
  title: { color: colors.textPrimary, fontSize: 16, fontWeight: '900', letterSpacing: 0.3 },
  subtitle: { color: colors.textMuted, fontSize: 11 },
  sidebar: {
    width: 168,
    padding: 12,
    borderRightWidth: 1,
    borderRightColor: colors.border,
    backgroundColor: colors.tabBarBg,
  },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 6, marginBottom: 25 },
  brandMark: { width: 28, height: 28, alignItems: 'center', justifyContent: 'center', borderRadius: 8, backgroundColor: colors.primary },
  brandMarkText: { color: colors.backgroundDark, fontSize: 18, fontWeight: '900' },
  brandTitle: { color: colors.primary, fontSize: 10, fontWeight: '900', letterSpacing: 0.4 },
  brandSubtitle: { color: colors.textMuted, fontSize: 8, letterSpacing: 0.8, marginTop: 2 },
  sidebarLabel: { color: colors.textMuted, fontSize: 8, fontWeight: '800', letterSpacing: 0.8, marginBottom: 8 },
  sidebarNav: { gap: 5 },
  sidebarItem: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 8, paddingVertical: 10, borderRadius: 8 },
  sidebarItemActive: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  sidebarGlyph: { width: 16, color: colors.textMuted, fontSize: 13, textAlign: 'center' },
  sidebarText: { flex: 1, color: colors.textSecondary, fontSize: 10, fontWeight: '600' },
  sidebarTextActive: { color: colors.primary },
  sidebarBottom: { marginTop: 'auto', gap: 10, paddingTop: 12 },
  adminIdentity: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 8, borderRadius: 9, backgroundColor: colors.surface },
  adminAvatar: { width: 26, height: 26, borderRadius: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.secondary },
  adminAvatarText: { color: '#FFFFFF', fontSize: 11, fontWeight: '900' },
  exitButton: { paddingHorizontal: 8, paddingVertical: 9, borderRadius: 8, borderWidth: 1, borderColor: colors.border },
  exitButtonText: { color: colors.textSecondary, fontSize: 10, fontWeight: '700' },
  adminBadge: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 9, paddingVertical: 6, borderRadius: 20, backgroundColor: colors.surface },
  adminBadgeText: { color: colors.textSecondary, fontSize: 9, fontWeight: '900', letterSpacing: 0.6 },
  liveDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: '#34D399' },
  tabs: { gap: 8, paddingVertical: 2 },
  tab: { paddingHorizontal: 13, paddingVertical: 9, borderRadius: 9, backgroundColor: colors.backgroundCard, borderWidth: 1, borderColor: colors.border },
  selectedTab: { backgroundColor: colors.primary, borderColor: colors.primary },
  tabText: { color: colors.textSecondary, fontSize: 11, fontWeight: '700' },
  selectedTabText: { color: colors.backgroundDark },
  input: { borderWidth: 1, borderColor: colors.border, borderRadius: 9, paddingHorizontal: 11, paddingVertical: 10, color: colors.textPrimary, backgroundColor: colors.backgroundCard, fontSize: 12 },
  flexInput: { flex: 1 },
  dashboard: { gap: 12 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  statCard: { flex: 1, minWidth: '46%', padding: 12, gap: 7, borderRadius: 10, backgroundColor: colors.backgroundCard, borderWidth: 1, borderColor: colors.border },
  wideStatCard: { minWidth: '20%', padding: 10 },
  statValue: { fontSize: 21, fontWeight: '900', fontVariant: ['tabular-nums'] },
  dashboardColumns: { flexDirection: 'row', alignItems: 'stretch', gap: 12 },
  mobileColumns: { flexDirection: 'column' },
  panel: { padding: 12, gap: 8, borderRadius: 11, backgroundColor: colors.backgroundCard, borderWidth: 1, borderColor: colors.border },
  playersPanel: { flex: 1.45 },
  matchesPanel: { flex: 1 },
  panelHeading: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  panelTitle: { flex: 1, color: colors.textPrimary, fontSize: 11, fontWeight: '800' },
  panelIcon: { color: colors.accent, fontSize: 13, fontWeight: '900' },
  playerRow: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 7, paddingVertical: 6, borderTopWidth: 1, borderTopColor: colors.border },
  playerAvatar: { width: 26, height: 26, alignItems: 'center', justifyContent: 'center', borderRadius: 8, backgroundColor: colors.surfaceElevated },
  avatarText: { color: colors.primary, fontSize: 11, fontWeight: '900' },
  playerInfo: { flex: 1, minWidth: 50, gap: 3 },
  statusPill: { alignSelf: 'flex-start', paddingHorizontal: 7, paddingVertical: 4, borderRadius: 20, borderWidth: 1, borderColor: colors.border },
  activePill: { borderColor: '#34D39966', backgroundColor: '#34D39914' },
  blockedPill: { borderColor: '#EF535066', backgroundColor: '#EF535014' },
  statusText: { color: colors.textSecondary, fontSize: 8, fontWeight: '800' },
  activeText: { color: '#34D399' },
  blockedText: { color: '#EF5350' },
  panelFooter: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, paddingTop: 5, borderTopWidth: 1, borderTopColor: colors.border },
  matchRow: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 7, borderTopWidth: 1, borderTopColor: colors.border },
  matchRowCopy: { flex: 1, gap: 4 },
  systemNote: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 10, borderRadius: 9, backgroundColor: colors.surface },
  list: { gap: 10 },
  card: { padding: 13, gap: 9, borderRadius: 14, backgroundColor: colors.backgroundCard, borderWidth: 1, borderColor: colors.border },
  cardTitle: { color: colors.textPrimary, fontSize: 13, fontWeight: '800' },
  bodyText: { color: colors.textSecondary, fontSize: 12, lineHeight: 18 },
  mutedText: { color: colors.textMuted, fontSize: 10 },
  stateCard: { minHeight: 100, padding: 14, alignItems: 'center', justifyContent: 'center', gap: 10, borderRadius: 14, backgroundColor: colors.backgroundCard, borderWidth: 1, borderColor: colors.border },
  stateTitle: { color: colors.textPrimary, fontSize: 14, fontWeight: '800' },
  errorCard: { padding: 10, gap: 8, borderRadius: 10, borderWidth: 1, borderColor: '#EF5350', backgroundColor: colors.backgroundCard },
  errorText: { color: '#EF5350', fontSize: 11 },
  inline: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  button: { alignSelf: 'flex-start', borderRadius: 8, paddingHorizontal: 11, paddingVertical: 9, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  primaryButton: { backgroundColor: colors.primary, borderColor: colors.primary },
  dangerButton: { borderColor: '#EF5350' },
  buttonText: { color: colors.textSecondary, fontSize: 10, fontWeight: '800' },
  primaryText: { color: colors.backgroundDark },
  dangerText: { color: '#EF5350' },
});
