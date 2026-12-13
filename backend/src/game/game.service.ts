import { Injectable, OnModuleInit, BadRequestException, NotFoundException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { RoomStatus, PlayerStatus, ConnectionStatus } from '../common/types';
import { Trie } from './game-engine/Trie';
import { WordScanner, FormedWord } from './game-engine/WordScanner';
import { stem } from './game-engine/Stemmer';
import * as fs from 'fs';
import * as path from 'path';

@Injectable()
export class GameService implements OnModuleInit {
  private trie: Trie = new Trie();
  private scanner!: WordScanner;
  private isDictionaryLoaded = false;

  constructor(private prisma: PrismaService) {}

  async onModuleInit() {
    this.scanner = new WordScanner(this.trie);
    await this.loadDictionary();
  }

  /**
   * Loads the dictionary JSON into the Trie structure
   */
  private async loadDictionary() {
    try {
      const pathsToTry = [
        path.join(__dirname, '../../../../dictionary/dictionary.json'), // from dist/game
        path.join(__dirname, '../../../dictionary/dictionary.json'),    // alternative
        path.join(__dirname, '../../dictionary/dictionary.json'),
        path.join(process.cwd(), '../dictionary/dictionary.json'),     // monorepo root
        path.join(process.cwd(), 'dictionary/dictionary.json'),
      ];

      let dictPath = '';
      for (const p of pathsToTry) {
        if (fs.existsSync(p)) {
          dictPath = p;
          break;
        }
      }

      if (!dictPath) {
        throw new Error('Dictionary file dictionary.json not found in any path.');
      }

      console.log('Loading dictionary from:', dictPath);
      const rawData = fs.readFileSync(dictPath, 'utf-8');
      const dictionary = JSON.parse(rawData);

      let wordCount = 0;
      for (const [word, def] of Object.entries(dictionary)) {
        this.trie.insert(word.toLowerCase(), def as string);
        wordCount++;
      }

      this.isDictionaryLoaded = true;
      console.log(`Successfully loaded ${wordCount} words into Trie!`);
    } catch (err) {
      console.error('Failed to load dictionary:', err);
    }
  }

  /**
   * Processes a player's move
   */
  async makeMove(roomId: string, playerId: string, row: number, col: number, letterInput: string) {
    if (!this.isDictionaryLoaded) {
      throw new BadRequestException('Dictionary is still loading. Please try again in a few seconds.');
    }

    const session = await this.prisma.gameSession.findUnique({
      where: { roomId },
      include: { room: true },
    });

    if (!session) throw new NotFoundException('Game session not found.');
    if (session.room.status !== RoomStatus.ACTIVE) {
      throw new BadRequestException('Game is not currently active.');
    }
    if (session.pausedAt !== null) {
      throw new BadRequestException('Game is paused.');
    }

    // Verify turn
    if (session.currentTurnPlayerId !== playerId) {
      throw new ForbiddenException("It's not your turn!");
    }

    const letter = letterInput.trim().toUpperCase();
    if (letter.length !== 1 || !/^[A-Z]$/.test(letter)) {
      throw new BadRequestException('Invalid move. You must submit exactly one letter (A-Z).');
    }

    // Deep copy the grid to change its reference pointer so Prisma compiles the UPDATE statement
    const grid = JSON.parse(JSON.stringify(session.grid)) as (string | null)[][];
    const numRows = grid.length;
    const numCols = grid[0].length;

    if (row < 0 || row >= numRows || col < 0 || col >= numCols) {
      throw new BadRequestException('Coordinates out of bounds.');
    }
    if (grid[row][col] !== null && grid[row][col] !== '') {
      throw new BadRequestException('Cell is already occupied.');
    }

    // Apply letter to grid
    grid[row][col] = letter;

    // Load scored words and stems from DB
    const scoredWords = new Set<string>((session.scoredWords as string[]).map((w) => w.toLowerCase()));
    const scoredStems = new Set<string>((session.scoredStems as string[]).map((s) => s.toLowerCase()));

    // Run scanner
    const formedWords = this.scanner.scan(grid, row, col, scoredWords, scoredStems);

    // Calculate score for newly completed valid words
    const newWords = formedWords.filter((w) => w.isNew);
    const scoreEarned = newWords.reduce((sum, w) => sum + w.points, 0);

    // Update player score in room states
    if (scoreEarned > 0) {
      const state = await this.prisma.playerRoomState.findUnique({
        where: { playerId_roomId: { playerId, roomId } },
      });
      if (state) {
        await this.prisma.playerRoomState.update({
          where: { id: state.id },
          data: { score: { increment: scoreEarned } },
        });
      }
    }

    // Record the move in DB
    const moveData = newWords.map((w) => ({
      word: w.word,
      definition: w.definition,
      points: w.points,
    }));

    await this.prisma.move.create({
      data: {
        roomId,
        playerId,
        row,
        col,
        letter,
        wordsFormed: moveData,
      },
    });

    // Recalculate ranks for players in room
    await this.recalculateRanks(roomId);

    // Update game session stats
    const updatedStats = this.updateSessionStats(session.stats as any, newWords, playerId, scoreEarned);

    // Check if board is completely filled
    let isBoardFilled = true;
    for (let r = 0; r < numRows; r++) {
      for (let c = 0; c < numCols; c++) {
        if (grid[r][c] === null || grid[r][c] === '') {
          isBoardFilled = false;
          break;
        }
      }
      if (!isBoardFilled) break;
    }

    let nextTurnPlayerId = session.currentTurnPlayerId;
    let newStatus: RoomStatus = RoomStatus.ACTIVE;
    let timerExpiresAt = session.timerExpiresAt;

    if (isBoardFilled) {
      newStatus = RoomStatus.FINISHED;
      timerExpiresAt = null;
      await this.prisma.room.update({
        where: { id: roomId },
        data: { status: RoomStatus.FINISHED },
      });
    } else {
      // Advance to next active player
      nextTurnPlayerId = await this.getNextPlayerId(roomId, session.turnOrder as string[], playerId);
      timerExpiresAt = new Date(Date.now() + session.room.turnTimer * 1000);
    }

    // Save GameSession state back to DB
    const updatedSession = await this.prisma.gameSession.update({
      where: { roomId },
      data: {
        grid,
        currentTurnPlayerId: nextTurnPlayerId,
        timerExpiresAt,
        scoredWords: Array.from(scoredWords).map((w) => w.toUpperCase()),
        scoredStems: Array.from(scoredStems),
        stats: updatedStats,
      },
    });

    return {
      move: { row, col, letter, scoreEarned, wordsFormed: newWords },
      isFinished: isBoardFilled,
      session: updatedSession,
    };
  }

  /**
   * Timeout turn advancement (called when turn timer runs out)
   */
  async handleTurnTimeout(roomId: string) {
    const session = await this.prisma.gameSession.findUnique({
      where: { roomId },
      include: { room: true },
    });

    if (!session || session.room.status !== RoomStatus.ACTIVE || session.pausedAt !== null) {
      return null;
    }

    const currentTurnPlayerId = session.currentTurnPlayerId;
    if (!currentTurnPlayerId) return null;

    // Advance to next active player
    const nextTurnPlayerId = await this.getNextPlayerId(roomId, session.turnOrder as string[], currentTurnPlayerId);
    const timerExpiresAt = new Date(Date.now() + session.room.turnTimer * 1000);

    // Save
    const updatedSession = await this.prisma.gameSession.update({
      where: { roomId },
      data: {
        currentTurnPlayerId: nextTurnPlayerId,
        timerExpiresAt,
      },
    });

    return updatedSession;
  }

  /**
   * Shuffles/updates turn order when a mid-game player joins
   */
  async addPlayerToTurnOrder(roomId: string, newPlayerId: string) {
    const session = await this.prisma.gameSession.findUnique({ where: { roomId } });
    if (!session) return;

    const turnOrder = [...(session.turnOrder as string[])];
    if (!turnOrder.includes(newPlayerId)) {
      // Add new player right after current player to give them a turn soon, or append to end
      turnOrder.push(newPlayerId);

      await this.prisma.gameSession.update({
        where: { roomId },
        data: { turnOrder },
      });
    }
  }

  /**
   * Host pauses the game
   */
  async pauseGame(hostId: string, roomId: string) {
    const room = await this.prisma.room.findUnique({ where: { id: roomId } });
    if (!room) throw new NotFoundException('Room not found.');
    if (room.hostId !== hostId) throw new ForbiddenException('Only the host can pause the game.');
    if (room.status !== RoomStatus.ACTIVE) throw new BadRequestException('Game is not running.');

    const session = await this.prisma.gameSession.findUnique({ where: { roomId } });
    if (!session) throw new NotFoundException('Game session not found.');
    if (session.pausedAt !== null) throw new BadRequestException('Game is already paused.');

    const now = new Date();
    await this.prisma.gameSession.update({
      where: { roomId },
      data: {
        pausedAt: now,
        timerExpiresAt: null, // Stop countdown
      },
    });

    return this.prisma.room.update({
      where: { id: roomId },
      data: { status: RoomStatus.PAUSED },
    });
  }

  /**
   * Host resumes the game
   */
  async resumeGame(hostId: string, roomId: string) {
    const room = await this.prisma.room.findUnique({ where: { id: roomId } });
    if (!room) throw new NotFoundException('Room not found.');
    if (room.hostId !== hostId) throw new ForbiddenException('Only the host can resume the game.');
    if (room.status !== RoomStatus.PAUSED) throw new BadRequestException('Game is not paused.');

    const session = await this.prisma.gameSession.findUnique({ where: { roomId } });
    if (!session) throw new NotFoundException('Game session not found.');
    if (session.pausedAt === null) throw new BadRequestException('Game is not paused.');

    // Calculate remaining duration
    const timerExpiresAtDb = session.timerExpiresAt ? new Date(session.timerExpiresAt) : null;
    const pausedAtDb = new Date(session.pausedAt);

    // If timerExpiresAt was set before pause, let's calculate what was remaining
    // Otherwise, default to full timer
    let remainingMs = room.turnTimer * 1000;
    if (timerExpiresAtDb) {
      remainingMs = timerExpiresAtDb.getTime() - pausedAtDb.getTime();
      if (remainingMs <= 0) remainingMs = room.turnTimer * 1000; // Reset if expired
    }

    const newExpiry = new Date(Date.now() + remainingMs);

    await this.prisma.gameSession.update({
      where: { roomId },
      data: {
        pausedAt: null,
        timerExpiresAt: newExpiry,
      },
    });

    return this.prisma.room.update({
      where: { id: roomId },
      data: { status: RoomStatus.ACTIVE },
    });
  }

  /**
   * Host finishes the game early
   */
  async endGame(hostId: string, roomId: string) {
    const room = await this.prisma.room.findUnique({ where: { id: roomId } });
    if (!room) throw new NotFoundException('Room not found.');
    if (room.hostId !== hostId) throw new ForbiddenException('Only the host can end the game.');

    await this.prisma.gameSession.update({
      where: { roomId },
      data: {
        timerExpiresAt: null,
      },
    });

    return this.prisma.room.update({
      where: { id: roomId },
      data: { status: RoomStatus.FINISHED },
    });
  }

  /**
   * Helper to recalculate ranks based on scores
   */
  private async recalculateRanks(roomId: string) {
    const states = await this.prisma.playerRoomState.findMany({
      where: { roomId, status: PlayerStatus.ACTIVE },
      orderBy: { score: 'desc' },
    });

    let rank = 1;
    for (let i = 0; i < states.length; i++) {
      if (i > 0 && states[i].score < states[i - 1].score) {
        rank = i + 1;
      }
      await this.prisma.playerRoomState.update({
        where: { id: states[i].id },
        data: { rank },
      });
    }
  }

  /**
   * Helper to find next player in turn order
   */
  private async getNextPlayerId(roomId: string, turnOrder: string[], currentPlayerId: string): Promise<string> {
    const currentIdx = turnOrder.indexOf(currentPlayerId);
    let nextIdx = (currentIdx + 1) % turnOrder.length;

    // We must find a player who is ACTIVE and CONNECTED if possible,
    // but at least ACTIVE (not LEFT). If they are disconnected, we still give them their turn
    // so they can reconnect, but timer will time them out.
    // If all players left, we return the same.
    for (let i = 0; i < turnOrder.length; i++) {
      const candidateId = turnOrder[nextIdx];
      const state = await this.prisma.playerRoomState.findUnique({
        where: { playerId_roomId: { playerId: candidateId, roomId } },
      });

      if (state && state.status === PlayerStatus.ACTIVE) {
        return candidateId;
      }
      nextIdx = (nextIdx + 1) % turnOrder.length;
    }

    return currentPlayerId;
  }

  /**
   * Helper to update statistics on move completion
   */
  private updateSessionStats(stats: any, newWords: FormedWord[], playerId: string, scoreEarned: number): any {
    const updated = { ...stats };
    updated.lettersPlaced = (updated.lettersPlaced || 0) + 1;
    updated.totalTurns = (updated.totalTurns || 0) + 1;

    for (const w of newWords) {
      updated.totalWords = (updated.totalWords || 0) + 1;
      if (w.word.length > (updated.longestWordLength || 0)) {
        updated.longestWord = w.word;
        updated.longestWordLength = w.word.length;
      }
    }

    if (scoreEarned > (updated.highestMoveScore || 0)) {
      updated.highestMoveScore = scoreEarned;
      updated.highestMovePlayerId = playerId;
    }

    return updated;
  }
}
