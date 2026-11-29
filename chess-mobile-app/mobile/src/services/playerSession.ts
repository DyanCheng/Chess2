import { PlayerProfile, PlayerStats } from '../types/player';
import { PlayerProfileResponse, PlayerStatsResponse } from './api/apiService';

export function mapRemoteProfile(remote: PlayerProfileResponse): PlayerProfile {
  return {
    id: remote.id,
    username: remote.username,
    avatarUrl: remote.avatarUrl,
    level: remote.level,
    experience: remote.experience,
    experienceToNextLevel: Math.max(100, remote.level * 1000),
    rating: remote.rating,
    gold: remote.gold,
    gems: remote.gems,
    maxHP: 100,
    currentHP: 100,
    wins: remote.wins,
    losses: remote.losses,
    draws: remote.draws,
    createdAt: remote.createdAt,
    lastOnline: remote.updatedAt,
  };
}

export function mapRemoteStats(remote: PlayerStatsResponse): PlayerStats {
  return {
    totalGames: remote.totalGames,
    winRate: remote.winRate,
    avgGameDuration: remote.avgGameDuration,
    longestWinStreak: remote.longestWinStreak,
    currentWinStreak: remote.currentWinStreak,
    favoriteOpening: remote.favoriteOpening,
    totalCardsUsed: remote.totalCardsUsed,
    totalPiecesCaptured: remote.totalPiecesCaptured,
  };
}
