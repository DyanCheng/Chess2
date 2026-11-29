import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Headers,
  Post,
} from '@nestjs/common';
import { AuthService } from '../auth/auth.service';
import { accessTokenFromHeader } from '../auth/token';
import { CardsService } from './cards.service';

interface ConsumeCardBody {
  card_id: string;
  idempotency_key: string;
}

@Controller('cards')
export class CardsController {
  constructor(
    private readonly auth: AuthService,
    private readonly cards: CardsService,
  ) {}

  private async userId(authorization?: string) {
    const user = await this.auth.getUser(accessTokenFromHeader(authorization));
    return user.id;
  }

  @Get('all')
  async all(@Headers('authorization') authorization?: string) {
    return { cards: await this.cards.getAll(await this.userId(authorization)) };
  }

  @Get('owned')
  async owned(@Headers('authorization') authorization?: string) {
    return { cards: await this.cards.getOwned(await this.userId(authorization)) };
  }

  @Post('consume')
  async consume(
    @Headers('authorization') authorization: string,
    @Body() body: ConsumeCardBody,
  ) {
    if (
      !body ||
      typeof body.card_id !== 'string' ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(body.card_id) ||
      typeof body.idempotency_key !== 'string' ||
      body.idempotency_key.length < 8 ||
      body.idempotency_key.length > 128 ||
      !/^[A-Za-z0-9._:-]+$/.test(body.idempotency_key)
    ) {
      throw new BadRequestException('Dữ liệu sử dụng thẻ không hợp lệ');
    }

    return this.cards.consume(
      await this.userId(authorization),
      body.card_id,
      body.idempotency_key,
    );
  }
}