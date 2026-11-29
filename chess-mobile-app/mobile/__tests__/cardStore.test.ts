jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

import { useCardStore } from '../src/store/cardStore';

describe('syncServerCard', () => {
  beforeEach(() => {
    useCardStore.setState({
      ownedCards: [],
      activeDeckCardIds: [],
      allCards: [],
    });
  });

  it('syncs every card effect added to the shop catalog', () => {
    const cases = [
      ['RESURRECT', 'resurrect'],
      ['SWAP', 'swap'],
      ['REVEAL', 'reveal'],
      ['TIME_BONUS', 'time_bonus'],
      ['POISON', 'poison'],
      ['MIRROR', 'mirror'],
      ['TELEPORT', 'teleport'],
      ['FORTIFY', 'fortify'],
    ] as const;

    for (const [effectType, expectedEffect] of cases) {
      useCardStore.getState().syncServerCard({
        id: `server-${effectType}`,
        name: effectType,
        description: '',
        effectType,
        value: 1,
        quantity: 1,
      });
    }

    const syncedEffects = useCardStore.getState().ownedCards
      .filter(card => card.id.startsWith('server-'))
      .map(card => card.effectType);

    expect(syncedEffects).toEqual(cases.map(([, effectType]) => effectType));
  });

  it('draws only owned copies from selected card types', () => {
    const inventory = [
      { id: 'card-a', name: 'Heal', description: '', effectType: 'HEAL', value: 10, quantity: 3 },
      { id: 'card-b', name: 'Freeze', description: '', effectType: 'FREEZE', value: 2, quantity: 1 },
      { id: 'card-c', name: 'Shield', description: '', effectType: 'SHIELD', value: 8, quantity: 1 },
      { id: 'card-d', name: 'Poison', description: '', effectType: 'POISON', value: 2, quantity: 1 },
    ];
    useCardStore.getState().setServerInventory(inventory);

    expect(useCardStore.getState().getHandCards()).toHaveLength(0);
    expect(useCardStore.getState().toggleDeckCard('card-a')).toBe(true);
    expect(useCardStore.getState().toggleDeckCard('card-b')).toBe(true);
    expect(useCardStore.getState().toggleDeckCard('card-c')).toBe(true);
    expect(useCardStore.getState().toggleDeckCard('card-d')).toBe(false);

    const hand = useCardStore.getState().getHandCards();
    expect(hand).toHaveLength(4);
    expect(hand.every(card => ['card-a', 'card-b', 'card-c'].includes(card.card.id))).toBe(true);
    expect(hand.filter(card => card.card.id === 'card-a')).toHaveLength(2);
  });

  it('removes cards from the equipped deck when the server reports zero stock', () => {
    useCardStore.getState().setServerInventory([
      { id: 'card-heal', name: 'Heal', description: '', effectType: 'HEAL', value: 10, quantity: 1 },
    ]);
    useCardStore.getState().toggleDeckCard('card-heal');
    useCardStore.getState().syncServerCard({
      id: 'card-heal',
      name: 'Heal',
      description: '',
      effectType: 'HEAL',
      value: 10,
      quantity: 0,
    });

    expect(useCardStore.getState().ownedCards).toHaveLength(0);
    expect(useCardStore.getState().activeDeckCardIds).toHaveLength(0);
    expect(useCardStore.getState().getHandCards()).toHaveLength(0);
  });
});
