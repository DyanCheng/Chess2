// ============================================================
// SePay Payment Service - VietQR & Automated Bank Transfer Gateway
// ============================================================

import AsyncStorage from '@react-native-async-storage/async-storage';
import { apiService } from '../api/apiService';

export interface SePayConfig {
  bank: string;
  accountNumber: string;
  accountName: string;
  apiKey?: string;
}

export const DEFAULT_SEPAY_CONFIG: SePayConfig = {
  bank: 'MBBank',
  accountNumber: '0987654321',
  accountName: 'ARCANE CHESS VIETNAM',
  apiKey: '',
};

const SEPAY_CONFIG_STORAGE_KEY = '@arcane_chess_sepay_config';

/**
 * Load saved SePay config from AsyncStorage or fallback to defaults
 */
export async function loadSePayConfig(): Promise<SePayConfig> {
  try {
    const raw = await AsyncStorage.getItem(SEPAY_CONFIG_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return { ...DEFAULT_SEPAY_CONFIG, ...parsed };
    }
  } catch {}
  return DEFAULT_SEPAY_CONFIG;
}

/**
 * Save customized SePay config to AsyncStorage
 */
export async function saveSePayConfig(config: SePayConfig): Promise<void> {
  try {
    await AsyncStorage.setItem(SEPAY_CONFIG_STORAGE_KEY, JSON.stringify(config));
  } catch (error) {
    console.error('Failed to save SePay config:', error);
  }
}

/**
 * Generate official SePay VietQR Image URL
 * Docs: https://sepay.vn/tai-lieu-tich-hop-sepay/
 */
export function generateSePayQrUrl(params: {
  bank: string;
  accountNumber: string;
  amount: number;
  description: string;
  template?: 'compact' | 'qronly' | 'template';
}): string {
  const { bank, accountNumber, amount, description, template = 'compact' } = params;
  const cleanBank = encodeURIComponent(bank.trim());
  const cleanAcc = encodeURIComponent(accountNumber.trim());
  const cleanAmount = Math.max(0, Math.floor(amount));
  const cleanDes = encodeURIComponent(description.trim());

  return `https://qr.sepay.vn/img?acc=${cleanAcc}&bank=${cleanBank}&amount=${cleanAmount}&des=${cleanDes}&template=${template}`;
}

/**
 * Check transaction status via SePay User API or Webhook
 * Docs: https://my.sepay.vn/userapi/transactions/list
 */
export async function checkSePayTransaction(params: {
  orderCode: string;
  expectedAmount: number;
  apiKey?: string;
}): Promise<{ isPaid: boolean; transaction?: any; reason?: string; errorType?: string }> {
  const { orderCode, expectedAmount, apiKey } = params;

  // Check if API key is provided
  if (!apiKey || apiKey.trim().length === 0) {
    return {
      isPaid: false,
      reason: 'Chưa cấu hình SePay API Token. Vui lòng bấm vào nút "🔗 my.sepay.vn" trên góc thẻ để dán API Token.',
      errorType: 'MISSING_API_KEY',
    };
  }

  // 1. First attempt: call backend verification (which connects to my.sepay.vn without browser CORS limits)
  try {
    const backendVerify = await apiService.verifySepayTransaction({
      orderCode,
      expectedAmount,
      apiKey: apiKey?.trim(),
    });
    if (backendVerify?.data?.isPaid) {
      return { isPaid: true, transaction: backendVerify.data.transaction };
    }
  } catch {}

  // 2. Second attempt: Direct call to https://my.sepay.vn/userapi/transactions/list
  try {
    const response = await fetch('https://my.sepay.vn/userapi/transactions/list?limit=20', {
      headers: {
        Authorization: `Bearer ${apiKey.trim()}`,
        'Content-Type': 'application/json',
      },
    });

    if (response.status === 401 || response.status === 403) {
      return {
        isPaid: false,
        reason: 'SePay API Token không chính xác hoặc chưa được kích hoạt (Lỗi 401/403). Vui lòng kiểm tra lại mã Token tại my.sepay.vn.',
        errorType: 'INVALID_API_KEY',
      };
    }

    if (response.ok) {
      const json = await response.json();
      const transactions: any[] = json?.transactions || json?.data || [];
      
      if (transactions.length === 0) {
        return {
          isPaid: false,
          reason: 'SePay chưa ghi nhận giao dịch nào gần đây trên tài khoản ngân hàng của bạn. Vui lòng đợi 10-30 giây để ngân hàng gửi thông báo biến động số dư sang SePay.',
          errorType: 'NO_TRANSACTIONS',
        };
      }

      const match = transactions.find((tx: any) => {
        const content = String(tx.transaction_content || tx.content || '').toUpperCase();
        const code = String(tx.code || '').toUpperCase();
        const amountIn = Number(tx.amount_in || tx.transferAmount || 0);
        const isCodeMatch = content.includes(orderCode.toUpperCase()) || code.includes(orderCode.toUpperCase());
        const isAmountMatch = amountIn >= expectedAmount;
        return isCodeMatch && isAmountMatch;
      });

      if (match) {
        return { isPaid: true, transaction: match };
      } else {
        return {
          isPaid: false,
          reason: `Đã kết nối SePay thành công, nhưng chưa tìm thấy giao dịch nào có nội dung chứa mã [${orderCode}].\n\nVui lòng kiểm tra xem bạn đã nhập đúng mã nội dung chuyển khoản [${orderCode}] khi quét mã chưa.`,
          errorType: 'CODE_NOT_FOUND',
        };
      }
    }
  } catch (err: any) {
    console.warn('my.sepay.vn direct check error:', err);
    // Likely CORS blocked in browser environment
    return {
      isPaid: false,
      reason: `Trình duyệt chặn kết nối trực tiếp đến SePay (CORS). Bạn có thể bấm "Duyệt thủ công" bên dưới để hoàn tất ngay nếu bạn đã chuyển khoản thành công.`,
      errorType: 'CORS_OR_NETWORK',
    };
  }

  // 3. Third attempt: check backend status if webhook received
  try {
    const backendRes = await apiService.checkSepayStatus(orderCode);
    if (backendRes?.data?.isPaid) {
      return { isPaid: true, transaction: backendRes.data.order };
    }
  } catch {}

  return {
    isPaid: false,
    reason: `Chưa tìm thấy giao dịch chuyển khoản cho mã [${orderCode}]. Vui lòng đợi trong giây lát để hệ thống cập nhật.`,
  };
}
