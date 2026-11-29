// ============================================================
// CardsScreen - Deck management and collection
// ============================================================

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, ActivityIndicator, View, Text, StyleSheet, ScrollView, SafeAreaView, TouchableOpacity } from 'react-native';
import { COLORS, SPACING, FONT_SIZES, FONT_WEIGHTS, BORDER_RADIUS } from '../../constants/theme';
import { useCardStore } from '../../store/cardStore';
import { CardDetail } from '../../components/cards/CardDetail';
import { RARITY_CONFIG } from '../../constants/cards';
import { apiService } from '../../services/api/apiService';
import { useAuthStore } from '../../store/authStore';
import { Card } from '../../types/card';
import { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import { useNavigation } from '@react-navigation/native';
import { MainTabParamList } from '../../navigation/types';

export const CardsScreen: React.FC = () => {
  const navigation = useNavigation<BottomTabNavigationProp<MainTabParamList, 'Cards'>>();
  const styles = useMemo(() => makeStyles(), []);
  const { ownedCards, allCards, activeDeckCardIds, setServerInventory, toggleDeckCard } = useCardStore();
  const { isAuthenticated, userId } = useAuthStore();
  const [selectedCard, setSelectedCard] = useState<Card | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [loadError, setLoadError] = useState('');

  const loadCatalog = useCallback(async () => {
    if (!isAuthenticated || !userId) {
      setServerInventory([]);
      setLoadError('Đăng nhập để tải kho thẻ từ máy chủ.');
      return;
    }

    setIsLoading(true);
    try {
      const response = await apiService.getAllCards();
      if (!response.data) {
        setLoadError(response.error || 'Không thể tải danh mục thẻ.');
        return;
      }
      setServerInventory(response.data.cards);
      setLoadError('');
    } catch (reason) {
      setLoadError(reason instanceof Error ? reason.message : 'Không thể tải danh mục thẻ.');
    } finally {
      setIsLoading(false);
    }
  }, [isAuthenticated, setServerInventory, userId]);

  useEffect(() => {
    void loadCatalog();
  }, [loadCatalog]);

  const equippedCards = activeDeckCardIds
    .map(id => ownedCards.find(card => (card.serverId ?? card.id) === id))
    .filter((card): card is Card => !!card && card.quantity > 0);

  const handleToggleDeck = (card: Card) => {
    const success = toggleDeckCard(card.serverId ?? card.id);
    if (!success) {
      Alert.alert('Bộ bài đã đủ', 'Bạn chỉ có thể chọn tối đa 3 loại thẻ.');
      return;
    }
    setSelectedCard({ ...card, isOwned: card.quantity > 0 });
  };

  // Group by rarity for collection view
  const groupedCards = allCards.reduce((acc, card) => {
    if (!acc[card.rarity]) acc[card.rarity] = [];
    acc[card.rarity].push(card);
    return acc;
  }, {} as Record<string, Card[]>);

  const getEffectIcon = (effectType: string) => {
    const icons: Record<string, string> = {
      shield: '🛡️', heal: '💚', double_damage: '⚔️', freeze: '❄️',
      resurrect: '✨', swap: '🔄', reveal: '👁️', time_bonus: '⏰',
      poison: '☠️', mirror: '🪞', teleport: '🌀', fortify: '🏰',
    };
    return icons[effectType] || '🃏';
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.header}>
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="Quay lại cửa hàng"
          onPress={() => navigation.navigate('Shop')}
          style={styles.backButton}
        >
          <Text style={styles.backButtonText}>← Quay lại</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Bộ Sưu Tập Thẻ Bài</Text>
        <Text style={styles.headerSubtitle}>
          Sở hữu: {ownedCards.length}/{allCards.length} · Bộ bài: {equippedCards.length}/3
        </Text>
      </View>

      <TouchableOpacity accessibilityRole="button" onPress={() => void loadCatalog()} style={styles.refreshButton}>
        {isLoading
          ? <ActivityIndicator color={COLORS.primary} />
          : <Text style={styles.refreshText}>Làm mới kho thẻ</Text>}
      </TouchableOpacity>
      {!!loadError && <Text style={styles.errorText}>{loadError}</Text>}

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.deckSection}>
          <Text style={styles.sectionTitle}>Thẻ sẽ dùng trong trận (tối đa 3 loại)</Text>
          <View style={styles.deckSlots}>
            {[0, 1, 2].map((slot) => {
              const card = equippedCards[slot];
              return (
                <View key={slot} style={styles.deckSlot}>
                  {card ? (
                    <TouchableOpacity
                      onPress={() => handleToggleDeck(card)}
                      style={[styles.equippedCard, { borderColor: RARITY_CONFIG[card.rarity].color }]}
                    >
                      <Text style={styles.cardIconSmall}>{getEffectIcon(card.effectType)}</Text>
                      <Text style={styles.equippedName} numberOfLines={2}>{card.name}</Text>
                      <View style={styles.qtyBadge}><Text style={styles.qtyText}>x{card.quantity}</Text></View>
                    </TouchableOpacity>
                  ) : (
                    <Text style={styles.emptySlotText}>Chọn{"\n"}thẻ</Text>
                  )}
                </View>
              );
            })}
          </View>
        </View>

        {/* Collection Grid */}
        <View style={styles.collectionSection}>
          {['legendary', 'epic', 'rare', 'common'].map((rarityKey) => {
            const cards = groupedCards[rarityKey];
            if (!cards || cards.length === 0) return null;
            
            const config = RARITY_CONFIG[rarityKey as keyof typeof RARITY_CONFIG];
            
            return (
              <View key={rarityKey} style={styles.rarityGroup}>
                <Text style={[styles.rarityTitle, { color: config.color }]}>
                  {config.label}
                </Text>
                <View style={styles.cardGrid}>
                  {cards.map(card => {
                    const owned = ownedCards.find(c => c.id === card.id);
                    const isOwned = !!owned;
                    
                    return (
                      <TouchableOpacity
                        key={card.id}
                        style={[
                          styles.collectionCard,
                          !isOwned && styles.collectionCardLocked,
                          { borderColor: isOwned ? config.color : COLORS.surfaceBorder }
                        ]}
                        onPress={() => setSelectedCard({ ...card, isOwned, quantity: owned?.quantity || 0 })}
                      >
                        <Text style={[styles.collectionCardIcon, !isOwned && { opacity: 0.3 }]}>
                          {getEffectIcon(card.effectType)}
                        </Text>
                        <Text style={styles.collectionCardName} numberOfLines={1}>
                          {card.name}
                        </Text>
                        {isOwned && (
                          <View style={styles.ownedBadgeSmall}>
                            <Text style={styles.ownedBadgeText}>x{owned.quantity}</Text>
                          </View>
                        )}
                        {isOwned && activeDeckCardIds.includes(owned.serverId ?? owned.id) && (
                          <View style={styles.equippedBadge}>
                            <Text style={styles.equippedBadgeText}>ĐÃ CHỌN</Text>
                          </View>
                        )}
                        {!isOwned && <View style={styles.lockOverlay}><Text style={styles.lockIcon}>🔒</Text></View>}
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            );
          })}
        </View>
      </ScrollView>

      <CardDetail
        card={selectedCard}
        visible={!!selectedCard}
        onClose={() => setSelectedCard(null)}
        showBuyButton={false}
        isEquipped={!!selectedCard && activeDeckCardIds.includes(selectedCard.serverId ?? selectedCard.id)}
        onToggleDeck={handleToggleDeck}
      />
    </SafeAreaView>
  );
};

const makeStyles = () => StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.bgDark,
  },
  header: {
    padding: SPACING.lg,
    backgroundColor: COLORS.bgCard,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.surfaceBorder,
  },
  backButton: {
    alignSelf: 'flex-start',
    minHeight: 40,
    justifyContent: 'center',
    marginBottom: SPACING.sm,
  },
  backButtonText: {
    color: COLORS.primary,
    fontSize: FONT_SIZES.sm,
    fontWeight: FONT_WEIGHTS.bold,
  },
  headerTitle: {
    color: COLORS.textPrimary,
    fontSize: FONT_SIZES.xl,
    fontWeight: FONT_WEIGHTS.extrabold,
  },
  headerSubtitle: {
    color: COLORS.textSecondary,
    fontSize: FONT_SIZES.sm,
    marginTop: 4,
  },
  refreshButton: {
    minHeight: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderBottomWidth: 1,
    borderBottomColor: COLORS.surfaceBorder,
  },
  refreshText: {
    color: COLORS.primary,
    fontSize: FONT_SIZES.sm,
    fontWeight: FONT_WEIGHTS.bold,
  },
  errorText: {
    color: COLORS.danger,
    fontSize: FONT_SIZES.sm,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.sm,
  },
  content: {
    flex: 1,
  },
  deckSection: {
    padding: SPACING.lg,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.surfaceBorder,
    backgroundColor: 'rgba(124, 58, 237, 0.05)',
  },
  sectionTitle: {
    color: COLORS.textPrimary,
    fontSize: FONT_SIZES.md,
    fontWeight: FONT_WEIGHTS.bold,
    marginBottom: SPACING.md,
  },
  deckSlots: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: SPACING.lg,
  },
  deckSlot: {
    width: 70,
    height: 90,
    borderRadius: BORDER_RADIUS.md,
    backgroundColor: COLORS.bgCard,
    borderWidth: 2,
    borderColor: COLORS.surfaceBorder,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptySlotText: {
    color: COLORS.surfaceBorder,
    fontSize: FONT_SIZES.xs,
    textAlign: 'center',
  },
  equippedCard: {
    width: '100%',
    height: '100%',
    borderRadius: BORDER_RADIUS.md - 2,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.bgCardLight,
  },
  cardIconSmall: {
    fontSize: 32,
  },
  equippedName: {
    color: COLORS.textPrimary,
    fontSize: 9,
    textAlign: 'center',
  },
  qtyBadge: {
    position: 'absolute',
    bottom: -6,
    backgroundColor: COLORS.primary,
    paddingHorizontal: 6,
    borderRadius: 10,
  },
  qtyText: {
    color: COLORS.white,
    fontSize: 10,
    fontWeight: 'bold',
  },
  collectionSection: {
    padding: SPACING.lg,
    paddingBottom: SPACING.xxxl,
  },
  rarityGroup: {
    marginBottom: SPACING.xl,
  },
  rarityTitle: {
    fontSize: FONT_SIZES.md,
    fontWeight: FONT_WEIGHTS.bold,
    marginBottom: SPACING.md,
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  cardGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.md,
  },
  collectionCard: {
    width: '30%',
    aspectRatio: 0.75,
    backgroundColor: COLORS.bgCard,
    borderRadius: BORDER_RADIUS.md,
    borderWidth: 2,
    padding: SPACING.sm,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  collectionCardLocked: {
    backgroundColor: COLORS.bgDark,
    opacity: 0.6,
  },
  collectionCardIcon: {
    fontSize: 36,
    marginBottom: SPACING.sm,
  },
  collectionCardName: {
    color: COLORS.textPrimary,
    fontSize: 10,
    fontWeight: FONT_WEIGHTS.bold,
    textAlign: 'center',
  },
  ownedBadgeSmall: {
    position: 'absolute',
    top: 4,
    right: 4,
    backgroundColor: COLORS.surfaceBorder,
    paddingHorizontal: 4,
    borderRadius: 4,
  },
  ownedBadgeText: {
    color: COLORS.textPrimary,
    fontSize: 9,
  },
  equippedBadge: {
    position: 'absolute',
    bottom: 4,
    backgroundColor: COLORS.primary,
    paddingHorizontal: 4,
    borderRadius: 4,
  },
  equippedBadgeText: {
    color: COLORS.white,
    fontSize: 7,
    fontWeight: FONT_WEIGHTS.bold,
  },
  lockOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.5)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  lockIcon: {
    fontSize: 24,
  }
});
