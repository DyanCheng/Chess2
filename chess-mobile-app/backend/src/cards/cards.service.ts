import {
  ConflictException,
  Injectable,
  InternalServerErrorException,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { SupabaseService } from '../database/supabase.service';

@Injectable()
export class CardsService {
  private readonly logger = new Logger(CardsService.name);

  constructor(private readonly supabase: SupabaseService) {}

  async getAll(userId: string) {
    try {
      return await this.supabase.getFunctionCards(userId);
    } catch (error) {
      this.logger.error(
        `Unable to load card catalog: ${error instanceof Error ? error.message : 'unknown error'}`,
      );
      throw new ServiceUnavailableException('Không thể tải danh mục thẻ');
    }
  }

  async getOwned(userId: string) {
    try {
      return await this.supabase.getFunctionCards(userId, true);
    } catch (error) {
      this.logger.error(
        `Unable to load card inventory: ${error instanceof Error ? error.message : 'unknown error'}`,
      );
      throw new ServiceUnavailableException('Không thể tải kho thẻ');
    }
  }

  async consume(userId: string, cardId: string, idempotencyKey: string) {
    try {
      const result = await this.supabase.consumeOwnedCard({ userId, cardId, idempotencyKey });
      return {
        cardId: result.card_id,
        quantity: Number(result.quantity),
        replayed: result.replayed,
      };
    } catch (error) {
      if (!(error instanceof Error)) {
        this.logger.error('Card consumption failed with a non-Error value');
        throw new InternalServerErrorException('Không thể sử dụng thẻ');
      }

      if (error.message.includes('CARD_NOT_OWNED')) {
        throw new ConflictException('Bạn không còn sở hữu thẻ này');
      }
      if (
        error.message.includes('INVALID_CARD_ID') ||
        error.message.includes('INVALID_IDEMPOTENCY_KEY') ||
        error.message.includes('IDEMPOTENCY_KEY_REUSED') ||
        error.message.includes('CARD_INACTIVE')
      ) {
        throw new ConflictException('Yêu cầu sử dụng thẻ không còn hợp lệ');
      }

      this.logger.error(`Card consumption failed: ${error.message}`);
      throw new InternalServerErrorException('Không thể sử dụng thẻ');
    }
  }
}