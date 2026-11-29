// ============================================================
// Card Store - Card collection and deck management
// ============================================================

import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Card, CardEffectType, CardInHand } from '../types/card';
import { ALL_CARDS } from '../constants/cards';

export interface ServerFunctionCard {
  id: string;
  name: string;
  description: string;
  effectType: string;
  value: number;
  quantity: number;
}

const EFFECT_TYPES: Record<string, CardEffectType> = {
  DOUBLE_DAMAGE: 'double_damage',
  HEAL: 'heal',
  SHIELD: 'shield',
  EXTRA_MOVE: 'extra_move',
  FREEZE: 'freeze',
  FREEZE_PIECE: 'freeze',
  RESURRECT: 'resurrect',
  SWAP: 'swap',
  REVEAL: 'reveal',
  TIME_BONUS: 'time_bonus',
  POISON: 'poison',
  MIRROR: 'mirror',
  TELEPORT: 'teleport',
  FORTIFY: 'fortify',
};

interface CardStore {
  ownedCards: Card[];
  activeDeckCardIds: string[];
  allCards: Card[];

  // Actions
  setOwnedCards: (cards: Card[]) => void;
  setServerInventory: (cards: ServerFunctionCard[]) => void;
  syncServerCard: (card: ServerFunctionCard) => void;
  toggleDeckCard: (cardId: string) => boolean;
  getHandCards: () => CardInHand[];
}

function mapServerCard(serverCard: ServerFunctionCard): Card {
  const effectType = EFFECT_TYPES[serverCard.effectType.toUpperCase()];
  if (!effectType) {
    throw new Error(`Loại hiệu ứng thẻ không được hỗ trợ: ${serverCard.effectType}`);
  }
  const template = ALL_CARDS.find(card => card.effectType === effectType);
  if (!template) {
    throw new Error(`Chưa có thiết kế thẻ cho hiệu ứng: ${serverCard.effectType}`);
  }
  return {
    ...template,
    id: serverCard.id,
    serverId: serverCard.id,
    name: serverCard.name,
    description: serverCard.description || template.description,
    effectType,
    value: serverCard.value,
    isOwned: serverCard.quantity > 0,
    quantity: serverCard.quantity,
  };
}

function cardServerId(card: Card): string {
  return card.serverId ?? card.id;
}

export const useCardStore = create<CardStore>()(persist((set, get) => ({
  ownedCards: [],
  activeDeckCardIds: [],
  allCards: ALL_CARDS,

  setOwnedCards: (cards) => set(state => {
    const ownedCards = cards.filter(card => card.quantity > 0).map(card => ({ ...card, isOwned: true }));
    const ownedIds = new Set(ownedCards.map(cardServerId));
    return {
      ownedCards,
      activeDeckCardIds: state.activeDeckCardIds.filter(id => ownedIds.has(id)),
    };
  }),

  setServerInventory: (serverCards) => set(state => {
    const cards = serverCards.map(mapServerCard);
    const ownedCards = cards.filter(card => card.quantity > 0);
    const ownedIds = new Set(ownedCards.map(cardServerId));
    return {
      allCards: cards,
      ownedCards,
      activeDeckCardIds: state.activeDeckCardIds.filter(id => ownedIds.has(id)),
    };
  }),

  syncServerCard: (serverCard) => {
    const syncedCard = mapServerCard(serverCard);
    set(state => {
      const allCards = [
        ...state.allCards.filter(card =>
          cardServerId(card) !== serverCard.id && card.effectType !== syncedCard.effectType,
        ),
        { ...syncedCard, isOwned: false, quantity: 0 },
      ];
      const ownedCards = [
        ...state.ownedCards.filter(card =>
          cardServerId(card) !== serverCard.id && card.effectType !== syncedCard.effectType,
        ),
        ...(syncedCard.quantity > 0 ? [syncedCard] : []),
      ];
      const ownedIds = new Set(ownedCards.map(cardServerId));
      return {
        allCards,
        ownedCards,
        activeDeckCardIds: state.activeDeckCardIds.filter(id => ownedIds.has(id)),
      };
    });
  },

  toggleDeckCard: (cardId) => {
    const state = get();
    const card = state.ownedCards.find(item => cardServerId(item) === cardId || item.id === cardId);
    if (!card || card.quantity <= 0) return false;
    const id = cardServerId(card);
    if (state.activeDeckCardIds.includes(id)) {
      set({ activeDeckCardIds: state.activeDeckCardIds.filter(selectedId => selectedId !== id) });
      return true;
    }
    if (state.activeDeckCardIds.length >= 3) return false;
    set({ activeDeckCardIds: [...state.activeDeckCardIds, id] });
    return true;
  },

  getHandCards: () => {
    const state = get();
    const deck = state.activeDeckCardIds.flatMap(id => {
      const card = state.ownedCards.find(item => cardServerId(item) === id);
      if (!card || card.quantity <= 0) return [];
      const copies = Math.min(card.quantity, card.maxPerGame);
      return Array.from({ length: copies }, () => card);
    });
    for (let index = deck.length - 1; index > 0; index -= 1) {
      const swapIndex = Math.floor(Math.random() * (index + 1));
      [deck[index], deck[swapIndex]] = [deck[swapIndex], deck[index]];
    }
    return deck.map((card, index) => ({
        card,
        instanceId: `${cardServerId(card)}_${Date.now()}_${index}_${Math.random().toString(36).slice(2, 8)}`,
        isUsable: true,
        cooldownRemaining: 0,
        usesRemaining: 1,
      }));
  },
}), {
  name: 'arcane-card-deck-v1',
  storage: createJSONStorage(() => AsyncStorage),
  partialize: state => ({ activeDeckCardIds: state.activeDeckCardIds }),
}));
