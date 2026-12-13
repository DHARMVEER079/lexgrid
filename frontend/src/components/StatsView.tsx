'use client';

import React, { useEffect } from 'react';
import { motion } from 'framer-motion';
import { RoomState } from '../hooks/useGameSocket';
import { Trophy, Award, Calendar, BookOpen, Clock, Hash, RotateCcw } from 'lucide-react';
import confetti from 'canvas-confetti';

interface StatsViewProps {
  roomState: RoomState;
  playerId: string;
  onResetRoom?: () => void;
}

export default function StatsView({ roomState, playerId, onResetRoom }: StatsViewProps) {
  const session = roomState.gameSession;
  const isHost = roomState.hostId === playerId;
  const activePlayers = roomState.playerStates
    .filter((p) => p.status === 'ACTIVE')
    .sort((a, b) => b.score - a.score);

  const winner = activePlayers[0];

  // Confetti explosion on render
  useEffect(() => {
    // Left side burst
    confetti({
      particleCount: 80,
      angle: 60,
      spread: 55,
      origin: { x: 0 },
    });
    // Right side burst
    confetti({
      particleCount: 80,
      angle: 120,
      spread: 55,
      origin: { x: 1 },
    });
  }, []);

  const stats = session?.stats || {
    totalWords: 0,
    longestWord: 'N/A',
    longestWordLength: 0,
    highestMoveScore: 0,
    highestMovePlayerId: '',
    lettersPlaced: 0,
    totalTurns: 0,
    totalTurnTime: 0,
  };

  const highestScorePlayer = roomState.playerStates.find(
    (p) => p.playerId === (stats as any).highestMovePlayerId
  )?.player.username || 'N/A';

  const avgTurnTime = stats.totalTurns > 0 
    ? Math.round((stats.totalTurnTime || 0) / stats.totalTurns) 
    : 0;

  // Words log from session grid/data
  const allScoredWords = session?.scoredWords || [];

  return (
    <div className="max-w-4xl mx-auto px-4 py-8 space-y-6">
      {/* Trophy Winner Banner */}
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="p-8 rounded-2xl glass-panel text-center relative overflow-hidden glow-primary border border-purple-500/20"
      >
        <div className="absolute top-0 left-0 w-full h-full bg-gradient-to-b from-purple-500/5 to-transparent pointer-events-none" />

        <motion.div
          initial={{ y: 20, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ delay: 0.2 }}
          className="mx-auto w-16 h-16 rounded-full bg-purple-500/10 border border-purple-500/20 flex items-center justify-center mb-4 glow-primary"
        >
          <Trophy className="w-8 h-8 text-yellow-400 fill-yellow-400" />
        </motion.div>

        <p className="text-xs text-purple-400 font-bold uppercase tracking-wider">
          Match Completed
        </p>
        <h1 className="text-3xl font-extrabold text-white mt-1">
          {winner ? `${winner.player.username} Wins!` : 'Game Over'}
        </h1>
        <p className="text-muted-foreground text-xs mt-1.5">
          Final Score: <span className="text-white font-bold">{winner?.score || 0} points</span>
        </p>
      </motion.div>

      {/* Grid: Standings Table + Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Standings Table (2/3 width) */}
        <div className="md:col-span-2 space-y-4">
          <div className="p-6 rounded-2xl glass-panel space-y-4">
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <Award className="w-4 h-4 text-purple-400" />
              Final Leaderboard
            </h2>

            <div className="divide-y divide-white/5">
              {activePlayers.map((playerState, idx) => (
                <div key={playerState.id} className="py-3 flex items-center justify-between first:pt-0 last:pb-0">
                  <div className="flex items-center gap-3">
                    <span className={`text-xs font-bold w-4 ${idx === 0 ? 'text-yellow-400' : 'text-muted-foreground'}`}>
                      #{idx + 1}
                    </span>
                    <div className="w-8 h-8 rounded-full bg-slate-800 flex items-center justify-center font-bold text-xs text-slate-300 uppercase">
                      {playerState.player.username.charAt(0)}
                    </div>
                    <span className="text-sm font-semibold text-white">
                      {playerState.player.username}
                    </span>
                  </div>
                  <span className="text-sm font-extrabold text-purple-300">
                    {playerState.score} pts
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* List of Words Formed */}
          <div className="p-6 rounded-2xl glass-panel space-y-4">
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-cyan-400" />
              Words Formed ({allScoredWords.length})
            </h2>

            {allScoredWords.length === 0 ? (
              <p className="text-xs text-muted-foreground py-4 text-center">
                No words were formed in this match.
              </p>
            ) : (
              <div className="flex flex-wrap gap-2 max-h-48 overflow-y-auto pr-2">
                {allScoredWords.map((word, idx) => (
                  <span
                    key={idx}
                    className="px-2.5 py-1 rounded-lg bg-purple-500/10 border border-purple-500/20 text-purple-300 font-mono text-xs font-bold"
                  >
                    {word}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Stats Summary (1/3 width) */}
        <div className="md:col-span-1 space-y-4">
          <div className="p-6 rounded-2xl glass-panel space-y-4">
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <Hash className="w-4 h-4 text-pink-400" />
              Match Stats
            </h2>

            <div className="space-y-4">
              {[
                { label: 'Longest Word', value: stats.longestWord || 'N/A', desc: stats.longestWordLength ? `${stats.longestWordLength} letters` : '' },
                { label: 'Highest Single Move', value: stats.highestMoveScore ? `${stats.highestMoveScore} pts` : '0 pts', desc: `by ${highestScorePlayer}` },
                { label: 'Avg Turn Time', value: avgTurnTime ? `${avgTurnTime}s` : 'N/A', desc: 'seconds' },
                { label: 'Letters Placed', value: stats.lettersPlaced || 0, desc: 'total moves' },
              ].map((item, idx) => (
                <div key={idx} className="flex flex-col border-b border-white/5 pb-3 last:border-0 last:pb-0">
                  <span className="text-[10px] text-muted-foreground font-semibold uppercase tracking-wider">
                    {item.label}
                  </span>
                  <span className="text-base font-bold text-white mt-0.5">
                    {item.value}
                  </span>
                  {item.desc && (
                    <span className="text-[10px] text-muted-foreground mt-0.5">
                      {item.desc}
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* End Lobby Button (Host only) */}
          {isHost && onResetRoom && (
            <button
              onClick={onResetRoom}
              className="w-full py-3.5 px-4 rounded-xl text-sm font-semibold bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white flex items-center justify-center gap-2 transition active:scale-[0.98] glow-primary cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              Return to Lobby
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
