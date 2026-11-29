import { Injectable, Logger } from '@nestjs/common';
import { SupabaseService } from '../database/supabase.service';
import { EmailService } from '../email/email.service';

export interface SePayWebhookPayload {
  id: number;
  gateway: string;
  transactionDate: string;
  accountNumber: string;
  subAccount?: string | null;
  code?: string | null;
  content: string;
  transferType: 'in' | 'out';
  description?: string;
  transferAmount: number;
  referenceCode?: string;
  accumulated?: number;
}

export interface SePayTransactionRecord {
  orderCode: string;
  amount: number;
  gems: number;
  status: 'PENDING' | 'COMPLETED' | 'FAILED';
  paidAt?: string;
  transactionId?: string;
}

export interface PaymentNotifyPayload {
  orderCode: string;
  amount: number;
  gems: number;
  username?: string;
  paymentMethod?: string;
}

@Injectable()
export class SepayService {
  private readonly logger = new Logger(SepayService.name);
  private readonly transactions = new Map<string, SePayTransactionRecord>();

  constructor(
    private readonly supabase: SupabaseService,
    private readonly emailService: EmailService,
  ) {}

  /**
   * Process incoming SePay Webhook
   * Docs: https://sepay.vn/tai-lieu-tich-hop-sepay/
   */
  async handleWebhook(payload: SePayWebhookPayload) {
    this.logger.log(`Received SePay Webhook for ${payload.transferAmount} VND: ${payload.content}`);

    if (payload.transferType !== 'in') {
      return { success: true, message: 'Ignored outgoing transaction' };
    }

    const content = String(payload.content || '').toUpperCase();
    const match = content.match(/ARC\d+/);
    if (!match) {
      this.logger.warn(`No ARC order code found in SePay content: ${content}`);
      return { success: false, message: 'Order code not found in transaction description' };
    }

    const orderCode = match[0];
    const amount = Number(payload.transferAmount || 0);

    // Calculate gems based on top-up package price
    const gems = this.calculateGems(amount);

    this.transactions.set(orderCode, {
      orderCode,
      amount,
      gems,
      status: 'COMPLETED',
      paidAt: payload.transactionDate || new Date().toISOString(),
      transactionId: String(payload.id || payload.referenceCode || Date.now()),
    });

    this.logger.log(`SePay order ${orderCode} verified and completed (+${gems} gems)`);

    // Send email notification asynchronously (don't block webhook response)
    this.emailService.sendPaymentNotification({
      orderCode,
      amount,
      gems,
      paymentMethod: `SePay Webhook (${payload.gateway || 'VietQR'})`,
      paidAt: payload.transactionDate || new Date().toISOString(),
    }).catch(err => this.logger.error(`Email notification failed: ${err.message}`));

    return {
      success: true,
      orderCode,
      creditedGems: gems,
      message: 'Transaction successfully processed',
    };
  }

  /**
   * Check order payment status
   */
  getOrderStatus(orderCode: string) {
    const record = this.transactions.get(orderCode.toUpperCase());
    if (record && record.status === 'COMPLETED') {
      return { isPaid: true, order: record };
    }
    return { isPaid: false };
  }

  /**
   * Directly verify transaction with SePay User API (my.sepay.vn)
   */
  async verifyWithSepayApi(orderCode: string, expectedAmount: number, customApiKey?: string) {
    const apiKey = customApiKey || process.env.SEPAY_API_KEY;
    if (!apiKey || apiKey.trim().length === 0) {
      return { isPaid: false, message: 'Chưa cấu hình SePay API Token' };
    }

    try {
      const response = await fetch('https://my.sepay.vn/userapi/transactions/list?limit=20', {
        headers: {
          Authorization: `Bearer ${apiKey.trim()}`,
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        const text = await response.text();
        this.logger.warn(`my.sepay.vn API error: ${response.status} - ${text}`);
        return { isPaid: false, message: `SePay HTTP ${response.status}` };
      }

      const json: any = await response.json();
      const transactions: any[] = json?.transactions || json?.data || [];

      const match = transactions.find((tx: any) => {
        const content = String(tx.transaction_content || tx.content || '').toUpperCase();
        const code = String(tx.code || '').toUpperCase();
        const amountIn = Number(tx.amount_in || tx.transferAmount || 0);
        const isCodeMatch = content.includes(orderCode.toUpperCase()) || code.includes(orderCode.toUpperCase());
        const isAmountMatch = amountIn >= expectedAmount;
        return isCodeMatch && isAmountMatch;
      });

      if (match) {
        this.logger.log(`Verified transaction with my.sepay.vn for ${orderCode}`);
        const gems = this.calculateGems(expectedAmount);
        this.transactions.set(orderCode.toUpperCase(), {
          orderCode,
          amount: expectedAmount,
          gems,
          status: 'COMPLETED',
          paidAt: match.transaction_date || new Date().toISOString(),
          transactionId: String(match.id || match.reference_number || Date.now()),
        });

        // Trigger email notification
        this.emailService.sendPaymentNotification({
          orderCode,
          amount: expectedAmount,
          gems,
          paymentMethod: `SePay (${match.bank_brand_name || 'Ngân hàng'})`,
          paidAt: match.transaction_date || new Date().toISOString(),
        }).catch(err => this.logger.error(`Email error: ${err.message}`));

        return { isPaid: true, transaction: match, creditedGems: gems };
      }

      return { isPaid: false, message: 'Chưa tìm thấy giao dịch trên my.sepay.vn' };
    } catch (error: any) {
      this.logger.error(`Error querying my.sepay.vn: ${error.message}`);
      return { isPaid: false, message: error.message };
    }
  }

  /**
   * Send payment email notification (called from mobile client)
   */
  async sendNotification(data: PaymentNotifyPayload) {
    this.logger.log(`Sending payment notification for order ${data.orderCode}`);
    const sent = await this.emailService.sendPaymentNotification({
      orderCode: data.orderCode,
      amount: data.amount,
      gems: data.gems,
      username: data.username,
      paymentMethod: data.paymentMethod || 'SePay VietQR',
      paidAt: new Date().toISOString(),
    });
    return { success: sent, message: sent ? 'Email sent' : 'Email failed' };
  }

  /**
   * Calculate gems with promotional bonuses
   */
  private calculateGems(amount: number): number {
    if (amount >= 500000) return 7500; // 5500 + 2000
    if (amount >= 200000) return 2600; // 2000 + 600
    if (amount >= 100000) return 980;  // 800 + 180
    if (amount >= 50000) return 410;   // 350 + 60
    if (amount >= 20000) return 135;   // 120 + 15
    if (amount >= 10000) return 50;
    return Math.floor(amount / 200);
  }
}
