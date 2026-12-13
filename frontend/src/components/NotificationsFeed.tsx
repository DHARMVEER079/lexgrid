'use client';

import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ToastMessage } from '../hooks/useGameSocket';
import { X, Award, Info, AlertOctagon, UserPlus, Zap } from 'lucide-react';

interface NotificationsFeedProps {
  toasts: ToastMessage[];
}

export default function NotificationsFeed({ toasts }: NotificationsFeedProps) {
  const getToastStyle = (type: string) => {
    switch (type) {
      case 'WORD_COMPLETED':
        return { bg: 'bg-gradient-to-r from-purple-950/90 to-indigo-950/90 border-purple-500/40 text-purple-200 glow-primary', icon: Award };
      case 'PLAYER_JOINED':
        return { bg: 'bg-green-500/10 border-green-500/20 text-green-400', icon: UserPlus };
      case 'PLAYER_LEFT':
        return { bg: 'bg-rose-500/10 border-rose-500/20 text-rose-400', icon: X };
      case 'TURN_TIMEOUT':
        return { bg: 'bg-amber-500/10 border-amber-500/20 text-amber-400', icon: AlertOctagon };
      case 'GAME_STARTED':
      case 'GAME_RESUMED':
        return { bg: 'bg-purple-500/10 border-purple-500/20 text-purple-400', icon: Zap };
      default:
        return { bg: 'bg-slate-900/80 border-white/5 text-slate-300', icon: Info };
    }
  };

  return (
    <div className="fixed bottom-4 right-4 z-40 flex flex-col gap-2.5 w-full max-w-sm pointer-events-none p-4">
      <AnimatePresence>
        {toasts.map((toast) => {
          const style = getToastStyle(toast.type);
          const Icon = style.icon;

          return (
            <motion.div
              key={toast.id}
              initial={{ opacity: 0, x: 50, y: 10 }}
              animate={{ opacity: 1, x: 0, y: 0 }}
              exit={{ opacity: 0, x: 50, scale: 0.9 }}
              className={`p-3.5 rounded-xl border flex items-start gap-3 shadow-lg pointer-events-auto ${style.bg} backdrop-blur-md`}
            >
              <div className="p-1 rounded bg-white/10 mt-0.5 shrink-0">
                <Icon className="w-4 h-4 text-purple-300" />
              </div>
              <div className="flex-1 space-y-1">
                <p className="text-xs font-semibold leading-relaxed">
                  {toast.message}
                </p>

                {/* If it's a word completed notification, show brief definition inline inside toast banner */}
                {toast.type === 'WORD_COMPLETED' && toast.data && toast.data.definition && (
                  <p className="text-[10px] text-slate-300/90 line-clamp-2 italic bg-black/30 p-1.5 rounded border border-white/5 mt-1">
                    "{toast.data.definition}"
                  </p>
                )}
              </div>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
