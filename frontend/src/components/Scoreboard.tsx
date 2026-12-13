'use client';

import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { RoomState } from '../hooks/useGameSocket';
import { Play, Pause, Square, WifiOff, BookOpen, Trophy, ChevronDown, Award } from 'lucide-react';

interface ScoreboardProps {
  roomState: RoomState;
  playerId: string;
  onPauseGame: () => void;
  onResumeGame: () => void;
  onEndGame: () => void;
}

export default function Scoreboard({ roomState, playerId, onPauseGame, onResumeGame, onEndGame }: ScoreboardProps) {
  const [activeTab, setActiveTab] = useState<'standings' | 'words'>('standings');
  const [expandedPlayerId, setExpandedPlayerId] = useState<string | null>(null);

  const session = roomState.gameSession;
  const isHost = roomState.hostId === playerId;
  const activePlayers = roomState.playerStates.filter((p) => p.status === 'ACTIVE');

  // Collect all moves and group words per player
  const moves = roomState.moves || [];
  
  // Extract all formed words with player info
  const allFormedWords: {
    word: string;
    definition: string;
    points: number;
    playerId: string;
    username: string;
    timestamp: string;
  }[] = [];

  moves.forEach((move) => {
    if (move.wordsFormed && Array.isArray(move.wordsFormed)) {
      move.wordsFormed.forEach((w) => {
        allFormedWords.push({
          word: w.word,
          definition: w.definition,
          points: w.points,
          playerId: move.playerId,
          username: move.player?.username || 'Player',
          timestamp: move.timestamp,
        });
      });
    }
  });

  // Timer local tick calculation
  const [timeLeft, setTimeLeft] = useState<number>(0);

  useEffect(() => {
    if (!session || !session.timerExpiresAt || roomState.status === 'PAUSED') {
      setTimeLeft(0);
      return;
    }

    const calculateTimeLeft = () => {
      const expiry = new Date(session.timerExpiresAt!).getTime();
      const now = Date.now();
      const diff = Math.max(0, Math.ceil((expiry - now) / 1000));
      setTimeLeft(diff);
    };

    calculateTimeLeft(); // initial run
    const interval = setInterval(calculateTimeLeft, 250);

    return () => clearInterval(interval);
  }, [session?.timerExpiresAt, roomState.status]);

  const togglePlayerExpanded = (pId: string) => {
    setExpandedPlayerId((prev) => (prev === pId ? null : pId));
  };

  return (
    <div className="w-full space-y-5">
      {/* Turn timer indicator (if active) */}
      {session && roomState.status !== 'FINISHED' && (
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className={`p-5 rounded-2xl glass-panel relative overflow-hidden flex flex-col items-center justify-center text-center border ${
            roomState.status === 'PAUSED'
              ? 'border-amber-500/20'
              : timeLeft <= 5
              ? 'border-rose-500/30'
              : 'border-white/5'
          }`}
        >
          {/* Dynamic Progress Bar */}
          {roomState.status === 'ACTIVE' && (
            <div className="absolute bottom-0 left-0 right-0 h-1.5 bg-slate-800">
              <motion.div
                className={`h-full ${timeLeft <= 5 ? 'bg-rose-500' : 'bg-purple-500'}`}
                initial={{ width: '100%' }}
                animate={{ width: `${(timeLeft / roomState.turnTimer) * 100}%` }}
                transition={{ duration: 0.25 }}
              />
            </div>
          )}

          <p className="text-[10px] text-muted-foreground font-semibold uppercase tracking-wider">
            {roomState.status === 'PAUSED' ? 'Timer Frozen' : 'Time Remaining'}
          </p>

          {roomState.status === 'PAUSED' ? (
            <h3 className="text-2xl font-extrabold text-amber-400 mt-1 uppercase tracking-wider">
              Paused
            </h3>
          ) : (
            <h3
              className={`text-3xl font-extrabold mt-1 font-mono tracking-tight ${
                timeLeft <= 5 ? 'text-rose-400 animate-pulse' : 'text-cyan-400'
              }`}
            >
              {timeLeft} <span className="text-base font-bold text-muted-foreground">sec</span>
            </h3>
          )}
        </motion.div>
      )}

      {/* Sidebar Navigation Tabs */}
      <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-900/80 border border-white/5">
        <button
          type="button"
          onClick={() => setActiveTab('standings')}
          className={`py-2 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer ${
            activeTab === 'standings'
              ? 'bg-purple-600/30 text-purple-200 border border-purple-500/30'
              : 'text-muted-foreground hover:text-white'
          }`}
        >
          <Trophy className="w-3.5 h-3.5" />
          Standings
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('words')}
          className={`py-2 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer ${
            activeTab === 'words'
              ? 'bg-purple-600/30 text-purple-200 border border-purple-500/30'
              : 'text-muted-foreground hover:text-white'
          }`}
        >
          <BookOpen className="w-3.5 h-3.5" />
          Words ({allFormedWords.length})
        </button>
      </div>

      {/* Tab 1: Leaderboard Standings List */}
      {activeTab === 'standings' && (
        <div className="p-5 rounded-2xl glass-panel space-y-4">
          <h2 className="text-xs font-bold text-white uppercase tracking-wider flex items-center justify-between">
            <span>Leaderboard</span>
            <span className="text-[10px] text-muted-foreground font-medium lowercase">
              {activePlayers.length} players
            </span>
          </h2>

          <div className="space-y-3">
            {activePlayers.map((playerState) => {
              const isPlayerTurn = session?.currentTurnPlayerId === playerState.playerId && roomState.status === 'ACTIVE';
              const isMe = playerState.playerId === playerId;
              const playerWords = allFormedWords.filter((w) => w.playerId === playerState.playerId);
              const isExpanded = expandedPlayerId === playerState.playerId;

              return (
                <div
                  key={playerState.id}
                  className={`rounded-xl border transition-all duration-300 overflow-hidden ${
                    isPlayerTurn
                      ? 'bg-purple-600/10 border-purple-500/40 glow-primary'
                      : 'bg-white/5 border-white/5 hover:border-white/10'
                  }`}
                >
                  {/* Player Summary Header */}
                  <div className="p-3.5 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="flex items-center justify-center font-bold text-xs text-muted-foreground w-4">
                        #{playerState.rank}
                      </div>
                      <div className="relative">
                        <div className="w-8 h-8 rounded-full bg-gradient-to-br from-purple-500 to-indigo-600 flex items-center justify-center font-bold text-xs text-white uppercase">
                          {playerState.player.username.charAt(0)}
                        </div>
                        {playerState.connectionStatus === 'DISCONNECTED' && (
                          <span className="absolute -bottom-0.5 -right-0.5 p-0.5 bg-rose-500 border border-slate-900 rounded-full">
                            <WifiOff className="w-2.5 h-2.5 text-white" />
                          </span>
                        )}
                      </div>
                      <div>
                        <p className="text-xs sm:text-sm font-semibold text-white flex items-center gap-1.5">
                          {playerState.player.username}
                          {playerState.playerId === roomState.hostId && (
                            <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-purple-500/20 text-purple-300 border border-purple-500/30">
                              Host
                            </span>
                          )}
                          {isMe && (
                            <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700">
                              You
                            </span>
                          )}
                        </p>
                        {isPlayerTurn ? (
                          <span className="text-[10px] font-medium text-purple-400 animate-pulse">
                            thinking...
                          </span>
                        ) : (
                          <span className="text-[10px] text-slate-400">
                            {playerWords.length} words formed
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      <div className="text-right">
                        <p className="text-base font-extrabold text-white">
                          {playerState.score}
                        </p>
                        <p className="text-[9px] text-muted-foreground uppercase font-semibold">
                          points
                        </p>
                      </div>

                      {/* Expand Toggle Button */}
                      {playerWords.length > 0 && (
                        <button
                          type="button"
                          onClick={() => togglePlayerExpanded(playerState.playerId)}
                          className="p-1.5 rounded-lg bg-slate-800/80 hover:bg-slate-700 text-slate-300 transition cursor-pointer"
                          title="View formed words"
                        >
                          <ChevronDown className={`w-3.5 h-3.5 transition-transform duration-200 ${isExpanded ? 'rotate-180 text-purple-400' : ''}`} />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Expandable Per-Player Word Breakdown List */}
                  <AnimatePresence>
                    {isExpanded && playerWords.length > 0 && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        className="px-3.5 pb-3 pt-1 border-t border-white/5 bg-black/40 space-y-2"
                      >
                        <p className="text-[10px] font-bold text-purple-300 uppercase tracking-wider flex items-center gap-1">
                          <Award className="w-3 h-3 text-purple-400" />
                          Words Formed by {playerState.player.username}:
                        </p>
                        <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
                          {playerWords.map((w, idx) => (
                            <div key={idx} className="p-2 rounded-lg bg-slate-900/90 border border-purple-500/20 text-xs">
                              <div className="flex items-center justify-between mb-0.5">
                                <span className="font-extrabold text-purple-300 font-mono tracking-wide">
                                  {w.word}
                                </span>
                                <span className="text-[10px] font-bold px-1.5 py-0.2 bg-green-500/10 border border-green-500/20 text-green-400 rounded">
                                  +{w.points} pts
                                </span>
                              </div>
                              <p className="text-[10px] text-slate-300 leading-normal line-clamp-2">
                                {w.definition}
                              </p>
                            </div>
                          ))}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Tab 2: Live Discovered Words Feed & Dictionary */}
      {activeTab === 'words' && (
        <div className="p-5 rounded-2xl glass-panel space-y-3">
          <h2 className="text-xs font-bold text-white uppercase tracking-wider flex items-center justify-between">
            <span className="flex items-center gap-1.5">
              <BookOpen className="w-3.5 h-3.5 text-purple-400" />
              Discovered Words Log
            </span>
            <span className="text-[10px] text-muted-foreground font-medium">
              {allFormedWords.length} words total
            </span>
          </h2>

          {allFormedWords.length === 0 ? (
            <div className="text-center py-8 text-xs text-muted-foreground">
              No words discovered yet. Place letters on the grid to create English words!
            </div>
          ) : (
            <div className="space-y-2.5 max-h-96 overflow-y-auto pr-1">
              {allFormedWords.map((w, idx) => (
                <motion.div
                  key={idx}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="p-3 rounded-xl bg-slate-900/80 border border-purple-500/20 space-y-1"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-sm font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-purple-300 to-cyan-300 tracking-wide">
                      {w.word}
                    </span>
                    <span className="text-[10px] font-bold px-2 py-0.5 bg-green-500/10 border border-green-500/20 text-green-400 rounded-full">
                      +{w.points} pts
                    </span>
                  </div>

                  <p className="text-[11px] text-slate-200 leading-relaxed">
                    {w.definition}
                  </p>

                  <p className="text-[9px] text-purple-300/80 font-medium pt-0.5">
                    Found by <span className="text-white font-bold">{w.username}</span>
                  </p>
                </motion.div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Host Control Actions Panel */}
      {isHost && roomState.status !== 'FINISHED' && (
        <div className="p-5 rounded-2xl glass-panel space-y-3">
          <h2 className="text-xs font-bold text-muted-foreground uppercase tracking-wider">
            Host Controls
          </h2>
          <div className="flex gap-3">
            {roomState.status === 'PAUSED' ? (
              <button
                type="button"
                onClick={onResumeGame}
                className="flex-1 py-3 px-4 rounded-xl text-xs font-bold bg-green-500/20 hover:bg-green-500/30 text-green-400 border border-green-500/30 flex items-center justify-center gap-2 cursor-pointer"
              >
                <Play className="w-3.5 h-3.5 fill-green-400" />
                Resume Game
              </button>
            ) : (
              <button
                type="button"
                onClick={onPauseGame}
                className="flex-1 py-3 px-4 rounded-xl text-xs font-bold bg-amber-500/20 hover:bg-amber-500/30 text-amber-400 border border-amber-500/30 flex items-center justify-center gap-2 cursor-pointer"
              >
                <Pause className="w-3.5 h-3.5 fill-amber-400" />
                Pause Game
              </button>
            )}
            <button
              type="button"
              onClick={onEndGame}
              className="flex-1 py-3 px-4 rounded-xl text-xs font-bold bg-rose-500/20 hover:bg-rose-500/30 text-rose-400 border border-rose-500/30 flex items-center justify-center gap-2 cursor-pointer"
            >
              <Square className="w-3.5 h-3.5 fill-rose-400" />
              Finish Game
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
