// ============================================================
// Top-Up Packages and Payment Configurations
// ============================================================

export interface TopUpPackage {
  id: string;
  name: string;
  gems: number;
  bonusGems: number;
  price: number; // in VND
  priceFormatted: string;
  badge?: string;
  icon: string;
  isPopular?: boolean;
}

export const TOP_UP_PACKAGES: TopUpPackage[] = [
  {
    id: 'gem_pkg_10k',
    name: 'Gói Thử Nghiệm',
    gems: 50,
    bonusGems: 0,
    price: 10000,
    priceFormatted: '10.000 đ',
    icon: '💎',
  },
  {
    id: 'gem_pkg_20k',
    name: 'Túi Kim Cương',
    gems: 120,
    bonusGems: 15,
    price: 20000,
    priceFormatted: '20.000 đ',
    badge: '+12%',
    icon: '💎',
  },
  {
    id: 'gem_pkg_50k',
    name: 'Hòm Kim Cương',
    gems: 350,
    bonusGems: 60,
    price: 50000,
    priceFormatted: '50.000 đ',
    badge: 'BÁN CHẠY 🔥',
    isPopular: true,
    icon: '✨',
  },
  {
    id: 'gem_pkg_100k',
    name: 'Rương Kim Cương',
    gems: 800,
    bonusGems: 180,
    price: 100000,
    priceFormatted: '100.000 đ',
    badge: '+22% THƯỞNG',
    icon: '🎁',
  },
  {
    id: 'gem_pkg_200k',
    name: 'Kho Báu Hoàng Gia',
    gems: 2000,
    bonusGems: 600,
    price: 200000,
    priceFormatted: '200.000 đ',
    badge: 'SIÊU ƯU ĐÃI 👑',
    icon: '👑',
  },
  {
    id: 'gem_pkg_500k',
    name: 'Đại Gia Ma Pháp',
    gems: 5500,
    bonusGems: 2000,
    price: 500000,
    priceFormatted: '500.000 đ',
    badge: '+36% THƯỞNG 🌟',
    icon: '🏆',
  },
];

export interface PaymentMethod {
  id: 'sepay' | 'vietqr' | 'momo' | 'zalopay' | 'card' | 'scratch_card';
  name: string;
  subtitle: string;
  icon: string;
  badge?: string;
}

export const PAYMENT_METHODS: PaymentMethod[] = [
  {
    id: 'sepay',
    name: 'Cổng SePay (VietQR Tự Động)',
    subtitle: 'Quét mã VietQR SePay - Tự động cộng kim cương 24/7',
    icon: '⚡',
    badge: 'Tự động 24/7 🔥',
  },
  {
    id: 'vietqr',
    name: 'Chuyển khoản VietQR',
    subtitle: 'Quét mã qua mọi ứng dụng ngân hàng',
    icon: '🏦',
  },
  {
    id: 'momo',
    name: 'Ví điện tử MoMo',
    subtitle: 'Thanh toán tức thì qua ứng dụng MoMo',
    icon: '👛',
  },
  {
    id: 'zalopay',
    name: 'Ví ZaloPay',
    subtitle: 'Thanh toán an toàn qua ZaloPay',
    icon: '⚡',
  },
  {
    id: 'card',
    name: 'Thẻ ATM / Visa / Mastercard',
    subtitle: 'Cổng thẻ thanh toán quốc tế & nội địa',
    icon: '💳',
  },
  {
    id: 'scratch_card',
    name: 'Thẻ cào điện thoại',
    subtitle: 'Viettel, Vinaphone, Mobifone (phí 15%)',
    icon: '📱',
  },
];
