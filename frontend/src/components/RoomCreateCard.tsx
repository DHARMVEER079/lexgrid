'use client';

import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ShieldCheck, Plus, Lock, Globe, Timer, Grid, Users, ChevronDown, Check, Sliders, Info, Sparkles, RefreshCw, Search } from 'lucide-react';

interface RoomCreateCardProps {
  playerId: string;
  onCreateRoom: (roomName: string, gridSize: number, turnTimer: number, maxPlayers: number, privacy: 'PUBLIC' | 'PRIVATE') => void;
  onJoinRoom: (code: string) => void;
  initialJoinCode?: string;
}

interface CustomSelectOption<T> {
  value: T;
  label: string;
}

interface CustomSelectProps<T extends string | number> {
  value: T;
  onChange: (val: T) => void;
  options: CustomSelectOption<T>[];
  label: string;
  icon?: React.ComponentType<{ className?: string }>;
  openUpwards?: boolean;
}

function CustomSelect<T extends string | number>({
  value,
  onChange,
  options,
  label,
  icon: Icon,
  openUpwards = false,
}: CustomSelectProps<T>) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const selectedOption = options.find((o) => o.value === value);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  return (
    <div className="relative w-full" ref={containerRef}>
      <label className="block text-[10px] font-bold text-purple-300 uppercase tracking-wider mb-1.5 flex items-center gap-1">
        {Icon && <Icon className="w-3.5 h-3.5 text-purple-400" />}
        {label}
      </label>
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="w-full px-3.5 py-2.5 rounded-xl text-xs font-semibold bg-slate-900/90 hover:bg-slate-800 border border-white/10 hover:border-purple-500/40 text-white flex items-center justify-between transition cursor-pointer shadow-sm min-h-[42px]"
      >
        <span className="truncate flex items-center gap-2">
          {selectedOption ? selectedOption.label : String(value)}
        </span>
        <ChevronDown
          className={`w-3.5 h-3.5 text-slate-400 transition-transform duration-200 shrink-0 ${
            isOpen ? 'rotate-180 text-purple-400' : ''
          }`}
        />
      </button>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: openUpwards ? 6 : -6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: openUpwards ? 6 : -6, scale: 0.98 }}
            transition={{ duration: 0.15 }}
            className={`absolute left-0 right-0 z-[100] p-1.5 rounded-xl bg-slate-950/95 border border-purple-500/40 backdrop-blur-2xl shadow-2xl space-y-1 max-h-48 sm:max-h-56 overflow-y-auto touch-pan-y ${
              openUpwards ? 'bottom-full mb-1.5' : 'top-full mt-1.5'
            }`}
          >
            {options.map((opt) => {
              const isSelected = opt.value === value;
              return (
                <button
                  key={String(opt.value)}
                  type="button"
                  onClick={() => {
                    onChange(opt.value);
                    setIsOpen(false);
                  }}
                  className={`w-full px-3 py-2 rounded-lg text-xs font-semibold flex items-center justify-between transition cursor-pointer ${
                    isSelected
                      ? 'bg-purple-600/30 text-purple-200 border border-purple-500/40'
                      : 'text-slate-300 hover:bg-slate-800/90 hover:text-white'
                  }`}
                >
                  <span className="truncate">{opt.label}</span>
                  {isSelected && <Check className="w-3.5 h-3.5 text-cyan-400 shrink-0 ml-2" />}
                </button>
              );
            })}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default function RoomCreateCard({ playerId, onCreateRoom, onJoinRoom, initialJoinCode }: RoomCreateCardProps) {
  const [activeTab, setActiveTab] = useState<'join' | 'create'>('join');
  
  // Create Room state
  const [roomName, setRoomName] = useState('');
  const [createError, setCreateError] = useState<string | null>(null);

  // Preset choices
  const [gridSizeChoice, setGridSizeChoice] = useState<number | 'custom'>(10);
  const [customGridInput, setCustomGridInput] = useState<string>('14');

  const [turnTimerChoice, setTurnTimerChoice] = useState<number | 'custom'>(15);
  const [customTimerInput, setCustomTimerInput] = useState<string>('25');

  const [maxPlayersChoice, setMaxPlayersChoice] = useState<number | 'custom'>(4);
  const [customPlayersInput, setCustomPlayersInput] = useState<string>('6');

  const [privacy, setPrivacy] = useState<'PUBLIC' | 'PRIVATE'>('PUBLIC');
  const [isLoading, setIsLoading] = useState(false);

  // Join Room state
  const [roomCode, setRoomCode] = useState('');
  const [joinError, setJoinError] = useState<string | null>(null);

  // Public Rooms Directory state
  const [publicRooms, setPublicRooms] = useState<any[]>([]);
  const [isFetchingPublic, setIsFetchingPublic] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    if (initialJoinCode) {
      setRoomCode(initialJoinCode.toUpperCase());
      setActiveTab('join');
    }
  }, [initialJoinCode]);

  const fetchPublicRooms = async () => {
    setIsFetchingPublic(true);
    try {
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';
      const res = await fetch(`${apiUrl}/rooms/public`);
      if (res.ok) {
        const data = await res.json();
        setPublicRooms(data);
      }
    } catch (err) {
      console.error('Failed to fetch public rooms:', err);
    } finally {
      setIsFetchingPublic(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'join') {
      fetchPublicRooms();
    }
  }, [activeTab]);

  // Helper clamp routines
  const getParsedGridSize = () => {
    const val = parseInt(customGridInput, 10);
    if (isNaN(val)) return 10;
    return Math.max(6, Math.min(30, val));
  };

  const getParsedTurnTimer = () => {
    const val = parseInt(customTimerInput, 10);
    if (isNaN(val)) return 15;
    return Math.max(5, Math.min(300, val));
  };

  const getParsedMaxPlayers = () => {
    const val = parseInt(customPlayersInput, 10);
    if (isNaN(val)) return 4;
    return Math.max(2, Math.min(20, val));
  };

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!roomName.trim()) {
      setCreateError('Room name is required.');
      return;
    }

    setCreateError(null);
    setIsLoading(true);

    const finalGridSize = gridSizeChoice === 'custom' ? getParsedGridSize() : Number(gridSizeChoice);
    const finalTurnTimer = turnTimerChoice === 'custom' ? getParsedTurnTimer() : Number(turnTimerChoice);
    const finalMaxPlayers = maxPlayersChoice === 'custom' ? getParsedMaxPlayers() : Number(maxPlayersChoice);

    onCreateRoom(roomName.trim(), finalGridSize, finalTurnTimer, finalMaxPlayers, privacy);
  };

  const handleJoinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!roomCode.trim() || roomCode.length !== 6) {
      setJoinError('Room code must be exactly 6 characters.');
      return;
    }

    setIsLoading(true);
    setJoinError(null);
    onJoinRoom(roomCode.toUpperCase().trim());
  };

  const currentGridVal = getParsedGridSize();

  const filteredPublicRooms = publicRooms.filter((r) => {
    const q = searchQuery.toLowerCase().trim();
    if (!q) return true;
    return (
      (r.name && r.name.toLowerCase().includes(q)) ||
      (r.code && r.code.toLowerCase().includes(q)) ||
      (r.host && r.host.username.toLowerCase().includes(q))
    );
  });

  return (
    <div className="min-h-screen flex items-center justify-center py-6 px-3 sm:px-4 relative bg-black overflow-y-auto">
      {/* Decorative Blur Orbs */}
      <div className="absolute top-1/4 left-1/4 w-72 h-72 sm:w-96 sm:h-96 bg-purple-600/10 rounded-full blur-[100px] pointer-events-none" />
      <div className="absolute bottom-1/4 right-1/4 w-72 h-72 sm:w-96 sm:h-96 bg-cyan-500/10 rounded-full blur-[100px] pointer-events-none" />

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="w-full max-w-lg p-4 sm:p-6 rounded-2xl glass-panel glow-primary relative z-10 my-auto"
      >
        {/* Logo Header */}
        <div className="text-center mb-5 sm:mb-6">
          <h1 className="text-xl sm:text-2xl font-black bg-clip-text text-transparent bg-gradient-to-r from-purple-400 to-cyan-300 tracking-wide font-mono">
            LexGrid Arena
          </h1>
          <p className="text-[10px] sm:text-[11px] text-muted-foreground mt-1">
            Create or join a grid arena session
          </p>
        </div>

        {/* Tab Selectors */}
        <div className="grid grid-cols-2 gap-2 p-1.5 rounded-xl bg-slate-900/60 border border-white/5 mb-5 sm:mb-6">
          <button
            type="button"
            onClick={() => {
              setActiveTab('join');
              setJoinError(null);
            }}
            className={`py-2 px-3 rounded-lg text-xs font-bold transition cursor-pointer ${
              activeTab === 'join'
                ? 'bg-purple-600/80 text-white shadow-md glow-primary'
                : 'text-muted-foreground hover:text-white'
            }`}
          >
            Join Match
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveTab('create');
              setJoinError(null);
            }}
            className={`py-2 px-3 rounded-lg text-xs font-bold transition cursor-pointer ${
              activeTab === 'create'
                ? 'bg-purple-600/80 text-white shadow-md glow-primary'
                : 'text-muted-foreground hover:text-white'
            }`}
          >
            Create Room
          </button>
        </div>

        {/* Tabs Content */}
        {activeTab === 'join' ? (
          <div className="space-y-6">
            <form onSubmit={handleJoinSubmit} className="space-y-4">
              <div>
                <label htmlFor="code" className="block text-[10px] font-bold text-purple-300 uppercase tracking-wider mb-2">
                  Enter Room Code
                </label>
                <input
                  id="code"
                  type="text"
                  maxLength={6}
                  required
                  disabled={isLoading}
                  placeholder="6-CHARACTER CODE (e.g. AB49XY)"
                  value={roomCode}
                  onChange={(e) => setRoomCode(e.target.value.toUpperCase().trim())}
                  className="w-full px-4 py-3 rounded-xl text-center font-mono text-sm sm:text-base font-extrabold tracking-widest glass-input text-white uppercase placeholder:font-sans placeholder:tracking-normal placeholder:text-xs sm:placeholder:text-sm"
                />
              </div>

              {joinError && (
                <div className="text-xs bg-rose-500/10 border border-rose-500/20 text-rose-400 p-3 rounded-xl">
                  {joinError}
                </div>
              )}

              <button
                type="submit"
                disabled={isLoading || roomCode.length !== 6}
                className="w-full py-3 px-4 rounded-xl text-xs sm:text-sm font-semibold bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white flex items-center justify-center gap-2 transition active:scale-[0.98] disabled:opacity-50 disabled:pointer-events-none glow-primary cursor-pointer min-h-[44px]"
              >
                {isLoading ? (
                  <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                ) : (
                  <>
                    <ShieldCheck className="w-4 h-4" />
                    Connect by Room Code
                  </>
                )}
              </button>
            </form>

            {/* Public Rooms Directory (Alphabetical) */}
            <div className="space-y-3 pt-4 border-t border-white/10">
              <div className="flex items-center justify-between">
                <label className="text-[11px] font-bold text-purple-300 uppercase tracking-wider flex items-center gap-1.5">
                  <Globe className="w-3.5 h-3.5 text-cyan-400" />
                  Public Arenas (Alphabetical Order)
                </label>
                <button
                  type="button"
                  onClick={fetchPublicRooms}
                  className="text-[10px] font-bold text-slate-400 hover:text-white transition flex items-center gap-1"
                >
                  <RefreshCw className={`w-3 h-3 ${isFetchingPublic ? 'animate-spin' : ''}`} />
                  Refresh
                </button>
              </div>

              {/* Search Box */}
              <div className="relative">
                <Search className="w-3.5 h-3.5 absolute left-3 top-3 text-slate-500" />
                <input
                  type="text"
                  placeholder="Filter public rooms by name or code..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 rounded-xl text-xs bg-slate-900/90 border border-white/10 text-white placeholder:text-slate-500 glass-input"
                />
              </div>

              {/* List of Public Rooms */}
              {filteredPublicRooms.length === 0 ? (
                <div className="p-4 rounded-xl bg-slate-900/40 border border-white/5 text-center text-xs text-slate-400">
                  {isFetchingPublic ? 'Loading public arenas...' : 'No public rooms found.'}
                </div>
              ) : (
                <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
                  {filteredPublicRooms.map((room) => (
                    <div
                      key={room.id}
                      className="p-3 rounded-xl bg-slate-900/90 border border-purple-500/20 hover:border-purple-500/40 flex items-center justify-between transition"
                    >
                      <div className="space-y-0.5">
                        <p className="text-xs font-bold text-white flex items-center gap-2">
                          {room.name || 'LexGrid Room'}
                          <span className="text-[9px] font-mono font-bold px-1.5 py-0.2 rounded bg-purple-500/20 text-purple-300 border border-purple-500/30">
                            {room.code}
                          </span>
                        </p>
                        <div className="flex items-center gap-2 text-[10px] text-slate-400">
                          <span>Host: {room.host.username}</span>
                          <span>•</span>
                          <span>{room.gridSize}×{room.gridSize} • {room.turnTimer}s</span>
                          <span>•</span>
                          <span className="text-cyan-400 font-semibold">{room.playerStates.length}/{room.maxPlayers} Players</span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          setRoomCode(room.code);
                          onJoinRoom(room.code);
                        }}
                        className="px-3 py-1.5 rounded-lg bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold transition shadow-sm cursor-pointer shrink-0 ml-2"
                      >
                        Join
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : (
          <form onSubmit={handleCreateSubmit} className="space-y-4 sm:space-y-5">
            {/* Room Name Input (Compulsory) */}
            <div>
              <label htmlFor="roomName" className="block text-[10px] font-bold text-purple-300 uppercase tracking-wider mb-1.5 flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5 text-purple-400" />
                Room Name (Compulsory)
              </label>
              <input
                id="roomName"
                type="text"
                required
                minLength={2}
                maxLength={30}
                placeholder="e.g. Rahul's Word Arena, Speed Clash 1"
                value={roomName}
                onChange={(e) => setRoomName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl text-xs font-semibold glass-input text-white"
              />
            </div>

            {createError && (
              <div className="text-xs bg-rose-500/10 border border-rose-500/20 text-rose-400 p-2.5 rounded-xl">
                {createError}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
              {/* Custom Grid Size Select */}
              <CustomSelect
                label="Grid Size"
                icon={Grid}
                value={gridSizeChoice}
                onChange={setGridSizeChoice}
                options={[
                  { value: 10, label: '10 × 10 (Standard)' },
                  { value: 12, label: '12 × 12 (Arena)' },
                  { value: 15, label: '15 × 15 (Strategic)' },
                  { value: 'custom', label: '⚡ Custom Grid Size...' },
                ]}
              />

              {/* Custom Turn Timer Select */}
              <CustomSelect
                label="Turn Timer"
                icon={Timer}
                value={turnTimerChoice}
                onChange={setTurnTimerChoice}
                options={[
                  { value: 5, label: '5 sec (Blitz)' },
                  { value: 10, label: '10 sec (Fast)' },
                  { value: 15, label: '15 sec (Standard)' },
                  { value: 20, label: '20 sec (Chill)' },
                  { value: 30, label: '30 sec (Slow)' },
                  { value: 60, label: '60 sec (Strategic)' },
                  { value: 'custom', label: '⚡ Custom Timer...' },
                ]}
              />
            </div>

            {/* Custom Grid Size Inputs subpanel */}
            <AnimatePresence>
              {gridSizeChoice === 'custom' && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  className="p-3 sm:p-3.5 rounded-xl bg-purple-950/30 border border-purple-500/30 space-y-2.5 overflow-hidden"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                    <label className="text-[11px] font-bold text-purple-200 flex items-center gap-1.5">
                      <Sliders className="w-3.5 h-3.5 text-cyan-400" />
                      Custom Grid Dimensions (N × N)
                    </label>
                    <span className="text-[10px] font-mono text-cyan-300 font-bold px-2 py-0.5 rounded bg-cyan-950/60 border border-cyan-500/30 w-fit">
                      {currentGridVal} × {currentGridVal} ({currentGridVal * currentGridVal} cells)
                      {currentGridVal === 30 && ' • Max Grid Size!'}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min={6}
                      max={30}
                      value={customGridInput}
                      onChange={(e) => setCustomGridInput(e.target.value)}
                      onBlur={() => setCustomGridInput(String(getParsedGridSize()))}
                      placeholder="6 - 30"
                      className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-purple-500/30 text-white font-mono text-xs font-bold text-center glass-input"
                    />
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => setCustomGridInput(String(Math.max(6, currentGridVal - 1)))}
                        className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-200 border border-slate-700 transition"
                      >
                        -
                      </button>
                      <button
                        type="button"
                        onClick={() => setCustomGridInput(String(Math.min(30, currentGridVal + 1)))}
                        className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-200 border border-slate-700 transition"
                      >
                        +
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-[10px] text-purple-300/80">
                    <span className="flex items-center gap-1">
                      <Info className="w-3 h-3 text-cyan-400" />
                      Min: 6 × 6, Max Grid Size: 30 × 30
                    </span>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Custom Turn Timer Input subpanel */}
            <AnimatePresence>
              {turnTimerChoice === 'custom' && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  className="p-3 sm:p-3.5 rounded-xl bg-purple-950/30 border border-purple-500/30 space-y-2.5 overflow-hidden"
                >
                  <div className="flex items-center justify-between">
                    <label className="text-[11px] font-bold text-purple-200 flex items-center gap-1.5">
                      <Timer className="w-3.5 h-3.5 text-cyan-400" />
                      Custom Turn Duration (Seconds)
                    </label>
                    <span className="text-[10px] font-mono text-cyan-300 font-bold px-2 py-0.5 rounded bg-cyan-950/60 border border-cyan-500/30">
                      {getParsedTurnTimer()}s per turn
                    </span>
                  </div>

                  <input
                    type="number"
                    min={5}
                    max={300}
                    value={customTimerInput}
                    onChange={(e) => setCustomTimerInput(e.target.value)}
                    onBlur={() => setCustomTimerInput(String(getParsedTurnTimer()))}
                    placeholder="5 - 300"
                    className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-purple-500/30 text-white font-mono text-xs font-bold text-center glass-input"
                  />
                  <p className="text-[10px] text-purple-300/80 flex items-center gap-1">
                    <Info className="w-3 h-3 text-cyan-400" />
                    Min: 5 sec, Max: 300 sec (5 minutes)
                  </p>
                </motion.div>
              )}
            </AnimatePresence>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
              {/* Custom Max Players Select */}
              <CustomSelect
                label="Max Capacity"
                icon={Users}
                value={maxPlayersChoice}
                onChange={setMaxPlayersChoice}
                openUpwards={true}
                options={[
                  { value: 2, label: '2 Players (Duel)' },
                  { value: 3, label: '3 Players' },
                  { value: 4, label: '4 Players (Standard)' },
                  { value: 6, label: '6 Players' },
                  { value: 8, label: '8 Players' },
                  { value: 10, label: '10 Players' },
                  { value: 'custom', label: '⚡ Custom Player Limit...' },
                ]}
              />

              {/* Privacy Setting Toggle */}
              <div>
                <label className="block text-[10px] font-bold text-purple-300 uppercase tracking-wider mb-1.5">
                  Room Privacy
                </label>
                <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-900/90 border border-white/10 h-[42px] items-center">
                  <button
                    type="button"
                    onClick={() => setPrivacy('PUBLIC')}
                    className={`h-full rounded-lg text-[10px] font-bold flex items-center justify-center gap-1 transition cursor-pointer ${
                      privacy === 'PUBLIC'
                        ? 'bg-purple-600/40 text-purple-200 border border-purple-500/40'
                        : 'text-muted-foreground hover:text-white'
                    }`}
                  >
                    <Globe className="w-3 h-3" />
                    Public
                  </button>
                  <button
                    type="button"
                    onClick={() => setPrivacy('PRIVATE')}
                    className={`h-full rounded-lg text-[10px] font-bold flex items-center justify-center gap-1 transition cursor-pointer ${
                      privacy === 'PRIVATE'
                        ? 'bg-purple-600/40 text-purple-200 border border-purple-500/40'
                        : 'text-muted-foreground hover:text-white'
                    }`}
                  >
                    <Lock className="w-3 h-3" />
                    Private
                  </button>
                </div>
              </div>
            </div>

            {/* Custom Max Players Input subpanel */}
            <AnimatePresence>
              {maxPlayersChoice === 'custom' && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  className="p-3 sm:p-3.5 rounded-xl bg-purple-950/30 border border-purple-500/30 space-y-2.5 overflow-hidden"
                >
                  <div className="flex items-center justify-between">
                    <label className="text-[11px] font-bold text-purple-200 flex items-center gap-1.5">
                      <Users className="w-3.5 h-3.5 text-cyan-400" />
                      Custom Capacity (Players)
                    </label>
                    <span className="text-[10px] font-mono text-cyan-300 font-bold px-2 py-0.5 rounded bg-cyan-950/60 border border-cyan-500/30">
                      Limit: {getParsedMaxPlayers()} Players
                    </span>
                  </div>

                  <input
                    type="number"
                    min={2}
                    max={20}
                    value={customPlayersInput}
                    onChange={(e) => setCustomPlayersInput(e.target.value)}
                    onBlur={() => setCustomPlayersInput(String(getParsedMaxPlayers()))}
                    placeholder="2 - 20"
                    className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-purple-500/30 text-white font-mono text-xs font-bold text-center glass-input"
                  />
                  <p className="text-[10px] text-purple-300/80 flex items-center gap-1">
                    <Info className="w-3 h-3 text-cyan-400" />
                    Min: 2 Players, Max: 20 Players
                  </p>
                </motion.div>
              )}
            </AnimatePresence>

            <button
              type="submit"
              disabled={isLoading}
              className="w-full py-3.5 px-4 rounded-xl text-xs sm:text-sm font-semibold bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white flex items-center justify-center gap-2 transition active:scale-[0.98] disabled:opacity-50 glow-primary mt-4 cursor-pointer min-h-[44px]"
            >
              {isLoading ? (
                <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              ) : (
                <>
                  <Plus className="w-4 h-4" />
                  Create Room Lobby
                </>
              )}
            </button>
          </form>
        )}
      </motion.div>
    </div>
  );
}
