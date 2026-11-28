// ============================================================
// API Service - REST API client
// ============================================================

import { serverConfig } from '../serverConfig';
import { LeaderboardEntry } from '../../types/player';

interface ApiResponse<T> {
  data: T | null;
  error: string | null;
  status: number;
}

export interface AuthSessionResponse {
  user: { id: string; email: string; username: string };
  accessToken: string | null;
  refreshToken: string | null;
}

export interface PlayerProfileResponse {
  id: string;
  email: string;
  username: string;
  created_at: string;
  updated_at: string;
  isAdmin: boolean;
}

export interface AdminOverviewResponse {
  users: number;
  matches: number;
  activeShopItems: number;
  inactiveShopItems: number;
}

export interface AdminUser {
  id: string;
  email: string;
  createdAt: string;
  blocked: boolean;
  profile: {
    username: string;
    display_name: string;
    level: number;
    experience: number;
  } | null;
}

export interface AdminMatch {
  id: string;
  match_type: string;
  status: string;
  created_at: string;
  ended_at: string | null;
  end_reason: string | null;
  match_players: Array<{
    user_id: string;
    color: string;
    profiles: { username: string } | null;
  }>;
}

export interface AdminShopItem {
  id: string;
  name: string;
  description: string | null;
  item_type: 'SKIN' | 'CURRENCY_PACK' | 'CARD';
  price: number;
  currency_type: 'GOLD' | 'GEM';
  stock: number | null;
  is_active: boolean;
  reward_currency: number;
  reward_gems: number;
  is_repeatable: boolean;
}

export interface AdminShopItemInput {
  name: string;
  description: string;
  itemType: 'SKIN' | 'CURRENCY_PACK';
  price: number;
  currencyType: 'GOLD' | 'GEM';
  stock: number | null;
  isActive: boolean;
  rewardCurrency: number;
  rewardGems: number;
  isRepeatable: boolean;
}

export interface GameModeDefinition {
  id: string;
  code: string;
  name: string;
  description: string | null;
  rules: Record<string, unknown> | null;
  sortOrder: number;
  demoPreview: {
    displayName: string;
    avatarUrl: string | null;
    rankPoints: number;
    tierCode: string;
    tierName: string;
    wins: number;
    losses: number;
    draws: number;
  } | null;
}

export interface RankScreenData {
  season: {
    id: string;
    name: string;
    startAt: string;
    endAt: string;
  };
  rank: {
    id: string;
    rankPoints: number;
    wins: number;
    losses: number;
    draws: number;
    updatedAt: string;
    tier: {
      id: string;
      code: string;
      name: string;
      minPoints: number;
      order: number;
    };
  };
  history: Array<{
    id: string;
    matchId: string | null;
    pointsBefore: number;
    pointsChange: number;
    pointsAfter: number;
    createdAt: string;
  }>;
}

export interface PuzzleProgressResponse {
  today: string;
  dailyPuzzleId: string;
  completedPuzzleIds: string[];
  unlockedPuzzleId: string | null;
  currentStreak: number;
  bestStreak: number;
  lastDailySolvedOn: string | null;
}

export interface TacticalPuzzleDefinition {
  id: string;
  chapter: number;
  chapterTitle: string;
  title: string;
  theme: string;
  difficulty: 'Dễ' | 'Trung bình' | 'Khó';
  fen: string;
  solution: string;
  prompt: string;
  hint: string;
  requiresCheckmate: boolean;
}

export interface PuzzleCatalogResponse {
  puzzles: TacticalPuzzleDefinition[];
}

export interface EndgameLessonDefinition {
  id: string;
  chapter: number;
  title: string;
  theme: string;
  description: string;
  objective: string;
  hint: string;
  fen: string;
  playerColor: 'w' | 'b';
  goal: 'promotion' | 'philidor-check';
  targetMove?: string;
}

export interface EndgameCatalogResponse {
  lessons: EndgameLessonDefinition[];
}

export interface EndgameProgressResponse {
  completedLessonIds: string[];
  unlockedLessonId: string | null;
}

export interface EndgameEngineMoveResponse {
  moveUci: string;
  fen: string;
  isCheckmate: boolean;
  isDraw: boolean;
}

export interface RankedMistake {
  moveNumber: number;
  color: 'w' | 'b';
  playedMove: string;
  bestMove: string;
  bestMoveUci: string;
  classification: 'BLUNDER' | 'MISTAKE' | 'INACCURACY';
  centipawnLoss: number;
  fenBefore: string;
  explanation: string;
}

export interface RankedGameAnalysis {
  id: string;
  playedAt: string;
  result: 'win' | 'loss' | 'draw';
  engineDepth?: number;
  mistakes: RankedMistake[];
  analysisError: string | null;
}

export interface ModeCatalogResponse {
  modes: GameModeDefinition[];
  season: RankScreenData['season'] | null;
}

export interface IapProductDefinition {
  productId: string;
  gold: number;
  gems: number;
}

export interface WalletResponse {
  gold: number;
  gems: number;
  updatedAt: string;
}

export interface IapSyncResponse {
  creditedPurchases: number;
  wallet: WalletResponse;
}

export interface ShopCatalogItem {
  id: string;
  name: string;
  description: string;
  itemType: 'CARD' | 'SKIN' | 'CURRENCY_PACK';
  referenceId: string | null;
  price: number;
  currencyType: 'GOLD' | 'GEM';
  stock: number | null;
  isActive: boolean;
  ownedQuantity: number;
  isOwned: boolean;
  canPurchaseMultiple: boolean;
  rewardCurrency: number;
  rewardGems: number;
  card: {
    id: string;
    name: string;
    description: string | null;
    effectType: string;
    value: number;
  } | null;
}

export interface ShopPurchaseResponse {
  purchase: {
    id: string;
    itemId: string;
    itemName: string;
    itemType: ShopCatalogItem['itemType'];
    referenceId: string | null;
    quantity: number;
    totalPrice: number;
    currencyType: ShopCatalogItem['currencyType'];
    replayed: boolean;
  };
  wallet: {
    gold: number;
    gems: number;
  };
  inventory: {
    itemId: string;
    ownedQuantity: number;
    cardId: string | null;
    cardQuantity: number;
    card: {
      id: string;
      name: string;
      description: string;
      effectType: string;
      value: number;
      quantity: number;
    } | null;
  };
  rewards: {
    gold: number;
    gems: number;
  };
}

class ApiService {
  private token: string | null = null;

  setToken(token: string) {
    this.token = token;
  }

  clearToken() {
    this.token = null;
  }

  getToken() {
    return this.token;
  }

  private async request<T>(
    method: string,
    endpoint: string,
    body?: any
  ): Promise<ApiResponse<T>> {
    try {
      const baseUrl = await serverConfig.getUrl();
      if (!baseUrl) return { data: null, error: 'Chưa cấu hình máy chủ trong Cài đặt', status: 0 };
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      };
      if (this.token) {
        headers['Authorization'] = `Bearer ${this.token}`;
      }

      const response = await fetch(`${baseUrl}${endpoint}`, {
        method,
        headers,
        body: body ? JSON.stringify(body) : undefined,
      });

      const data = await response.json();
      return { data: response.ok ? data : null, error: response.ok ? null : data?.message || `HTTP ${response.status}`, status: response.status };
    } catch (error: any) {
      return { data: null, error: error.message, status: 0 };
    }
  }

  // Auth endpoints
  async login(email: string, password: string) {
    return this.request<AuthSessionResponse>('POST', '/auth/login', { email, password });
  }

  async register(email: string, password: string, username: string) {
    return this.request<AuthSessionResponse>('POST', '/auth/register', { email, password, username });
  }

  async refreshSession(refreshToken: string) {
    return this.request<AuthSessionResponse>('POST', '/auth/refresh', { refreshToken });
  }

  // Player endpoints
  async getProfile() {
    return this.request<PlayerProfileResponse>('GET', '/player/profile');
  }

  async getAdminOverview() {
    return this.request<AdminOverviewResponse>('GET', '/admin/overview');
  }

  async getAdminUsers(page = 1, limit = 25) {
    return this.request<{ users: AdminUser[]; page: number; limit: number }>(
      'GET',
      `/admin/users?page=${page}&limit=${limit}`,
    );
  }

  async setAdminUserBlocked(userId: string, blocked: boolean) {
    return this.request<{ id: string; blocked: boolean }>(
      'PATCH',
      `/admin/users/${encodeURIComponent(userId)}/block`,
      { blocked },
    );
  }

  async getAdminMatches(page = 1, limit = 25) {
    return this.request<{ matches: AdminMatch[]; page: number; limit: number }>(
      'GET',
      `/admin/matches?page=${page}&limit=${limit}`,
    );
  }

  async deleteAdminMatch(matchId: string) {
    return this.request<{ id: string }>(
      'DELETE',
      `/admin/matches/${encodeURIComponent(matchId)}`,
    );
  }

  async getAdminShopItems() {
    return this.request<{ items: AdminShopItem[] }>('GET', '/admin/shop/items');
  }

  async createAdminShopItem(item: AdminShopItemInput) {
    return this.request<AdminShopItem>('POST', '/admin/shop/items', item);
  }

  async updateAdminShopItem(itemId: string, item: AdminShopItemInput) {
    return this.request<AdminShopItem>(
      'PATCH',
      `/admin/shop/items/${encodeURIComponent(itemId)}`,
      item,
    );
  }

  async setAdminShopItemActive(itemId: string, isActive: boolean) {
    return this.request<{ id: string; is_active: boolean }>(
      'PATCH',
      `/admin/shop/items/${encodeURIComponent(itemId)}/active`,
      { isActive },
    );
  }

  async updateProfile(data: any) {
    return this.request('PUT', '/player/profile', data);
  }

  async getStats() {
    return this.request('GET', '/player/stats');
  }

  async getLeaderboard(limit: number = 50) {
    return this.request<LeaderboardEntry[]>('GET', `/player/leaderboard?limit=${limit}`);
  }

  async getActiveModes() {
    return this.request<ModeCatalogResponse>('GET', '/modes');
  }

  async getMyRank() {
    return this.request<RankScreenData>('GET', '/rank/me');
  }

  async getPuzzleProgress() {
    return this.request<PuzzleProgressResponse>('GET', '/puzzles/progress');
  }

  async getPuzzleCatalog() {
    return this.request<PuzzleCatalogResponse>('GET', '/puzzles/catalog');
  }

  async completePuzzle(puzzleId: string, solutionUci: string, dailyChallenge: boolean) {
    return this.request<PuzzleProgressResponse>('POST', '/puzzles/complete', {
      puzzleId,
      solutionUci,
      dailyChallenge,
    });
  }

  async getEndgameCatalog() {
    return this.request<EndgameCatalogResponse>('GET', '/endgames/catalog');
  }

  async getEndgameProgress() {
    return this.request<EndgameProgressResponse>('GET', '/endgames/progress');
  }

  async getEndgameEngineMove(lessonId: string, fen: string) {
    return this.request<EndgameEngineMoveResponse>('POST', '/endgames/engine-move', {
      lessonId,
      fen,
    });
  }

  async completeEndgameLesson(lessonId: string, movesUci: string[]) {
    return this.request<EndgameProgressResponse>('POST', '/endgames/complete', {
      lessonId,
      movesUci,
    });
  }

  // Game endpoints. New PvP games are created by the authenticated
  // Socket.IO matchmaking flow, not by a client-controlled REST payload.
  async getGameHistory(page: number = 1, limit: number = 20) {
    return this.request<{ matches: Array<{
      id: string; match_type: 'PVP' | 'PVE'; mode_config: {
        gameModeCode?: string; pveWinner?: 'PLAYER' | 'BOT' | 'DRAW';
      };
      status: string; winner_id: string | null; created_at: string;
      match_players: Array<{ user_id: string; color: 'WHITE' | 'BLACK' }>;
    }> }>('GET', `/matches/history?page=${page}&limit=${limit}`);
  }

  async getGameDetails(gameId: string) {
    return this.request('GET', `/game/${gameId}`);
  }

  async createPveGame(gameModeCode: 'BOSS_HUNT' | 'MAGIC_WAR', difficulty: 'EASY' | 'MEDIUM' | 'HARD' = 'MEDIUM') {
    return this.request<{
      gameId: string;
      whitePlayerId: string;
      blackPlayerId: string;
      gameModeCode: string;
    }>('POST', '/game/pve', { gameModeCode, difficulty });
  }

  async getRankedMistakes() {
    return this.request<{ matches: RankedGameAnalysis[] }>('GET', '/analysis/ranked-mistakes');
  }

  // Shop endpoints
  async getShopItems() {
    return this.request<{ items: ShopCatalogItem[] }>('GET', '/shop/items');
  }

  async purchaseItem(itemId: string, quantity: number, idempotencyKey: string) {
    return this.request<ShopPurchaseResponse>('POST', '/shop/purchase', {
      item_id: itemId,
      quantity,
      idempotency_key: idempotencyKey,
    });
  }

  async getIapProducts() {
    return this.request<{ products: IapProductDefinition[] }>('GET', '/iap/products');
  }

  async getWallet() {
    return this.request<WalletResponse>('GET', '/iap/wallet');
  }

  async syncIapPurchases() {
    return this.request<IapSyncResponse>('POST', '/iap/sync');
  }

  // Card endpoints
  async getOwnedCards() {
    return this.request('GET', '/cards/owned');
  }

  async getAllCards() {
    return this.request('GET', '/cards/all');
  }
}

export const apiService = new ApiService();
