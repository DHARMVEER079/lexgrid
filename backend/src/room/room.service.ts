import { Injectable, BadRequestException, NotFoundException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { RoomStatus, RoomPrivacy, PlayerStatus, ConnectionStatus } from '../common/types';

@Injectable()
export class RoomService {
  constructor(private prisma: PrismaService) {}

  /**
   * Generates a unique 6-character alphanumeric room code
   */
  private async generateUniqueCode(): Promise<string> {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    let code = '';
    let isUnique = false;

    while (!isUnique) {
      code = '';
      for (let i = 0; i < 6; i++) {
        code += chars.charAt(Math.floor(Math.random() * chars.length));
      }
      const existing = await this.prisma.room.findUnique({ where: { code } });
      if (!existing) {
        isUnique = true;
      }
    }
    return code;
  }

  /**
   * Creates a new game room
   */
  async createRoom(
    hostId: string,
    name: string,
    gridSize: number,
    turnTimer: number,
    maxPlayers: number,
    privacy: RoomPrivacy
  ) {
    const player = await this.prisma.player.findUnique({ where: { id: hostId } });
    if (!player) throw new NotFoundException('Host player not found.');

    const roomName = name && name.trim() ? name.trim() : `${player.username}'s Room`;
    const code = await this.generateUniqueCode();

    const room = await this.prisma.room.create({
      data: {
        name: roomName,
        code,
        privacy,
        gridSize,
        turnTimer,
        maxPlayers,
        hostId,
      },
    });

    // Add host directly as ACTIVE player
    await this.prisma.playerRoomState.create({
      data: {
        playerId: hostId,
        roomId: room.id,
        status: PlayerStatus.ACTIVE,
        connectionStatus: ConnectionStatus.CONNECTED,
      },
    });

    return this.getRoomDetails(room.id);
  }

  /**
   * Joins a room by code
   */
  async joinRoom(roomCode: string, playerId: string) {
    const code = roomCode.toUpperCase().trim();
    const room = await this.prisma.room.findUnique({
      where: { code },
      include: { playerStates: true },
    });

    if (!room) throw new NotFoundException('Room not found.');
    if (room.status === RoomStatus.FINISHED) {
      throw new BadRequestException('Game has already finished.');
    }

    const player = await this.prisma.player.findUnique({ where: { id: playerId } });
    if (!player) throw new NotFoundException('Player not found.');

    // Check if player is already in this room
    const existingState = await this.prisma.playerRoomState.findUnique({
      where: { playerId_roomId: { playerId, roomId: room.id } },
    });

    if (existingState) {
      // Re-joining (e.g. if they refreshed or disconnected)
      await this.prisma.playerRoomState.update({
        where: { id: existingState.id },
        data: {
          connectionStatus: ConnectionStatus.CONNECTED,
          status: existingState.status === PlayerStatus.LEFT ? PlayerStatus.ACTIVE : existingState.status,
        },
      });
      return this.getRoomDetails(room.id);
    }

    // Check capacity limit (only counting ACTIVE or WAITING_APPROVAL)
    const activeStates = room.playerStates.filter(
      (ps) => ps.status === PlayerStatus.ACTIVE || ps.status === PlayerStatus.WAITING_APPROVAL
    );
    if (activeStates.length >= room.maxPlayers) {
      throw new BadRequestException('Room is full.');
    }

    // Determine initial status based on privacy
    // If it's a private room, wait for host approval
    const initialStatus =
      room.privacy === RoomPrivacy.PRIVATE && room.hostId !== playerId
        ? PlayerStatus.WAITING_APPROVAL
        : PlayerStatus.ACTIVE;

    await this.prisma.playerRoomState.create({
      data: {
        playerId,
        roomId: room.id,
        status: initialStatus,
        connectionStatus: ConnectionStatus.CONNECTED,
      },
    });

    return this.getRoomDetails(room.id);
  }

  /**
   * Host approves or rejects a player from the waiting queue
   */
  async handleJoinApproval(hostId: string, roomId: string, targetPlayerId: string, approve: boolean) {
    const room = await this.prisma.room.findUnique({ where: { id: roomId } });
    if (!room) throw new NotFoundException('Room not found.');
    if (room.hostId !== hostId) throw new ForbiddenException('Only the host can approve join requests.');

    const state = await this.prisma.playerRoomState.findUnique({
      where: { playerId_roomId: { playerId: targetPlayerId, roomId } },
    });

    if (!state) throw new NotFoundException('Player request not found.');

    if (approve) {
      await this.prisma.playerRoomState.update({
        where: { id: state.id },
        data: { status: PlayerStatus.ACTIVE },
      });
    } else {
      // Delete state on rejection
      await this.prisma.playerRoomState.delete({
        where: { id: state.id },
      });
    }

    return this.getRoomDetails(roomId);
  }

  /**
   * Starts the game session inside the room
   */
  async startGame(hostId: string, roomId: string) {
    const room = await this.prisma.room.findUnique({
      where: { id: roomId },
      include: { playerStates: true },
    });

    if (!room) throw new NotFoundException('Room not found.');
    if (room.hostId !== hostId) throw new ForbiddenException('Only the host can start the game.');
    if (room.status !== RoomStatus.WAITING) {
      throw new BadRequestException('Game has already started or finished.');
    }

    const activePlayers = room.playerStates.filter((p) => p.status === PlayerStatus.ACTIVE);
    if (activePlayers.length < 2) {
      throw new BadRequestException('Minimum 2 players required to start the game.');
    }

    // Set up turn order (join order)
    const turnOrder = activePlayers.map((p) => p.playerId);
    const initialTurnPlayerId = turnOrder[0];

    // Initialize 2D Grid filled with nulls
    const grid = Array(room.gridSize)
      .fill(null)
      .map(() => Array(room.gridSize).fill(null));

    // Expiry for the first turn
    const timerExpiresAt = new Date(Date.now() + room.turnTimer * 1000);

    const stats = {
      totalWords: 0,
      longestWord: '',
      longestWordLength: 0,
      highestMoveScore: 0,
      highestMovePlayerName: '',
      lettersPlaced: 0,
      totalTurns: 0,
      totalTurnTime: 0, // in seconds (to compute average)
    };

    // Update room status
    await this.prisma.room.update({
      where: { id: roomId },
      data: { status: RoomStatus.ACTIVE },
    });

    // Create Game Session
    await this.prisma.gameSession.create({
      data: {
        roomId,
        grid,
        currentTurnPlayerId: initialTurnPlayerId,
        timerExpiresAt,
        scoredWords: [],
        scoredStems: [],
        turnOrder,
        stats,
      },
    });

    return this.getRoomDetails(roomId);
  }

  /**
   * Fetches room state including player details, game session, and moves
   */
  async getRoomDetails(roomId: string) {
    const room = await this.prisma.room.findUnique({
      where: { id: roomId },
      include: {
        host: { select: { id: true, username: true } },
        playerStates: {
          include: {
            player: { select: { id: true, username: true } },
          },
          orderBy: { joinedAt: 'asc' },
        },
        gameSession: true,
      },
    });

    if (!room) return null;

    const moves = await this.prisma.move.findMany({
      where: { roomId },
      include: {
        player: { select: { id: true, username: true } },
      },
      orderBy: { timestamp: 'desc' },
    });

    return {
      ...room,
      moves,
    };
  }

  /**
   * Fetches all active/waiting public rooms sorted alphabetically by name
   */
  async getPublicRooms() {
    return this.prisma.room.findMany({
      where: {
        privacy: RoomPrivacy.PUBLIC,
        status: { in: [RoomStatus.WAITING, RoomStatus.ACTIVE] },
      },
      include: {
        host: { select: { id: true, username: true } },
        playerStates: {
          select: { id: true, playerId: true, status: true },
        },
      },
      orderBy: {
        name: 'asc', // Sort public rooms alphabetically by Room Name
      },
    });
  }

  /**
   * Fetches room state by room code
   */
  async getRoomByCode(code: string) {
    const room = await this.prisma.room.findUnique({
      where: { code: code.toUpperCase() },
    });
    if (!room) throw new NotFoundException('Room not found.');
    return this.getRoomDetails(room.id);
  }
}
