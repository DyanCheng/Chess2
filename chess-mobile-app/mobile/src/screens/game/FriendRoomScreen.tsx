import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator, Share, StatusBar, StyleSheet, Text, TextInput, TouchableOpacity, View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { COLORS as DARK_COLORS, LIGHT_COLORS } from '../../constants/arcane-colors';
import { BORDER_RADIUS, FONT_SIZE, FONT_WEIGHT, SPACING } from '../../constants/arcane-theme';
import { RootStackParamList } from '../../navigation/types';
import { getServerSocket } from '../../services/websocket/serverSocket';
import { useArcaneThemeStore } from '../../store/arcaneThemeStore';
import { useAuthStore } from '../../store/authStore';

type Navigation = NativeStackNavigationProp<RootStackParamList, 'FriendRoom'>;
type Palette = typeof DARK_COLORS;
type RoomCreated = { roomCode: string };
type RoomJoined = { gameId: string; opponentId: string };
type RoomMatched = { gameId: string; opponentId: string };
type RoomError = { message?: string };

export const FriendRoomScreen: React.FC = () => {
  const navigation = useNavigation<Navigation>();
  const isDark = useArcaneThemeStore(state => state.isDark);
  const colors: Palette = isDark ? DARK_COLORS : LIGHT_COLORS;
  const styles = React.useMemo(() => makeStyles(colors), [colors]);
  const playerId = useAuthStore(state => state.userId);
  const [socketReady, setSocketReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [roomCode, setRoomCode] = useState('');
  const [joinCode, setJoinCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const socketRef = useRef<Awaited<ReturnType<typeof getServerSocket>> | null>(null);
  const pendingCodeRef = useRef('');

  useEffect(() => {
    let active = true;
    let socket: Awaited<ReturnType<typeof getServerSocket>> | null = null;
    const onCreated = (data: RoomCreated) => {
      if (!active) return;
      pendingCodeRef.current = data.roomCode;
      setRoomCode(data.roomCode);
      setBusy(false);
      setError(null);
    };
    const onJoined = (data: RoomJoined) => {
      if (!active || !playerId) return;
      pendingCodeRef.current = '';
      setBusy(false);
      navigation.replace('GamePvP', { gameId: data.gameId, color: 'b', opponentId: data.opponentId, playerId });
    };
    const onMatched = (data: RoomMatched) => {
      if (!active || !playerId) return;
      pendingCodeRef.current = '';
      navigation.replace('GamePvP', { gameId: data.gameId, color: 'w', opponentId: data.opponentId, playerId });
    };
    const onError = (data: RoomError) => {
      if (!active) return;
      setBusy(false);
      setError(data?.message || 'Không thể xử lý phòng. Thử lại nhé.');
    };

    getServerSocket().then(current => {
      if (!active) return;
      socket = current;
      socketRef.current = current;
      current.on('friend-room:created', onCreated);
      current.on('friend-room:joined', onJoined);
      current.on('friend-room:matched', onMatched);
      current.on('friend-room:error', onError);
      setSocketReady(true);
    }).catch(reason => {
      if (active) setError(reason instanceof Error ? reason.message : 'Không kết nối được máy chủ.');
    });

    return () => {
      active = false;
      if (socket && pendingCodeRef.current) {
        socket.emit('friend-room:cancel', { roomCode: pendingCodeRef.current });
      }
      socket?.off('friend-room:created', onCreated);
      socket?.off('friend-room:joined', onJoined);
      socket?.off('friend-room:matched', onMatched);
      socket?.off('friend-room:error', onError);
      socketRef.current = null;
    };
  }, [navigation, playerId]);

  const createRoom = () => {
    if (!socketRef.current) {
      setError('Máy chủ chưa kết nối. Hãy thử tải lại màn hình.');
      return;
    }
    setBusy(true);
    setError(null);
    socketRef.current.emit('friend-room:create', { timeControlId: 'blitz' });
  };

  const joinRoom = () => {
    const code = joinCode.trim();
    if (!/^\d{6}$/.test(code)) {
      setError('Mã phòng gồm đúng 6 chữ số.');
      return;
    }
    if (!socketRef.current) {
      setError('Máy chủ chưa kết nối. Hãy thử tải lại màn hình.');
      return;
    }
    setBusy(true);
    setError(null);
    socketRef.current.emit('friend-room:join', { roomCode: code });
  };

  const cancelRoom = () => {
    if (roomCode) socketRef.current?.emit('friend-room:cancel', { roomCode });
    pendingCodeRef.current = '';
    setRoomCode('');
    setError(null);
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} backgroundColor={colors.backgroundDark} />
      <View style={styles.container}>
        <TouchableOpacity accessibilityRole="button" onPress={() => navigation.goBack()} style={styles.backButton}>
          <Text style={styles.backText}>‹  Quay lại</Text>
        </TouchableOpacity>
        <Text style={styles.eyebrow}>CỜ TIÊU CHUẨN</Text>
        <Text style={styles.title}>Chơi cùng bạn bè</Text>
        <Text style={styles.subtitle}>Tạo phòng riêng rồi gửi mã 6 số cho bạn của bạn.</Text>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Tạo phòng</Text>
          {roomCode ? (
            <>
              <Text style={styles.secondaryText}>Gửi mã này cho đối thủ:</Text>
              <Text selectable style={styles.roomCode}>{roomCode}</Text>
              <Text style={styles.waitingText}>Đang chờ người chơi nhập mã…</Text>
              <TouchableOpacity accessibilityRole="button" onPress={() => Share.share({ message: 'Vào Arcane Chess và nhập mã phòng ' + roomCode + ' để chơi cùng mình.' })} style={styles.primaryButton}>
                <Text style={styles.primaryButtonText}>Chia sẻ mã phòng</Text>
              </TouchableOpacity>
              <TouchableOpacity accessibilityRole="button" onPress={cancelRoom} style={styles.secondaryButton}>
                <Text style={styles.secondaryButtonText}>Hủy phòng</Text>
              </TouchableOpacity>
            </>
          ) : (
            <TouchableOpacity accessibilityRole="button" disabled={!socketReady || busy} onPress={createRoom} style={[styles.primaryButton, (!socketReady || busy) && styles.disabledButton]}>
              {busy ? <ActivityIndicator color="#1A1205" /> : <Text style={styles.primaryButtonText}>Tạo mã phòng</Text>}
            </TouchableOpacity>
          )}
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Nhập mã phòng</Text>
          <TextInput
            accessibilityLabel="Mã phòng 6 chữ số"
            value={joinCode}
            onChangeText={value => setJoinCode(value.replace(/\D/g, '').slice(0, 6))}
            placeholder="Ví dụ: 482731"
            placeholderTextColor={colors.textMuted}
            keyboardType="number-pad"
            maxLength={6}
            style={styles.input}
          />
          <TouchableOpacity accessibilityRole="button" disabled={!socketReady || busy} onPress={joinRoom} style={[styles.secondaryButton, (!socketReady || busy) && styles.disabledButton]}>
            <Text style={styles.secondaryButtonText}>{busy ? 'Đang vào phòng…' : 'Vào phòng'}</Text>
          </TouchableOpacity>
        </View>
        {!socketReady && !error ? <Text style={styles.secondaryText}>Đang kết nối máy chủ…</Text> : null}
        {error ? <Text accessibilityRole="alert" style={styles.errorText}>{error}</Text> : null}
      </View>
    </SafeAreaView>
  );
};

const makeStyles = (colors: Palette) => StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.background },
  container: { flex: 1, padding: SPACING.lg, gap: SPACING.md },
  backButton: { alignSelf: 'flex-start', paddingVertical: SPACING.sm },
  backText: { color: colors.textSecondary, fontSize: FONT_SIZE.md, fontWeight: FONT_WEIGHT.bold },
  eyebrow: { color: colors.primary, fontSize: FONT_SIZE.xs, fontWeight: FONT_WEIGHT.extrabold, letterSpacing: 1.4, marginTop: SPACING.md },
  title: { color: colors.textPrimary, fontSize: FONT_SIZE.xxl, fontWeight: FONT_WEIGHT.extrabold },
  subtitle: { color: colors.textSecondary, fontSize: FONT_SIZE.md, lineHeight: 21 },
  card: { backgroundColor: colors.backgroundCard, borderColor: colors.border, borderWidth: 1, borderRadius: BORDER_RADIUS.xl, padding: SPACING.lg, gap: SPACING.md },
  cardTitle: { color: colors.textPrimary, fontSize: FONT_SIZE.lg, fontWeight: FONT_WEIGHT.bold },
  secondaryText: { color: colors.textSecondary, fontSize: FONT_SIZE.sm },
  roomCode: { color: colors.primary, fontSize: 36, fontWeight: FONT_WEIGHT.extrabold, letterSpacing: 8, textAlign: 'center', fontVariant: ['tabular-nums'] },
  waitingText: { color: colors.textSecondary, fontSize: FONT_SIZE.sm, textAlign: 'center' },
  primaryButton: { minHeight: 48, alignItems: 'center', justifyContent: 'center', borderRadius: BORDER_RADIUS.md, backgroundColor: colors.primary, paddingHorizontal: SPACING.lg },
  primaryButtonText: { color: '#1A1205', fontSize: FONT_SIZE.md, fontWeight: FONT_WEIGHT.extrabold },
  secondaryButton: { minHeight: 46, alignItems: 'center', justifyContent: 'center', borderRadius: BORDER_RADIUS.md, borderWidth: 1, borderColor: colors.primary, paddingHorizontal: SPACING.lg },
  secondaryButtonText: { color: colors.primary, fontSize: FONT_SIZE.md, fontWeight: FONT_WEIGHT.bold },
  disabledButton: { opacity: 0.5 },
  input: { minHeight: 50, borderRadius: BORDER_RADIUS.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, color: colors.textPrimary, paddingHorizontal: SPACING.md, fontSize: FONT_SIZE.lg, textAlign: 'center', letterSpacing: 4 },
  errorText: { color: colors.accentRed, fontSize: FONT_SIZE.sm, textAlign: 'center' },
});

export default FriendRoomScreen;
