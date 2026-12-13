'use client';

import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { RoomState } from '../hooks/useGameSocket';

interface GameBoardProps {
  roomState: RoomState;
  playerId: string;
  onMakeMove: (row: number, col: number, letter: string) => void;
}

export default function GameBoard({ roomState, playerId, onMakeMove }: GameBoardProps) {
  const [selectedCell, setSelectedCell] = useState<{ r: number; c: number } | null>(null);
  const [typedLetter, setTypedLetter] = useState('');
  const hiddenInputRef = useRef<HTMLInputElement>(null);

  const session = roomState.gameSession;
  if (!session) return null;

  const grid = session.grid as (string | null)[][];
  const numRows = grid.length;
  const numCols = grid[0].length;

  const isMyTurn = session.currentTurnPlayerId === playerId;
  const isPaused = roomState.status === 'PAUSED';

  // Handle focusing the hidden input to capture keyboard events on mobile & desktop
  const handleCellClick = (r: number, c: number) => {
    if (!isMyTurn || isPaused) return;
    if (grid[r][c] !== null && grid[r][c] !== '') return; // cell is occupied

    setSelectedCell({ r, c });
    setTypedLetter(''); // Reset letter

    // Force focus hidden input to trigger keyboard
    setTimeout(() => {
      if (hiddenInputRef.current) {
        hiddenInputRef.current.focus();
      }
    }, 50);
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value.toUpperCase().trim();
    if (/^[A-Z]$/.test(val)) {
      setTypedLetter(val);
    } else if (val === '') {
      setTypedLetter('');
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      handleSubmit();
    } else if (e.key === 'Escape') {
      setSelectedCell(null);
      setTypedLetter('');
    }
  };

  const handleSubmit = () => {
    if (!selectedCell || !typedLetter) return;
    onMakeMove(selectedCell.r, selectedCell.c, typedLetter);
    setSelectedCell(null);
    setTypedLetter('');
  };

  // Reset selection if turn changes
  useEffect(() => {
    setSelectedCell(null);
    setTypedLetter('');
  }, [session.currentTurnPlayerId]);

  return (
    <div className="flex flex-col items-center space-y-6 w-full max-w-2xl mx-auto">
      {/* Hidden input to capture keyboard events */}
      <input
        ref={hiddenInputRef}
        type="text"
        maxLength={1}
        value={typedLetter}
        onChange={handleInputChange}
        onKeyDown={handleKeyDown}
        className="absolute opacity-0 pointer-events-none w-0 h-0"
      />

      {/* Turn Banner */}
      <div className="w-full flex items-center justify-between p-4 rounded-xl glass-panel relative overflow-hidden">
        <div className="flex items-center gap-3">
          {isPaused ? (
            <>
              <div className="w-2.5 h-2.5 rounded-full bg-amber-500 animate-pulse" />
              <p className="text-sm font-semibold text-amber-300">Game Paused by Host</p>
            </>
          ) : isMyTurn ? (
            <>
              <div className="w-2.5 h-2.5 rounded-full bg-green-500 grid-cell-active" />
              <p className="text-sm font-semibold text-green-400">🟢 Your Turn</p>
            </>
          ) : (
            <>
              <div className="w-2.5 h-2.5 rounded-full bg-purple-500" />
              <p className="text-sm font-semibold text-purple-300">
                Waiting for {roomState.playerStates.find((p) => p.playerId === session.currentTurnPlayerId)?.player.username || 'Opponent'}...
              </p>
            </>
          )}
        </div>

        {/* Small Prompt Helper */}
        {isMyTurn && !isPaused && (
          <p className="text-xs text-muted-foreground hidden sm:block">
            {selectedCell 
              ? 'Type a letter (A-Z) and press Enter to Lock' 
              : 'Click an empty cell on the grid'
            }
          </p>
        )}
      </div>

      {/* Grid Rendering */}
      <div 
        className="w-full aspect-square p-3 rounded-2xl glass-panel relative border border-white/5 shadow-2xl overflow-hidden select-none"
        style={{
          display: 'grid',
          gridTemplateRows: `repeat(${numRows}, minmax(0, 1fr))`,
          gridTemplateColumns: `repeat(${numCols}, minmax(0, 1fr))`,
          gap: '4px',
        }}
      >
        {/* Render Cells */}
        {grid.map((rowArr, r) =>
          rowArr.map((cellLetter, c) => {
            const isSelected = selectedCell?.r === r && selectedCell?.c === c;
            const isOccupied = cellLetter !== null && cellLetter !== '';

            return (
              <div
                key={`${r}-${c}`}
                onClick={() => handleCellClick(r, c)}
                className={`relative flex items-center justify-center rounded-md text-sm font-bold transition-all duration-200 cursor-pointer aspect-square ${
                  isOccupied
                    ? 'bg-purple-600/20 border border-purple-500/30 text-purple-100 font-extrabold shadow-md'
                    : isSelected
                    ? 'bg-cyan-500/10 border-2 border-cyan-400 text-cyan-300 grid-cell-active'
                    : isMyTurn && !isPaused
                    ? 'bg-slate-900/60 hover:bg-slate-800/80 border border-white/5 hover:border-purple-500/30'
                    : 'bg-slate-900/40 border border-white/5 cursor-not-allowed opacity-80'
                }`}
              >
                {/* Visual coordinate labels on first row/col for alignment */}
                {r === 0 && (
                  <span className="absolute -top-1.5 text-[8px] text-muted-foreground font-mono">
                    {c + 1}
                  </span>
                )}
                {c === 0 && (
                  <span className="absolute -left-1.5 text-[8px] text-muted-foreground font-mono">
                    {r + 1}
                  </span>
                )}

                {/* Display Cell Content */}
                <AnimatePresence mode="popLayout">
                  {isOccupied ? (
                    <motion.span
                      initial={{ scale: 0.5, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      transition={{ type: 'spring', damping: 10, stiffness: 100 }}
                      className="text-base sm:text-lg select-none"
                    >
                      {cellLetter}
                    </motion.span>
                  ) : isSelected && typedLetter ? (
                    <motion.span
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 0.6 }}
                      className="text-base sm:text-lg text-cyan-300 font-semibold animate-pulse select-none"
                    >
                      {typedLetter}
                    </motion.span>
                  ) : null}
                </AnimatePresence>
              </div>
            );
          })
        )}
      </div>

      {/* Floating Action Button (Only show if a cell is selected and a letter is typed) */}
      <AnimatePresence>
        {selectedCell && typedLetter && (
          <motion.div
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 15 }}
            className="flex items-center gap-3 w-full"
          >
            <button
              onClick={() => {
                setSelectedCell(null);
                setTypedLetter('');
              }}
              className="flex-1 py-3 px-4 rounded-xl border border-slate-700 bg-slate-800 text-slate-300 font-semibold text-sm transition active:scale-[0.98] cursor-pointer"
            >
              Cancel
            </button>
            <button
              onClick={handleSubmit}
              className="flex-1 py-3 px-4 rounded-xl font-bold bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white shadow-lg shadow-cyan-500/20 transition active:scale-[0.98] flex items-center justify-center gap-1 cursor-pointer"
            >
              Confirm Move ({typedLetter})
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
