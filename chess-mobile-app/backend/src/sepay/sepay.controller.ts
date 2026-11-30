import {
  Body,
  Controller,
  Get,
  Headers,
  Param,
  Post,
  RawBodyRequest,
  Req,
} from '@nestjs/common';
import type { Request } from 'express';
import { AuthService } from '../auth/auth.service';
import { accessTokenFromHeader } from '../auth/token';
import { SepayService, SepayWebhookPayload } from './sepay.service';

@Controller('sepay')
export class SepayController {
  constructor(
    private readonly auth: AuthService,
    private readonly sepay: SepayService,
  ) {}

  private async userId(authorization?: string) {
    return (await this.auth.getUser(accessTokenFromHeader(authorization))).id;
  }

  @Get('packages')
  async packages(@Headers('authorization') authorization?: string) {
    await this.userId(authorization);
    return { packages: this.sepay.listPackages() };
  }

  @Get('health')
  health() {
    return this.sepay.configurationStatus();
  }

  @Post('orders')
  async createOrder(
    @Headers('authorization') authorization: string,
    @Body() body: { packageId?: string },
  ) {
    return this.sepay.createOrder(await this.userId(authorization), String(body?.packageId || ''));
  }

  @Get('orders/:orderCode')
  async order(
    @Headers('authorization') authorization: string,
    @Param('orderCode') orderCode: string,
  ) {
    return this.sepay.getOrder(await this.userId(authorization), orderCode);
  }

  @Post('webhook')
  webhook(
    @Req() request: RawBodyRequest<Request>,
    @Headers('x-sepay-signature') signature: string | undefined,
    @Headers('x-sepay-timestamp') timestamp: string | undefined,
    @Body() payload: SepayWebhookPayload,
  ) {
    return this.sepay.handleWebhook(payload, request.rawBody, signature, timestamp);
  }
}
