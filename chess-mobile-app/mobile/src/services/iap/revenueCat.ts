import { Platform } from 'react-native';
import type { PurchasesError, PurchasesStoreProduct } from 'react-native-purchases';

type RevenueCatModule = typeof import('react-native-purchases');

let purchasesModule: RevenueCatModule | null | undefined;

function getPurchasesModule(): RevenueCatModule | null {
  if (purchasesModule !== undefined) return purchasesModule;
  try {
    purchasesModule = require('react-native-purchases') as RevenueCatModule;
  } catch {
    purchasesModule = null;
  }
  return purchasesModule;
}

function requirePurchasesModule(): RevenueCatModule {
  const module = getPurchasesModule();
  if (!module) {
    throw new Error('Mua hàng không chạy trong Expo Go. Hãy dùng bản EAS development hoặc preview.');
  }
  return module;
}

let activeUserId: string | null = null;

function androidApiKey() {
  const key = process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_API_KEY?.trim();
  if (!key) {
    throw new Error('Chưa cấu hình EXPO_PUBLIC_REVENUECAT_ANDROID_API_KEY');
  }
  return key;
}

async function configure(userId: string) {
  if (Platform.OS !== 'android') {
    throw new Error('Bản hiện tại mới cấu hình In-App Purchase cho Android');
  }

  const { default: Purchases, LOG_LEVEL } = requirePurchasesModule();

  const configured = await Purchases.isConfigured();
  if (!configured) {
    await Purchases.setLogLevel(__DEV__ ? LOG_LEVEL.DEBUG : LOG_LEVEL.INFO);
    Purchases.configure({ apiKey: androidApiKey(), appUserID: userId });
    activeUserId = userId;
    return;
  }

  const currentUserId = activeUserId || await Purchases.getAppUserID();
  if (currentUserId !== userId) {
    await Purchases.logIn(userId);
  }
  activeUserId = userId;
}

export async function getIapStoreProducts(userId: string, productIds: string[]) {
  await configure(userId);
  const { default: Purchases } = requirePurchasesModule();
  const products = await Purchases.getProducts(
    productIds,
    Purchases.PRODUCT_CATEGORY.NON_SUBSCRIPTION,
  );
  return products;
}

export async function purchaseIapProduct(
  userId: string,
  productId: string,
): Promise<PurchasesStoreProduct> {
  const products = await getIapStoreProducts(userId, [productId]);
  const product = products.find(candidate => candidate.identifier === productId);
  if (!product) {
    throw new Error(`Google Play chưa trả về sản phẩm ${productId}`);
  }
  await requirePurchasesModule().default.purchaseStoreProduct(product);
  return product;
}

export async function resetIapUser() {
  const module = getPurchasesModule();
  if (!module) {
    activeUserId = null;
    return;
  }
  try {
    if (await module.default.isConfigured()) await module.default.logOut();
  } finally {
    activeUserId = null;
  }
}

export function isPurchaseCancelled(reason: unknown) {
  const module = getPurchasesModule();
  if (!module) return false;
  return (reason as Partial<PurchasesError>)?.code
    === module.default.PURCHASES_ERROR_CODE.PURCHASE_CANCELLED_ERROR;
}

