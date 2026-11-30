import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { SupabaseService } from '../database/supabase.service';

export const SEPAY_PACKAGES = [
  { id: 'gem_pkg_10k', name: 'Gói Thử Nghiệm', priceVnd: 10_000, gems: 50 },
  { id: 'gem_pkg_20k', name: 'Túi Kim Cương', priceVnd: 20_000, gems: 135 },
  { id: 'gem_pkg_50k', name: 'Hòm Kim Cương', priceVnd: 50_000, gems: 410 },
  { id: 'gem_pkg_100k', name: 'Rương Kim Cương', priceVnd: 100_000, gems: 980 },
  { id: 'gem_pkg_200k', name: 'Kho Báu Hoàng Gia', priceVnd: 200_000, gems: 2_600 },
  { id: 'gem_pkg_500k', name: 'Đại Hộp Kim Cương', priceVnd: 500_000, gems: 7_500 },
] as const;

export interface SepayWebhookPayload {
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

interface SepayOrderRow {
  order_code: string;
  package_id: string;
  amount_vnd: number;
  gems: number;
  status: 'PENDING' | 'COMPLETED' | 'EXPIRED' | 'FAILED';
  expires_at: string;
  completed_at: string | null;
}

@Injectable()
export class SepayService {
  private readonly webhookSecret = process.env.SEPAY_WEBHOOK_SECRET?.trim();
  private readonly bankCode = process.env.SEPAY_BANK_CODE?.trim().toUpperCase();
  private readonly accountNumber = process.env.SEPAY_ACCOUNT_NUMBER?.trim();
  private readonly accountName = process.env.SEPAY_ACCOUNT_NAME?.trim();

  constructor(private readonly supabase: SupabaseService) {}

  listPackages() {
    return SEPAY_PACKAGES.map(item => ({ ...item }));
  }

  configurationStatus() {
    const bankConfigured = Boolean(this.bankCode && this.accountNumber);
    const webhookSecretConfigured = Boolean(this.webhookSecret);
    return {
      ready: bankConfigured && webhookSecretConfigured,
      bankConfigured,
      webhookSecretConfigured,
    };
  }

  async createOrder(userId: string, packageId: string) {
    const selected = SEPAY_PACKAGES.find(item => item.id === packageId);
    if (!selected) throw new BadRequestException('Gói nạp không hợp lệ');
    this.assertPaymentConfiguration();

    const orderCode = `ARC${randomBytes(6).toString('hex').toUpperCase()}`;
    const expiresAt = new Date(Date.now() + 15 * 60_000).toISOString();
    const { data, error } = await this.supabase.adminClient()
      .from('sepay_orders')
      .insert({
        order_code: orderCode,
        user_id: userId,
        package_id: selected.id,
        amount_vnd: selected.priceVnd,
        gems: selected.gems,
        expires_at: expiresAt,
      })
      .select('order_code,package_id,amount_vnd,gems,status,expires_at,completed_at')
      .single();
    if (error) throw new ServiceUnavailableException(`Không tạo được đơn SePay: ${error.message}`);

    return this.presentOrder(data as SepayOrderRow, true);
  }

  async getOrder(userId: string, orderCode: string) {
    const normalizedCode = this.normalizeOrderCode(orderCode);
    const client = this.supabase.adminClient();
    const { data, error } = await client
      .from('sepay_orders')
      .select('order_code,package_id,amount_vnd,gems,status,expires_at,completed_at')
      .eq('order_code', normalizedCode)
      .eq('user_id', userId)
      .maybeSingle();
    if (error) throw new ServiceUnavailableException(`Không đọc được đơn SePay: ${error.message}`);
    if (!data) throw new NotFoundException('Không tìm thấy đơn SePay');

    const order = data as SepayOrderRow;
    if (order.status === 'PENDING' && new Date(order.expires_at).getTime() <= Date.now()) {
      const { data: expired, error: expiryError } = await client
        .from('sepay_orders')
        .update({ status: 'EXPIRED', updated_at: new Date().toISOString() })
        .eq('order_code', normalizedCode)
        .eq('user_id', userId)
        .eq('status', 'PENDING')
        .select('order_code,package_id,amount_vnd,gems,status,expires_at,completed_at')
        .single();
      if (expiryError) throw new ServiceUnavailableException(`Không cập nhật được đơn SePay: ${expiryError.message}`);
      return this.presentOrder(expired as SepayOrderRow, false);
    }
    return this.presentOrder(order, false);
  }

  async handleWebhook(
    payload: SepayWebhookPayload,
    rawBody: Buffer | undefined,
    signature: string | undefined,
    timestampHeader: string | undefined,
  ) {
    this.verifyWebhook(rawBody, signature, timestampHeader);
    this.assertPaymentConfiguration();

    if (payload.transferType !== 'in') return { success: true, ignored: true };
    // SePay's dashboard sends a signed payload with id=0 for "Gửi thử".
    // Treat it as a dry run and never write it to the payment ledger.
    if (payload.id === 0) return { success: true, test: true };
    if (!Number.isSafeInteger(payload.id) || payload.id <= 0) {
      throw new BadRequestException('SePay transaction id không hợp lệ');
    }
    if (!Number.isSafeInteger(payload.transferAmount) || payload.transferAmount <= 0) {
      throw new BadRequestException('Số tiền SePay không hợp lệ');
    }
    if (this.normalizeAccount(payload.accountNumber) !== this.normalizeAccount(this.accountNumber!)) {
      throw new ForbiddenException('Giao dịch không thuộc tài khoản nhận tiền đã cấu hình');
    }

    const orderCode = this.extractOrderCode(payload.code, payload.content);
    if (!orderCode) return { success: true, ignored: true };

    const { data: order, error: orderError } = await this.supabase.adminClient()
      .from('sepay_orders')
      .select('amount_vnd,status')
      .eq('order_code', orderCode)
      .maybeSingle();
    if (orderError) throw new ServiceUnavailableException(`Không xác minh được đơn SePay: ${orderError.message}`);
    if (!order) return { success: true, ignored: true };
    if (Number(order.amount_vnd) !== payload.transferAmount) {
      throw new BadRequestException('Số tiền chuyển khoản không khớp đơn hàng');
    }

    const { data, error } = await this.supabase.adminClient().rpc('complete_sepay_order', {
      p_order_code: orderCode,
      p_transaction_id: payload.id,
      p_amount_vnd: payload.transferAmount,
      p_reference_code: payload.referenceCode || '',
      p_payload: payload,
    });
    if (error) throw new BadRequestException(`Không thể hoàn tất đơn SePay: ${error.message}`);
    const result = Array.isArray(data) ? data[0] : data;
    return { success: true, orderCode, credited: Boolean(result?.credited) };
  }

  private verifyWebhook(
    rawBody: Buffer | undefined,
    signature: string | undefined,
    timestampHeader: string | undefined,
  ) {
    if (!this.webhookSecret) {
      throw new ServiceUnavailableException('Backend chưa cấu hình SEPAY_WEBHOOK_SECRET');
    }
    if (!rawBody?.length || !signature || !timestampHeader) {
      throw new UnauthorizedException('Thiếu chữ ký webhook SePay');
    }
    const timestamp = Number(timestampHeader);
    if (!Number.isSafeInteger(timestamp) || Math.abs(Math.floor(Date.now() / 1000) - timestamp) > 300) {
      throw new UnauthorizedException('Webhook SePay đã hết hạn');
    }
    const expected = `sha256=${createHmac('sha256', this.webhookSecret)
      .update(`${timestamp}.`)
      .update(rawBody)
      .digest('hex')}`;
    const actualBuffer = Buffer.from(signature);
    const expectedBuffer = Buffer.from(expected);
    if (actualBuffer.length !== expectedBuffer.length || !timingSafeEqual(actualBuffer, expectedBuffer)) {
      throw new UnauthorizedException('Chữ ký webhook SePay không hợp lệ');
    }
  }

  private assertPaymentConfiguration() {
    if (!this.bankCode || !this.accountNumber) {
      throw new ServiceUnavailableException(
        'Backend chưa cấu hình SEPAY_BANK_CODE và SEPAY_ACCOUNT_NUMBER',
      );
    }
  }

  private normalizeOrderCode(value: string) {
    const normalized = String(value || '').trim().toUpperCase();
    if (!/^ARC[0-9A-F]{12}$/.test(normalized)) {
      throw new BadRequestException('Mã đơn SePay không hợp lệ');
    }
    return normalized;
  }

  private extractOrderCode(code?: string | null, content?: string) {
    const candidates = [code, content];
    for (const candidate of candidates) {
      const match = String(candidate || '')
        .toUpperCase()
        .match(/(?:^|[^A-Z0-9])(ARC[0-9A-F]{12})(?![A-Z0-9])/);
      if (match) return match[1];
    }
    return null;
  }

  private normalizeAccount(value: string) {
    return String(value || '').replace(/[^0-9A-Z]/gi, '').toUpperCase();
  }

  private presentOrder(order: SepayOrderRow, includePaymentDetails: boolean) {
    const response: Record<string, unknown> = {
      orderCode: order.order_code,
      packageId: order.package_id,
      amountVnd: Number(order.amount_vnd),
      gems: Number(order.gems),
      status: order.status,
      expiresAt: order.expires_at,
      completedAt: order.completed_at,
    };
    if (includePaymentDetails) {
      response.bank = {
        code: this.bankCode,
        accountNumber: this.accountNumber,
        ...(this.accountName ? { accountName: this.accountName } : {}),
      };
      const qr = new URLSearchParams({
        acc: this.accountNumber!,
        bank: this.bankCode!,
        amount: String(order.amount_vnd),
        des: order.order_code,
      });
      response.qrUrl = `https://vietqr.app/img?${qr.toString()}`;
    }
    return response;
  }
}
