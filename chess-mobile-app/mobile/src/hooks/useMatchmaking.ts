import { useCallback, useEffect, useRef, useState } from 'react';
import { Socket } from 'socket.io-client';
import { getServerSocket } from '../services/websocket/serverSocket';
import { useAuthStore } from '../store/authStore';
import { MatchmakingStatus } from '../types/game';

export interface MatchmakingOptions {
  queueType: 'RANKED' | 'CASUAL';
  timeControlId: string;
  gameModeCode?: string;
}

export interface FoundMatch {
  gameId: string;
  color: 'w' | 'b';
  opponentId: string;
  playerId: string;
}

export interface MatchCandidateState {
  candidateId: string;
  opponentId: string;
  readyCount: number;
  timeoutSeconds: number;
  ready: boolean;
}

type CandidateEvent = Omit<MatchCandidateState, 'ready'>;

export function useMatchmaking(options: MatchmakingOptions) {
  const [matchStatus, setMatchStatus] = useState<MatchmakingStatus>({
    status: 'cancelled', estimatedWait: 0, playersOnline: 0,
  });
  const [searchTime, setSearchTime] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [match, setMatch] = useState<FoundMatch | null>(null);
  const [candidate, setCandidate] = useState<MatchCandidateState | null>(null);
  const socketRef = useRef<Socket | null>(null);
  const playerRef = useRef<string | null>(null);
  const activeRef = useRef(false);
  const matchedRef = useRef(false);
  const cleanupHandlersRef = useRef<(() => void) | null>(null);

  const cancelSearch = useCallback(() => {
    activeRef.current = false;
    if (!matchedRef.current && socketRef.current && playerRef.current) {
      socketRef.current.emit('matchmaking:leave');
    }
    cleanupHandlersRef.current?.();
    cleanupHandlersRef.current = null;
    if (!matchedRef.current) {
      setCandidate(null);
      setMatchStatus({ status: 'cancelled', estimatedWait: 0, playersOnline: 0 });
    }
  }, []);

  const startSearching = useCallback(async () => {
    if (activeRef.current) return;
    activeRef.current = true;
    matchedRef.current = false;
    setError(null);
    setSearchTime(0);
    setMatch(null);
    setCandidate(null);
    setMatchStatus({ status: 'searching', estimatedWait: 0, playersOnline: 0 });
    try {
      const playerId = useAuthStore.getState().userId;
      if (!playerId) throw new Error('Đăng nhập trước khi chơi PvP.');
      const socket = await getServerSocket();
      if (!activeRef.current) return;
      socketRef.current = socket;
      playerRef.current = playerId;

      const handleFound = (found: Omit<FoundMatch, 'playerId'>) => {
        if (!activeRef.current) return;
        matchedRef.current = true;
        setCandidate(null);
        setMatch({ ...found, playerId });
        setMatchStatus({ status: 'found', estimatedWait: 0, playersOnline: 0, gameId: found.gameId });
      };
      const handleCandidate = (next: CandidateEvent) => {
        if (!activeRef.current) return;
        setCandidate({ ...next, ready: false });
        setMatchStatus({ status: 'candidate', estimatedWait: 0, playersOnline: 0 });
      };
      const handleReadyStatus = (update: { candidateId: string; readyCount: number }) => {
        setCandidate(current => current?.candidateId === update.candidateId
          ? { ...current, readyCount: update.readyCount }
          : current);
      };
      const handleCandidateCancelled = (update: { candidateId: string }) => {
        setCandidate(current => current?.candidateId === update.candidateId ? null : current);
        setMatchStatus({ status: 'searching', estimatedWait: 0, playersOnline: 0 });
      };
      const handleSearching = () => {
        if (!activeRef.current) return;
        setCandidate(null);
        setMatchStatus({ status: 'searching', estimatedWait: 0, playersOnline: 0 });
      };
      const handleError = (reason: { message?: string | string[] }) => {
        if (!activeRef.current) return;
        activeRef.current = false;
        const message = Array.isArray(reason?.message) ? reason.message.join(' · ') : reason?.message;
        setError(message || 'Không thể tìm trận.');
        setCandidate(null);
        setMatchStatus({ status: 'cancelled', estimatedWait: 0, playersOnline: 0 });
        cleanupHandlersRef.current?.();
        cleanupHandlersRef.current = null;
      };

      cleanupHandlersRef.current?.();
      socket.on('matchmaking:found', handleFound);
      socket.on('matchmaking:candidate', handleCandidate);
      socket.on('matchmaking:ready_status', handleReadyStatus);
      socket.on('matchmaking:candidate_cancelled', handleCandidateCancelled);
      socket.on('matchmaking:searching', handleSearching);
      socket.on('exception', handleError);
      cleanupHandlersRef.current = () => {
        socket.off('matchmaking:found', handleFound);
        socket.off('matchmaking:candidate', handleCandidate);
        socket.off('matchmaking:ready_status', handleReadyStatus);
        socket.off('matchmaking:candidate_cancelled', handleCandidateCancelled);
        socket.off('matchmaking:searching', handleSearching);
        socket.off('exception', handleError);
      };
      socket.emit('matchmaking:join', {
        ...options,
        gameModeCode: options.gameModeCode ?? 'STANDARD',
      });
    } catch (reason) {
      if (!activeRef.current) return;
      activeRef.current = false;
      setError(reason instanceof Error ? reason.message : 'Không thể tìm trận.');
      setMatchStatus({ status: 'cancelled', estimatedWait: 0, playersOnline: 0 });
    }
  }, [options.gameModeCode, options.queueType, options.timeControlId]);

  const readyForCandidate = useCallback(() => {
    if (!candidate || !socketRef.current || !activeRef.current) return;
    setCandidate(current => current ? { ...current, ready: true } : current);
    socketRef.current.emit('matchmaking:ready', { candidateId: candidate.candidateId });
  }, [candidate]);

  const changeOpponent = useCallback(() => {
    if (!candidate || !socketRef.current || !activeRef.current) return;
    socketRef.current.emit('matchmaking:skip', { candidateId: candidate.candidateId });
    setCandidate(null);
    setMatchStatus({ status: 'searching', estimatedWait: 0, playersOnline: 0 });
  }, [candidate]);

  useEffect(() => {
    if (matchStatus.status !== 'searching' && matchStatus.status !== 'candidate') return;
    const interval = setInterval(() => setSearchTime(value => value + 1), 1000);
    return () => clearInterval(interval);
  }, [matchStatus.status]);

  useEffect(() => cancelSearch, [cancelSearch]);

  return { matchStatus, searchTime, startSearching, cancelSearch, match, candidate, readyForCandidate, changeOpponent, error };
}