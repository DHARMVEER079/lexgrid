'use client';

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { RoomState } from '../hooks/useGameSocket';
import { Copy, Check, Users, ShieldAlert, UserCheck, UserX, Play, Lock, Globe, Timer, Grid } from 'lucide-react';

interface LobbyViewProps {
  roomState: RoomState;
  playerId: string;
  onStartGame: () => void;
  onApproveJoin: (targetPlayerId: string, approve: boolean) => void;
}

export default function LobbyView({ roomState, playerId, onStartGame, onApproveJoin }: LobbyViewProps) {
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const isHost = roomState.hostId === playerId;
  const activePlayers = roomState.playerStates.filter((p) => p.status === 'ACTIVE');
  const waitingApproval = roomState.playerStates.filter((p) => p.status === 'WAITING_APPROVAL');

  const copyToClipboard = (text: string, setCopied: (v: boolean) => void) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const inviteLink = typeof window !== 'undefined' 
    ? `${window.location.origin}?join=${roomState.code}` 
    : '';

  return (
    <div className="max-w-4xl mx-auto px-4 py-8 space-y-6">
      {/* Room Header Info */}
      <motion.div
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        className="p-6 rounded-2xl glass-panel relative overflow-hidden"
      >
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 relative z-10">
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-purple-500/10 border border-purple-500/20 text-purple-300 flex items-center gap-1.5">
                {roomState.privacy === 'PRIVATE' ? (
                  <>
                    <Lock className="w-3 h-3" />
                    Private Room
                  </>
                ) : (
                  <>
                    <Globe className="w-3 h-3" />
                    Public Room
                  </>
                )}
              </span>
              <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-slate-800 border border-slate-700 text-slate-300">
                Lobby
              </span>
            </div>
            <h1 className="text-2xl font-bold text-white flex items-center gap-2">
              {roomState.name || 'LexGrid Room'}
              <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-purple-500/20 text-purple-300 border border-purple-500/30 font-mono">
                Code: {roomState.code}
              </span>
            </h1>
            <p className="text-muted-foreground text-xs">
              Host: <span className="text-white font-medium">{roomState.host.username}</span>
            </p>
          </div>

          {/* Action Buttons to Copy Codes */}
          <div className="flex flex-wrap items-center gap-3">
            <button
              onClick={() => copyToClipboard(roomState.code, setCopiedCode)}
              className="px-4 py-2.5 rounded-xl text-xs font-semibold bg-slate-800/80 hover:bg-slate-700/80 border border-slate-700 text-slate-200 flex items-center gap-2 transition active:scale-[0.98] cursor-pointer"
            >
              {copiedCode ? <Check className="w-3.5 h-3.5 text-green-400" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedCode ? 'Copied Code!' : 'Copy Code'}
            </button>
            <button
              onClick={() => copyToClipboard(inviteLink, setCopiedLink)}
              className="px-4 py-2.5 rounded-xl text-xs font-semibold bg-purple-600/20 hover:bg-purple-600/30 border border-purple-500/30 text-purple-200 flex items-center gap-2 transition active:scale-[0.98] cursor-pointer"
            >
              {copiedLink ? <Check className="w-3.5 h-3.5 text-green-400" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedLink ? 'Copied Link!' : 'Copy Invite Link'}
            </button>
          </div>
        </div>
      </motion.div>

      {/* Grid Settings Summary Card */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: 'Grid Size', value: `${roomState.gridSize} × ${roomState.gridSize}`, icon: Grid, color: 'text-purple-400' },
          { label: 'Turn Timer', value: `${roomState.turnTimer}s`, icon: Timer, color: 'text-cyan-400' },
          { label: 'Capacity', value: `${activePlayers.length}/${roomState.maxPlayers}`, icon: Users, color: 'text-pink-400' },
          { label: 'Status', value: 'Waiting...', icon: ShieldAlert, color: 'text-amber-400' },
        ].map((item, idx) => (
          <motion.div
            key={idx}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: idx * 0.05 }}
            className="p-4 rounded-xl glass-panel flex items-center gap-3"
          >
            <div className={`p-2.5 rounded-lg bg-white/5 border border-white/10 ${item.color}`}>
              <item.icon className="w-4 h-4" />
            </div>
            <div>
              <p className="text-[10px] text-muted-foreground font-medium uppercase tracking-wider">{item.label}</p>
              <p className="text-sm font-bold text-white mt-0.5">{item.value}</p>
            </div>
          </motion.div>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Connected Players List (2/3 width) */}
        <div className="md:col-span-2 space-y-4">
          <div className="p-6 rounded-2xl glass-panel space-y-4">
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <Users className="w-4 h-4 text-purple-400" />
              Connected Players ({activePlayers.length})
            </h2>

            <div className="divide-y divide-white/5">
              {activePlayers.map((playerState) => (
                <div key={playerState.id} className="py-3.5 flex items-center justify-between first:pt-0 last:pb-0">
                  <div className="flex items-center gap-3">
                    <div className="relative">
                      <div className="w-8 h-8 rounded-full bg-gradient-to-br from-purple-500 to-indigo-600 flex items-center justify-center font-bold text-xs text-white uppercase">
                        {playerState.player.username.charAt(0)}
                      </div>
                      <span
                        className={`absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full border border-black ${
                          playerState.connectionStatus === 'CONNECTED' ? 'bg-green-500' : 'bg-rose-500'
                        }`}
                      />
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-white flex items-center gap-1.5">
                        {playerState.player.username}
                        {playerState.playerId === roomState.hostId && (
                          <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-purple-500/20 text-purple-300 border border-purple-500/30">
                            Host
                          </span>
                        )}
                        {playerState.playerId === playerId && (
                          <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700">
                            You
                          </span>
                        )}
                      </p>
                    </div>
                  </div>
                  <span className="text-xs text-muted-foreground font-medium">
                    {playerState.connectionStatus === 'CONNECTED' ? (
                      <span className="text-green-400">Online</span>
                    ) : (
                      <span className="text-rose-400">Disconnected</span>
                    )}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Start Game Controls */}
          <div className="p-6 rounded-2xl glass-panel flex flex-col items-center justify-center text-center space-y-4">
            {isHost ? (
              <>
                <p className="text-xs text-muted-foreground">
                  Ready to go? Once all players have joined, start the estratégico battles!
                </p>
                <button
                  onClick={onStartGame}
                  disabled={activePlayers.length < 2}
                  className="px-8 py-3.5 rounded-xl font-bold bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white flex items-center justify-center gap-2 transition active:scale-[0.98] disabled:opacity-50 disabled:pointer-events-none glow-primary cursor-pointer"
                >
                  <Play className="w-4 h-4 fill-white" />
                  Start Match
                </button>
                {activePlayers.length < 2 && (
                  <p className="text-[10px] text-rose-400 font-semibold uppercase tracking-wider">
                    Need at least 2 players to start
                  </p>
                )}
              </>
            ) : (
              <div className="py-4 space-y-3">
                <div className="w-6 h-6 border-2 border-purple-500/30 border-t-purple-400 rounded-full animate-spin mx-auto" />
                <p className="text-sm font-medium text-purple-200">
                  Waiting for host <span className="text-white font-bold">{roomState.host.username}</span> to start the game...
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Private Waitlist Queue (1/3 width, only shows if there's someone waiting) */}
        <div className="md:col-span-1 space-y-4">
          <div className="p-6 rounded-2xl glass-panel space-y-4">
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-cyan-400" />
              Waiting Queue ({waitingApproval.length})
            </h2>

            {waitingApproval.length === 0 ? (
              <p className="text-xs text-muted-foreground py-4 text-center">
                No pending requests.
              </p>
            ) : (
              <div className="space-y-3">
                <AnimatePresence>
                  {waitingApproval.map((req) => (
                    <motion.div
                      key={req.id}
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: 10 }}
                      className="p-3 rounded-xl bg-white/5 border border-white/10 flex flex-col gap-2"
                    >
                      <span className="text-xs font-semibold text-white truncate">
                        {req.player.username}
                      </span>
                      {isHost ? (
                        <div className="flex gap-2">
                          <button
                            onClick={() => onApproveJoin(req.playerId, true)}
                            className="flex-1 py-1.5 px-2 rounded-lg text-[10px] font-bold bg-green-500/20 hover:bg-green-500/30 text-green-400 border border-green-500/30 flex items-center justify-center gap-1 cursor-pointer"
                          >
                            <UserCheck className="w-3.5 h-3.5" />
                            Accept
                          </button>
                          <button
                            onClick={() => onApproveJoin(req.playerId, false)}
                            className="flex-1 py-1.5 px-2 rounded-lg text-[10px] font-bold bg-rose-500/20 hover:bg-rose-500/30 text-rose-400 border border-rose-500/30 flex items-center justify-center gap-1 cursor-pointer"
                          >
                            <UserX className="w-3.5 h-3.5" />
                            Reject
                          </button>
                        </div>
                      ) : (
                        <span className="text-[10px] text-muted-foreground italic">
                          Awaiting host approval...
                        </span>
                      )}
                    </motion.div>
                  ))}
                </AnimatePresence>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
