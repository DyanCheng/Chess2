import { Injectable, Logger } from '@nestjs/common';

export interface PaymentEmailData {
  orderCode: string;
  amount: number;
  gems: number;
  username?: string;
  paymentMethod?: string;
  paidAt?: string;
}

@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);

  /**
   * Send payment confirmation email using native Node https module.
   * Uses Resend API (free tier: 100 emails/day) or falls back to console log.
   *
   * To enable: set RESEND_API_KEY env variable with your Resend.com API key
   * Or set SMTP_* env variables for custom SMTP.
   */
  async sendPaymentNotification(data: PaymentEmailData): Promise<boolean> {
    const recipient = process.env.NOTIFICATION_EMAIL || 'panhhh0710@gmail.com';
    const resendKey = process.env.RESEND_API_KEY;

    const subject = `♟️ Arcane Chess - Nạp Kim Cương Thành Công [${data.orderCode}]`;
    const htmlBody = this.buildPaymentEmailHtml(data);
    const textBody = this.buildPaymentEmailText(data);

    // Method 1: Use Resend API if key is configured
    if (resendKey) {
      return this.sendViaResend(resendKey, recipient, subject, htmlBody, textBody);
    }

    // Method 2: Use Nodemailer SMTP if configured
    const smtpHost = process.env.SMTP_HOST;
    if (smtpHost) {
      return this.sendViaSMTP(recipient, subject, htmlBody, textBody);
    }

    // Method 3: Use built-in fetch to call a simple email webhook/API
    const emailWebhookUrl = process.env.EMAIL_WEBHOOK_URL;
    if (emailWebhookUrl) {
      return this.sendViaWebhook(emailWebhookUrl, recipient, subject, htmlBody, textBody);
    }

    // Fallback: Log the email content (useful for development)
    this.logger.warn('No email provider configured. Set RESEND_API_KEY, SMTP_HOST, or EMAIL_WEBHOOK_URL.');
    this.logger.log(`📧 [SIMULATED EMAIL] To: ${recipient}`);
    this.logger.log(`📧 Subject: ${subject}`);
    this.logger.log(`📧 Body: ${textBody}`);
    return true; // Return true so payment flow isn't blocked
  }

  /**
   * Send email via Resend API (https://resend.com)
   * Free tier: 100 emails/day, no credit card required
   */
  private async sendViaResend(
    apiKey: string,
    to: string,
    subject: string,
    html: string,
    text: string,
  ): Promise<boolean> {
    try {
      const payload = JSON.stringify({
        from: 'Arcane Chess <onboarding@resend.dev>',
        to: [to],
        subject,
        html,
        text,
      });

      const response = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: payload,
      });

      if (response.ok) {
        const result = await response.json();
        this.logger.log(`✅ Email sent via Resend to ${to}, id=${result.id}`);
        return true;
      } else {
        const errText = await response.text();
        this.logger.error(`❌ Resend API error (${response.status}): ${errText}`);
        return false;
      }
    } catch (error: any) {
      this.logger.error(`❌ Resend send failed: ${error.message}`);
      return false;
    }
  }

  /**
   * Send email via SMTP using nodemailer (requires nodemailer package)
   * Set env: SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_FROM
   */
  private async sendViaSMTP(
    to: string,
    subject: string,
    html: string,
    text: string,
  ): Promise<boolean> {
    try {
      // Dynamic import to avoid crash if nodemailer is not installed
      const nodemailer = await import('nodemailer');
      const transporter = nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port: Number(process.env.SMTP_PORT || 587),
        secure: process.env.SMTP_SECURE === 'true',
        auth: {
          user: process.env.SMTP_USER,
          pass: process.env.SMTP_PASS,
        },
      });

      await transporter.sendMail({
        from: process.env.SMTP_FROM || '"Arcane Chess" <noreply@arcanechess.vn>',
        to,
        subject,
        html,
        text,
      });

      this.logger.log(`✅ Email sent via SMTP to ${to}`);
      return true;
    } catch (error: any) {
      this.logger.error(`❌ SMTP send failed: ${error.message}`);
      return false;
    }
  }

  /**
   * Send email via a custom webhook URL (POST)
   */
  private async sendViaWebhook(
    webhookUrl: string,
    to: string,
    subject: string,
    html: string,
    text: string,
  ): Promise<boolean> {
    try {
      const response = await fetch(webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ to, subject, html, text }),
      });

      if (response.ok) {
        this.logger.log(`✅ Email sent via webhook to ${to}`);
        return true;
      } else {
        this.logger.error(`❌ Webhook error (${response.status})`);
        return false;
      }
    } catch (error: any) {
      this.logger.error(`❌ Webhook send failed: ${error.message}`);
      return false;
    }
  }

  /**
   * Build HTML email body for payment notification
   */
  private buildPaymentEmailHtml(data: PaymentEmailData): string {
    const paidAt = data.paidAt || new Date().toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' });
    return `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"></head>
<body style="font-family: 'Segoe UI', Arial, sans-serif; background: #0F0A1E; color: #E5E7EB; padding: 0; margin: 0;">
  <div style="max-width: 520px; margin: 20px auto; background: #1A1230; border-radius: 16px; border: 1px solid #2D2650; overflow: hidden;">
    <!-- Header -->
    <div style="background: linear-gradient(135deg, #7C3AED, #A855F7); padding: 24px; text-align: center;">
      <h1 style="margin: 0; font-size: 24px; color: #FFF;">♟️ Arcane Chess</h1>
      <p style="margin: 6px 0 0; font-size: 13px; color: rgba(255,255,255,0.85);">Xác nhận nạp kim cương thành công</p>
    </div>

    <!-- Content -->
    <div style="padding: 24px;">
      <div style="text-align: center; margin-bottom: 20px;">
        <span style="font-size: 48px;">💎</span>
        <h2 style="color: #A855F7; margin: 8px 0 4px; font-size: 28px;">+${data.gems.toLocaleString('vi-VN')} Kim Cương</h2>
        <p style="color: #9CA3AF; margin: 0; font-size: 13px;">Đã cộng vào tài khoản thành công!</p>
      </div>

      <!-- Details Table -->
      <div style="background: #0F0A1E; border-radius: 12px; padding: 16px; margin-bottom: 16px;">
        <table style="width: 100%; border-collapse: collapse; font-size: 13px;">
          <tr>
            <td style="padding: 8px 0; color: #9CA3AF;">Mã giao dịch:</td>
            <td style="padding: 8px 0; text-align: right; color: #A855F7; font-weight: bold; letter-spacing: 1px;">${data.orderCode}</td>
          </tr>
          <tr>
            <td style="padding: 8px 0; color: #9CA3AF;">Số tiền:</td>
            <td style="padding: 8px 0; text-align: right; color: #EF4444; font-weight: bold;">${data.amount.toLocaleString('vi-VN')} VND</td>
          </tr>
          <tr>
            <td style="padding: 8px 0; color: #9CA3AF;">Kim cương nhận:</td>
            <td style="padding: 8px 0; text-align: right; color: #10B981; font-weight: bold;">💎 ${data.gems.toLocaleString('vi-VN')}</td>
          </tr>
          <tr>
            <td style="padding: 8px 0; color: #9CA3AF;">Tài khoản:</td>
            <td style="padding: 8px 0; text-align: right; color: #E5E7EB; font-weight: 600;">${data.username || 'Kỳ thủ'}</td>
          </tr>
          <tr>
            <td style="padding: 8px 0; color: #9CA3AF;">Phương thức:</td>
            <td style="padding: 8px 0; text-align: right; color: #F59E0B; font-weight: 600;">${data.paymentMethod || 'SePay VietQR'}</td>
          </tr>
          <tr>
            <td style="padding: 8px 0; color: #9CA3AF;">Thời gian:</td>
            <td style="padding: 8px 0; text-align: right; color: #E5E7EB;">${paidAt}</td>
          </tr>
        </table>
      </div>

      <!-- Success Badge -->
      <div style="text-align: center; background: rgba(16, 185, 129, 0.15); border: 1px solid #10B981; border-radius: 8px; padding: 12px;">
        <span style="color: #10B981; font-weight: bold; font-size: 13px;">✅ Giao dịch đã được xác thực tự động bởi hệ thống SePay</span>
      </div>
    </div>

    <!-- Footer -->
    <div style="padding: 16px 24px; border-top: 1px solid #2D2650; text-align: center;">
      <p style="margin: 0; font-size: 11px; color: #6B7280;">
        Email tự động từ Arcane Chess. Vui lòng không trả lời email này.<br/>
        © 2024 Arcane Chess Vietnam. All rights reserved.
      </p>
    </div>
  </div>
</body>
</html>`;
  }

  /**
   * Build plain-text email body
   */
  private buildPaymentEmailText(data: PaymentEmailData): string {
    const paidAt = data.paidAt || new Date().toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' });
    return [
      '♟️ ARCANE CHESS - XÁC NHẬN NẠP KIM CƯƠNG THÀNH CÔNG',
      '=====================================================',
      '',
      `💎 +${data.gems.toLocaleString('vi-VN')} Kim Cương đã được cộng vào tài khoản!`,
      '',
      `Mã giao dịch:  ${data.orderCode}`,
      `Số tiền:       ${data.amount.toLocaleString('vi-VN')} VND`,
      `Kim cương:     ${data.gems.toLocaleString('vi-VN')}`,
      `Tài khoản:     ${data.username || 'Kỳ thủ'}`,
      `Phương thức:   ${data.paymentMethod || 'SePay VietQR'}`,
      `Thời gian:     ${paidAt}`,
      '',
      '✅ Giao dịch đã được xác thực tự động bởi hệ thống SePay.',
      '',
      '---',
      'Email tự động từ Arcane Chess. Vui lòng không trả lời email này.',
    ].join('\n');
  }
}
