// ============================================================
// Email Notification Service - Client-side & Backend Dispatcher
// ============================================================

import AsyncStorage from '@react-native-async-storage/async-storage';
import { apiService } from '../api/apiService';

const EMAIL_CONFIG_KEY = '@arcane_chess_email_config';

export interface EmailConfig {
  recipientEmail: string;
  resendApiKey?: string;
}

export const DEFAULT_EMAIL_CONFIG: EmailConfig = {
  recipientEmail: 'panhhh0710@gmail.com',
  resendApiKey: '',
};

export async function loadEmailConfig(): Promise<EmailConfig> {
  try {
    const raw = await AsyncStorage.getItem(EMAIL_CONFIG_KEY);
    if (raw) {
      return { ...DEFAULT_EMAIL_CONFIG, ...JSON.parse(raw) };
    }
  } catch {}
  return DEFAULT_EMAIL_CONFIG;
}

export async function saveEmailConfig(config: EmailConfig): Promise<void> {
  try {
    await AsyncStorage.setItem(EMAIL_CONFIG_KEY, JSON.stringify(config));
  } catch {}
}

export interface PaymentNotificationParams {
  orderCode: string;
  amount: number;
  gems: number;
  username: string;
  paymentMethod?: string;
}

/**
 * Dispatch payment notification email.
 * Tries backend first; falls back to direct Resend API if API key provided.
 */
export async function sendPaymentEmail(params: PaymentNotificationParams): Promise<{
  success: boolean;
  message: string;
}> {
  const emailConfig = await loadEmailConfig();
  const recipient = emailConfig.recipientEmail || 'panhhh0710@gmail.com';

  // 1. Try sending via Backend API
  try {
    const backendRes = await apiService.sendPaymentNotification({
      orderCode: params.orderCode,
      amount: params.amount,
      gems: params.gems,
      username: params.username,
      paymentMethod: params.paymentMethod || 'SePay VietQR',
    });

    if (backendRes?.data?.success) {
      return { success: true, message: `Đã gửi thông báo về ${recipient}` };
    }
  } catch {}

  // 2. Direct Resend API (if configured)
  const resendKey = emailConfig.resendApiKey || process.env.EXPO_PUBLIC_RESEND_API_KEY;
  if (resendKey && resendKey.trim().length > 0) {
    try {
      const paidAt = new Date().toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' });
      const html = `
        <div style="font-family: Arial, sans-serif; background: #0F0A1E; color: #FFF; padding: 24px; border-radius: 12px; max-width: 500px; margin: auto;">
          <h2 style="color: #A855F7; text-align: center;">♟️ Arcane Chess - Nạp Kim Cương Thành Công</h2>
          <div style="text-align: center; margin: 16px 0;">
            <span style="font-size: 36px;">💎</span>
            <h3 style="color: #10B981; margin: 8px 0;">+${params.gems.toLocaleString('vi-VN')} Kim Cương</h3>
          </div>
          <table style="width: 100%; border-collapse: collapse; font-size: 14px; margin-top: 16px;">
            <tr><td style="padding: 6px; color: #9CA3AF;">Mã giao dịch:</td><td style="text-align: right; font-weight: bold; color: #A855F7;">${params.orderCode}</td></tr>
            <tr><td style="padding: 6px; color: #9CA3AF;">Số tiền:</td><td style="text-align: right; font-weight: bold; color: #EF4444;">${params.amount.toLocaleString('vi-VN')} đ</td></tr>
            <tr><td style="padding: 6px; color: #9CA3AF;">Kỳ thủ:</td><td style="text-align: right;">${params.username}</td></tr>
            <tr><td style="padding: 6px; color: #9CA3AF;">Thời gian:</td><td style="text-align: right;">${paidAt}</td></tr>
          </table>
        </div>
      `;

      const response = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${resendKey.trim()}`,
        },
        body: JSON.stringify({
          from: 'Arcane Chess <onboarding@resend.dev>',
          to: [recipient],
          subject: `♟️ Arcane Chess - Nạp Kim Cương Thành Công [${params.orderCode}]`,
          html,
        }),
      });

      if (response.ok) {
        return { success: true, message: `Email đã gửi thành công về ${recipient}` };
      }
    } catch (err: any) {
      console.warn('Direct Resend send error:', err);
    }
  }

  return {
    success: false,
    message: 'Chưa cấu hình dịch vụ gửi email (Resend API hoặc SMTP)',
  };
}
