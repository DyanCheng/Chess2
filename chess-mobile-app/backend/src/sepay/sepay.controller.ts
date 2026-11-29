import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { SepayService, SePayWebhookPayload, PaymentNotifyPayload } from './sepay.service';

@Controller('api/sepay')
export class SepayController {
  constructor(private readonly sepayService: SepayService) {}

  /**
   * Endpoint for SePay Webhook
   * SePay sends payment notifications here: POST /api/sepay/webhook
   */
  @Post('webhook')
  async receiveWebhook(@Body() payload: SePayWebhookPayload) {
    return this.sepayService.handleWebhook(payload);
  }

  /**
   * Endpoint for frontend to check if order has been paid
   * GET /api/sepay/status/:orderCode
   */
  @Get('status/:orderCode')
  getOrderStatus(@Param('orderCode') orderCode: string) {
    return this.sepayService.getOrderStatus(orderCode);
  }

  /**
   * Endpoint to verify transaction directly with my.sepay.vn
   * POST /api/sepay/verify-transaction
   */
  @Post('verify-transaction')
  async verifyTransaction(@Body() body: { orderCode: string; expectedAmount: number; apiKey?: string }) {
    return this.sepayService.verifyWithSepayApi(body.orderCode, body.expectedAmount, body.apiKey);
  }

  /**
   * Endpoint for mobile app to trigger payment email notification
   * POST /api/sepay/notify
   */
  @Post('notify')
  async sendNotification(@Body() payload: PaymentNotifyPayload) {
    return this.sepayService.sendNotification(payload);
  }
}
