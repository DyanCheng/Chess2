import {
  ConnectedSocket,
  MessageBody,
  OnGatewayDisconnect,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { GameService } from './game.service';
import { MoveDto } from './dto/move.dto';

@WebSocketGateway({ cors: { origin: '*' } })
export class GameGateway implements OnGatewayDisconnect {
  @WebSocketServer()
  server: Server;

  constructor(private readonly gameService: GameService) {}

  handleDisconnect(client: Socket) {
    if (client.data.userId) {
      this.gameService.handleDisconnect(client.data.userId, this.server);
    }
  }

  @SubscribeMessage('game:create_bot')
  handleCreateBotGame(
    @ConnectedSocket() client: Socket,
    @MessageBody()
    payload: {
      difficulty?: 'EASY' | 'MEDIUM' | 'easy' | 'medium';
      initialHp?: number;
    },
  ) {
    const playerId = client.data.userId;
    const session = this.gameService.createBotGame(
      playerId,
      payload?.difficulty || 'EASY',
      payload?.initialHp ?? 100,
    );
    client.join(session.id);
    const serialized = this.gameService.serializeGame(session);
    client.emit('game:state', serialized);
    return { event: 'game:created', data: serialized };
  }

  @SubscribeMessage('game:join')
  async handleJoinGame(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: { gameId: string },
  ) {
    const playerId = client.data.userId;
    client.join(payload.gameId);
    this.gameService.handleReconnect(playerId, this.server);
    const session = this.gameService.joinGame(payload.gameId, playerId);
    const serialized = this.gameService.serializeGame(session);
    this.server.to(payload.gameId).emit('game:state', serialized);
    this.server.to(payload.gameId).emit('game:updated', serialized);
    await this.gameService.flushGame(payload.gameId);
    await this.emitPlayerRewards(payload.gameId);
    return { event: 'game:joined', data: serialized };
  }

  @SubscribeMessage('game:move')
  async handleMove(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: MoveDto | { gameId: string; move: Omit<MoveDto, 'playerId'> },
  ) {
    const nested = 'move' in payload ? payload.move : payload;
    const gameId = payload.gameId || nested.gameId;
    try {
      const result = this.gameService.makeMove({
        ...nested,
        gameId,
        playerId: client.data.userId,
      }, this.server);
      await this.gameService.flushGame(gameId);
      this.server.to(gameId).emit('game:updated', result);
      return { event: 'game:move_ack', data: result };
    } finally {
      await this.gameService.flushGame(gameId);
      await this.emitPlayerRewards(gameId);
    }
  }

  @SubscribeMessage('game:bot_move')
  handleBotMove(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: { gameId: string },
  ) {
    this.gameService.getGameStateForPlayer(payload.gameId, client.data.userId);
    const result = this.gameService.makeBotMove(payload.gameId, this.server);
    return { event: 'game:bot_move_ack', data: result };
  }

  @SubscribeMessage('game:resign')
  async handleResign(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: { gameId: string },
  ) {
    const session = this.gameService.resignGame(
      payload.gameId,
      client.data.userId,
      this.server,
    );
    await this.gameService.flushGame(payload.gameId);
    await this.emitPlayerRewards(payload.gameId);
    const serialized = this.gameService.serializeGame(session);
    this.server.to(payload.gameId).emit('game:updated', serialized);
    return {
      event: 'game:finished',
      data: serialized,
    };
  }

  @SubscribeMessage('game:draw_offer')
  async handleDrawOffer(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: { gameId: string },
  ) {
    const game = this.gameService.getGame(payload.gameId);
    if (!game) return;
    client.to(payload.gameId).emit('game:draw_offer', {
      gameId: payload.gameId,
      offeredBy: client.data.userId,
    });
    return { event: 'game:draw_offer', data: { gameId: payload.gameId, offeredBy: client.data.userId } };
  }

  @SubscribeMessage('game:draw_respond')
  async handleDrawRespond(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: { gameId: string; accepted: boolean },
  ) {
    const game = this.gameService.getGame(payload.gameId);
    if (!game) return;
    if (payload.accepted) {
      const finished = this.gameService.finishGame(payload.gameId, null, 'DRAW_AGREEMENT');
      await this.gameService.flushGame(payload.gameId);
      await this.emitPlayerRewards(payload.gameId);
      const serialized = this.gameService.serializeGame(finished);
      this.server.to(payload.gameId).emit('game:finished', serialized);
      this.server.to(payload.gameId).emit('game:updated', serialized);
      this.server.to(payload.gameId).emit('game:draw_offer_result', {
        gameId: payload.gameId,
        respondedBy: client.data.userId,
        accepted: true,
      });
      return { event: 'game:finished', data: serialized };
    } else {
      this.server.to(payload.gameId).emit('game:draw_offer_result', {
        gameId: payload.gameId,
        respondedBy: client.data.userId,
        accepted: false,
      });
      return { event: 'game:draw_offer_result', data: { gameId: payload.gameId, accepted: false } };
    }
  }

  @SubscribeMessage('game:sync_state')
  async handleSyncState(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: { gameId: string },
  ) {
    this.gameService.handleReconnect(client.data.userId, this.server);
    const serialized = this.gameService.getGameStateForPlayer(
      payload.gameId,
      client.data.userId,
    );
    await this.gameService.flushGame(payload.gameId);
    client.emit('game:state', serialized);
    client.emit('game:updated', serialized);
    const reward = this.gameService.getPlayerRewardResult(payload.gameId, client.data.userId);
    if (reward) client.emit('game:reward', reward);
    return { event: 'game:state', data: serialized };
  }

  private async emitPlayerRewards(gameId: string): Promise<void> {
    const game = this.gameService.getGame(gameId);
    if (!game) return;
    const clients = await this.server.in(gameId).fetchSockets();
    for (const client of clients) {
      const playerId = client.data.userId as string | undefined;
      if (!playerId) continue;
      const reward = this.gameService.getPlayerRewardResult(gameId, playerId);
      if (reward) {
        client.emit('game:reward', reward);
      }
    }
  }
}
