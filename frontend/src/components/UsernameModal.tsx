'use client';

import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Gamepad2, ArrowRight, Sparkles } from 'lucide-react';

interface UsernameModalProps {
  onRegister: (playerId: string, username: string) => void;
}

export default function UsernameModal({ onRegister }: UsernameModalProps) {
  const [username, setUsername] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username.trim()) return;

    setIsLoading(true);
    setError(null);

    try {
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';
      const res = await fetch(`${apiUrl}/auth/register`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ username: username.trim() }),
      });

      if (!res.ok) {
        const errorData = await res.json();
        throw new Error(errorData.message || 'Registration failed');
      }

      const data = await res.json();
      onRegister(data.playerId, data.username);
    } catch (err: any) {
      setError(err.message || 'Connection to server failed.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 relative overflow-hidden bg-black">
      {/* Decorative Blur Orbs */}
      <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-purple-600/10 rounded-full blur-[100px] pointer-events-none" />
      <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-cyan-500/10 rounded-full blur-[100px] pointer-events-none" />

      <motion.div
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: 'easeOut' }}
        className="w-full max-w-md p-8 rounded-2xl glass-panel glow-primary"
      >
        <div className="flex flex-col items-center text-center mb-8">
          <div className="p-3 bg-purple-500/10 rounded-2xl border border-purple-500/20 mb-4 glow-primary">
            <Gamepad2 className="w-8 h-8 text-purple-400" />
          </div>
          <h1 className="text-3xl font-extrabold tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-purple-400 via-violet-300 to-cyan-300">
            LexGrid
          </h1>
          <p className="text-muted-foreground text-sm mt-2">
            Multiplayer Word Strategy Arena
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          <div>
            <label htmlFor="username" className="block text-xs font-semibold text-purple-300 uppercase tracking-wider mb-2">
              Proposed Username
            </label>
            <input
              id="username"
              type="text"
              required
              disabled={isLoading}
              maxLength={20}
              placeholder="Enter your name... (e.g. Rahul)"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="w-full px-4 py-3 rounded-xl text-sm glass-input text-white font-medium"
            />
            <p className="text-[11px] text-muted-foreground mt-2 flex items-center gap-1">
              <Sparkles className="w-3 h-3 text-cyan-400" />
              Duplicates will be resolved automatically (e.g. Rahul(2))
            </p>
          </div>

          {error && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              className="text-xs bg-rose-500/10 border border-rose-500/20 text-rose-400 p-3 rounded-xl"
            >
              {error}
            </motion.div>
          )}

          <button
            type="submit"
            disabled={isLoading || !username.trim()}
            className="w-full py-3.5 px-4 rounded-xl text-sm font-semibold bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white flex items-center justify-center gap-2 transition-all active:scale-[0.98] disabled:opacity-50 disabled:pointer-events-none glow-primary cursor-pointer"
          >
            {isLoading ? (
              <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
            ) : (
              <>
                Enter Game Room
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </form>
      </motion.div>
    </div>
  );
}
