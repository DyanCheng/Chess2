import {
  createEmptyPlayerStats,
  usePlayerStore,
} from '../src/store/playerStore';
import { mapRemoteProfile, mapRemoteStats } from '../src/services/playerSession';

describe('player session synchronization', () => {
  afterEach(() => {
    usePlayerStore.getState().resetGuestProfile();
  });

  it('maps the backend profile and stats into the mobile model', () => {
    const profile = mapRemoteProfile({
      id: 'user-1',
      email: 'player@example.com',
      username: 'Player',
      avatarUrl: '',
      level: 3,
      experience: 250,
      rating: 1200,
      gold: 50,
      gems: 2,
      wins: 4,
      losses: 2,
      draws: 1,
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-02T00:00:00.000Z',
    });
    const stats = mapRemoteStats({
      totalGames: 7,
      wins: 4,
      losses: 2,
      draws: 1,
      winRate: 57.1,
      rating: 1200,
      avgGameDuration: 180,
      currentWinStreak: 2,
      longestWinStreak: 3,
      favoriteOpening: 'Sicilian',
      totalCardsUsed: 5,
      totalPiecesCaptured: 30,
    });

    expect(profile).toMatchObject({ id: 'user-1', username: 'Player', gold: 50, maxHP: 100 });
    expect(stats).toMatchObject({ totalGames: 7, winRate: 57.1, totalCardsUsed: 5 });
  });

  it('removes account data when returning to guest mode', () => {
    usePlayerStore.getState().setProfile({
      ...usePlayerStore.getState().profile!,
      id: 'user-1',
      username: 'Private account',
      gold: 999,
    });
    usePlayerStore.getState().setStats({
      ...createEmptyPlayerStats(),
      totalGames: 42,
    });

    usePlayerStore.getState().resetGuestProfile();

    expect(usePlayerStore.getState().profile).toMatchObject({
      id: 'guest',
      username: 'Khách',
      gold: 0,
      gems: 0,
    });
    expect(usePlayerStore.getState().stats).toEqual(createEmptyPlayerStats());
  });
});
