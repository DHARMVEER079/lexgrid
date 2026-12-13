import { useEffect, useRef, useState } from 'react';
import { io, Socket } from 'socket.io-client';

const WS_URL = process.env.NEXT_PUBLIC_WS_URL || 'http://localhost:5000';

export interface RoomState {
  id: string;
  name: string;
  code: string;
  status: 'WAITING' | 'ACTIVE' | 'PAUSED' | 'FINISHED';
  privacy: 'PUBLIC' | 'PRIVATE';
  gridSize: number;
  turnTimer: number;
  maxPlayers: number;
  hostId: string;
  host: { id: string; username: string };
  moves?: {
    id: string;
    playerId: string;
    row: number;
    col: number;
    letter: string;
    timestamp: string;
    wordsFormed: { word: string; definition: string; points: number }[];
    player: { id: string; username: string };
  }[];
  playerStates: {
    id: string;
    playerId: string;
    score: number;
    rank: number;
    status: 'WAITING_APPROVAL' | 'ACTIVE' | 'LEFT';
    connectionStatus: 'CONNECTED' | 'DISCONNECTED';
    player: { id: string; username: string };
  }[];
  gameSession?: {
    id: string;
    grid: (string | null)[][];
    currentTurnPlayerId: string | null;
    timerExpiresAt: string | null;
    pausedAt: string | null;
    scoredWords: string[];
    turnOrder: string[];
    stats: {
      totalWords: number;
      longestWord: string;
      longestWordLength: number;
      highestMoveScore: number;
      highestMovePlayerId: string;
      lettersPlaced: number;
      totalTurns: number;
      totalTurnTime: number;
    };
  } | null;
}

export interface ToastMessage {
  id: string;
  type: 'PLAYER_JOINED' | 'PLAYER_LEFT' | 'WORD_COMPLETED' | 'TURN_TIMEOUT' | 'GAME_STARTED' | 'GAME_PAUSED' | 'GAME_RESUMED' | 'GAME_FINISHED' | 'INFO';
  message: string;
  data?: any;
}

export function useGameSocket(playerId: string | null) {
  const socketRef = useRef<Socket | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [roomState, setRoomState] = useState<RoomState | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Helper to add floating notifications
  const addToast = (type: any, message: string, data?: any) => {
    const id = Math.random().toString(36).substring(2, 9);
    setToasts((prev) => [...prev, { id, type, message, data }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500); // Auto remove toast after 4.5s
  };

  useEffect(() => {
    if (!playerId) {
      if (socketRef.current) {
        socketRef.current.disconnect();
        socketRef.current = null;
        setIsConnected(false);
      }
      return;
    }

    console.log('Connecting to WebSocket server:', WS_URL);
    const socket = io(WS_URL, {
      query: { playerId },
      transports: ['websocket', 'polling'],
      reconnectionAttempts: 20,
      reconnectionDelay: 1000,
    });

    socketRef.current = socket;

    socket.on('connect', () => {
      console.log('WebSocket connected:', socket.id);
      setIsConnected(true);
      setErrorMsg(null);
    });

    socket.on('disconnect', () => {
      console.log('WebSocket disconnected');
      setIsConnected(false);
    });

    socket.on('room_state', (state: RoomState) => {
      console.log('Received room state update:', state);
      setRoomState(state);
    });

    socket.on('player_connected', (data: { playerId: string; username: string }) => {
      addToast('INFO', `${data.username} has reconnected.`);
    });

    socket.on('player_disconnected', (data: { playerId: string; username: string }) => {
      addToast('PLAYER_LEFT', `${data.username} has disconnected.`);
    });

    socket.on('notification', (data: { type: string; message: string; data?: any }) => {
      addToast(data.type, data.message, data.data);
    });

    socket.on('approval_result', (data: { approved: boolean; roomId: string }) => {
      if (!data.approved) {
        addToast('INFO', 'Join request was rejected by host.');
        setRoomState(null);
      } else {
        addToast('INFO', 'Join request approved!');
      }
    });

    socket.on('error', (message: string) => {
      console.error('Socket error:', message);
      setErrorMsg(message);
      setTimeout(() => setErrorMsg(null), 5000);
    });

    return () => {
      socket.disconnect();
      socketRef.current = null;
      setIsConnected(false);
    };
  }, [playerId]);

  const joinRoom = (roomCode: string) => {
    socketRef.current?.emit('join_room', { roomCode, playerId });
  };

  const subscribeRoom = (roomId: string) => {
    socketRef.current?.emit('subscribe_room', { roomId });
  };

  const makeMove = (roomId: string, row: number, col: number, letter: string) => {
    socketRef.current?.emit('make_move', { roomId, playerId, row, col, letter });
  };

  const approveJoin = (roomId: string, targetPlayerId: string, approve: boolean) => {
    socketRef.current?.emit('approve_join', { hostId: playerId, roomId, playerId: targetPlayerId, approve });
  };

  const startGame = (roomId: string) => {
    socketRef.current?.emit('start_game', { hostId: playerId, roomId });
  };

  const pauseGame = (roomId: string) => {
    socketRef.current?.emit('pause_game', { hostId: playerId, roomId });
  };

  const resumeGame = (roomId: string) => {
    socketRef.current?.emit('resume_game', { hostId: playerId, roomId });
  };

  const endGame = (roomId: string) => {
    socketRef.current?.emit('end_game', { hostId: playerId, roomId });
  };

  const leaveRoom = (roomId: string) => {
    socketRef.current?.emit('leave_room', { roomId, playerId });
  };

  return {
    isConnected,
    roomState,
    toasts,
    errorMsg,
    setRoomState,
    joinRoom,
    subscribeRoom,
    makeMove,
    approveJoin,
    startGame,
    pauseGame,
    resumeGame,
    endGame,
    leaveRoom,
  };
}
