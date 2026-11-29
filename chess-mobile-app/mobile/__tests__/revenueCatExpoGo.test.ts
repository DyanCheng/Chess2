jest.mock('react-native-purchases', () => {
  throw new Error('Native module is unavailable in Expo Go');
});

import { isPurchaseCancelled, resetIapUser } from '../src/services/iap/revenueCat';

test('keeps Expo Go usable when the RevenueCat native module is unavailable', async () => {
  await expect(resetIapUser()).resolves.toBeUndefined();
  expect(isPurchaseCancelled(new Error('purchase unavailable'))).toBe(false);
});
