'use client';

import React, { useState, useEffect } from 'react';
import UsernameModal from '../components/UsernameModal';
import RoomCreateCard from '../components/RoomCreateCard';
import LobbyView from '../components/LobbyView';
import GameBoard from '../components/GameBoard';
import Scoreboard from '../components/Scoreboard';
import NotificationsFeed from '../components/NotificationsFeed';
import StatsView from '../components/StatsView';
import { useGameSocket } from '../hooks/useGameSocket';
import { LogOut, RefreshCw, Wifi, WifiOff } from 'lucide-react';

export default function Home() {
  const [playerId, setPlayerId] = useState<string | null>(null);
  const [username, setUsername] = useState<string | null>(null);
  const [initialJoinCode, setInitialJoinCode] = useState<string | undefined>(undefined);
  const [isValidatingSession, setIsValidatingSession] = useState(true);

  // Core socket hooks
  const {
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
  } = useGameSocket(playerId);

  // 1. Session Persistence & URL Invite check
  useEffect(() => {
    const cachedPlayerId = localStorage.getItem('lexgrid_player_id');
    const cachedUsername = localStorage.getItem('lexgrid_username');

    // Check URL parameters for invites (e.g. ?join=ABCDEF)
    const params = new URLSearchParams(window.location.search);
    const joinCode = params.get('join');
    if (joinCode) {
      setInitialJoinCode(joinCode.toUpperCase());
    }

    const validateSession = async () => {
      if (cachedPlayerId && cachedUsername) {
        try {
          const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';
          const res = await fetch(`${apiUrl}/auth/session/${cachedPlayerId}`);
          if (res.ok) {
            setPlayerId(cachedPlayerId);
            setUsername(cachedUsername);
          } else {
            // Cache invalid, clear
            localStorage.removeItem('lexgrid_player_id');
            localStorage.removeItem('lexgrid_username');
          }
        } catch (err) {
          console.error('Session validation error, using local fallback:', err);
          // In case server is offline temporarily, keep local cache for reconnection attempts
          setPlayerId(cachedPlayerId);
          setUsername(cachedUsername);
        }
      }
      setIsValidatingSession(false);
    };

    validateSession();
  }, []);

  // 2. Clear query string after room join
  useEffect(() => {
    if (roomState && initialJoinCode) {
      // Clear URL parameter so refreshing does not double-join
      window.history.replaceState({}, document.title, window.location.pathname);
      setInitialJoinCode(undefined);
    }
  }, [roomState, initialJoinCode]);

  // 3. Auto-join on login if invite code is present
  useEffect(() => {
    if (playerId && initialJoinCode && isConnected && !roomState) {
      joinRoom(initialJoinCode);
    }
  }, [playerId, initialJoinCode, isConnected]);

  const handleRegister = (id: string, name: string) => {
    localStorage.setItem('lexgrid_player_id', id);
    localStorage.setItem('lexgrid_username', name);
    setPlayerId(id);
    setUsername(name);
  };

  const handleCreateRoom = async (
    roomName: string,
    gridSize: number,
    turnTimer: number,
    maxPlayers: number,
    privacy: 'PUBLIC' | 'PRIVATE'
  ) => {
    try {
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';
      const res = await fetch(`${apiUrl}/rooms/create`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          hostId: playerId,
          name: roomName,
          gridSize,
          turnTimer,
          maxPlayers,
          privacy,
        }),
      });

      if (!res.ok) throw new Error('Failed to create room');
      const data = await res.ok ? await res.json() : null;

      if (data) {
        subscribeRoom(data.id);
      }
    } catch (err: any) {
      console.error(err);
    }
  };

  const handleJoinRoom = (code: string) => {
    joinRoom(code);
  };

  const handleLogout = () => {
    localStorage.removeItem('lexgrid_player_id');
    localStorage.removeItem('lexgrid_username');
    setPlayerId(null);
    setUsername(null);
    setRoomState(null);
  };

  // Render Loader during startup session checks
  if (isValidatingSession) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center">
        <div className="flex flex-col items-center space-y-3">
          <RefreshCw className="w-8 h-8 text-purple-500 animate-spin" />
          <p className="text-sm font-semibold text-purple-300">Recovering Session...</p>
        </div>
      </div>
    );
  }

  // 1. Authenticate screen
  if (!playerId || !username) {
    return <UsernameModal onRegister={handleRegister} />;
  }

  // 2. Select / Create room screen
  if (!roomState) {
    return (
      <div className="relative">
        <div className="absolute top-4 right-4 z-50 flex items-center gap-2">
          <button
            onClick={handleLogout}
            className="p-2 rounded-xl bg-slate-900 border border-white/5 hover:border-rose-500/30 text-muted-foreground hover:text-rose-400 transition cursor-pointer"
            title="Log Out"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
        <RoomCreateCard
          playerId={playerId}
          onCreateRoom={handleCreateRoom}
          onJoinRoom={handleJoinRoom}
          initialJoinCode={initialJoinCode}
        />
      </div>
    );
  }

  // Active game, lobby, or finish screens
  return (
    <div className="min-h-screen flex flex-col relative pb-12 bg-black/40">
      {/* Top Navbar */}
      <header className="w-full py-4 px-6 glass-panel border-b border-white/5 flex items-center justify-between">
        <h1 
          onClick={() => {
            if (roomState.status === 'FINISHED') setRoomState(null);
          }}
          className="text-lg font-black bg-clip-text text-transparent bg-gradient-to-r from-purple-400 to-cyan-300 font-mono tracking-wide cursor-pointer"
        >
          LexGrid
        </h1>

        <div className="flex items-center gap-4">
          {/* Connection Pulse Indicator */}
          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-slate-900/80 border border-white/5">
            {isConnected ? (
              <>
                <Wifi className="w-3.5 h-3.5 text-green-400" />
                <span className="text-[10px] font-bold text-green-400 uppercase">Live</span>
              </>
            ) : (
              <>
                <WifiOff className="w-3.5 h-3.5 text-rose-400 animate-pulse" />
                <span className="text-[10px] font-bold text-rose-400 uppercase animate-pulse">Offline</span>
              </>
            )}
          </div>

          <button
            onClick={() => {
              leaveRoom(roomState.id);
              setRoomState(null);
            }}
            className="px-3.5 py-1.5 rounded-full bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-300 border border-slate-700 transition cursor-pointer"
          >
            Exit Room
          </button>
        </div>
      </header>

      {/* Main Container */}
      <main className="flex-1 w-full max-w-6xl mx-auto px-4 mt-8">
        {errorMsg && (
          <div className="mb-6 p-4 rounded-xl bg-rose-500/15 border border-rose-500/20 text-rose-400 text-xs font-semibold text-center max-w-xl mx-auto">
            {errorMsg}
          </div>
        )}

        {/* State Routing */}
        {roomState.status === 'WAITING' ? (
          <LobbyView
            roomState={roomState}
            playerId={playerId}
            onStartGame={() => startGame(roomState.id)}
            onApproveJoin={(targetId, approve) => approveJoin(roomState.id, targetId, approve)}
          />
        ) : roomState.status === 'FINISHED' ? (
          <StatsView
            roomState={roomState}
            playerId={playerId}
            onResetRoom={() => setRoomState(null)}
          />
        ) : (
          /* ACTIVE or PAUSED match dashboard */
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 items-start">
            {/* Board Section (2/3 width) */}
            <div className="md:col-span-2">
              <GameBoard
                roomState={roomState}
                playerId={playerId}
                onMakeMove={(row, col, letter) => makeMove(roomState.id, row, col, letter)}
              />
            </div>

            {/* Scoreboard Section (1/3 width) */}
            <div className="md:col-span-1">
              <Scoreboard
                roomState={roomState}
                playerId={playerId}
                onPauseGame={() => pauseGame(roomState.id)}
                onResumeGame={() => resumeGame(roomState.id)}
                onEndGame={() => endGame(roomState.id)}
              />
            </div>
          </div>
        )}
      </main>

      {/* Floating notifications toaster */}
      <NotificationsFeed toasts={toasts} />
    </div>
  );
}
