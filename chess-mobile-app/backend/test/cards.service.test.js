const assert = require('node:assert/strict');
const test = require('node:test');
const { CardsService } = require('../dist/cards/cards.service');

test('card consumption returns the server inventory quantity and replay status', async () => {
  const service = new CardsService({
    consumeOwnedCard: async input => ({
      card_id: input.cardId,
      quantity: '2',
      replayed: false,
    }),
  });

  const result = await service.consume('user-id', 'card-id', 'match-game-card');

  assert.deepEqual(result, {
    cardId: 'card-id',
    quantity: 2,
    replayed: false,
  });
});

test('card consumption rejects a card that is no longer owned', async () => {
  const service = new CardsService({
    consumeOwnedCard: async () => {
      throw new Error('RPC error: CARD_NOT_OWNED');
    },
  });

  await assert.rejects(
    service.consume('user-id', 'card-id', 'match-game-card'),
    error => error.getStatus() === 409,
  );
});
