import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  OnGatewayConnection,
  OnGatewayDisconnect,
  OnGatewayInit,
  MessageBody,
  ConnectedSocket,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { GameService } from './game.service';
import { RoomService } from '../room/room.service';
import { PrismaService } from '../prisma/prisma.service';
import { ConnectionStatus, PlayerStatus, RoomStatus } from '../common/types';

@WebSocketGateway({
  cors: {
    origin: '*',
  },
})
export class GameGateway implements OnGatewayConnection, OnGatewayDisconnect, OnGatewayInit {
  @WebSocketServer()
  server!: Server;

  constructor(
    private gameService: GameService,
    private roomService: RoomService,
    private prisma: PrismaService
  ) {}

  /**
   * Initialize gateway and set up central timer check interval
   */
  afterInit(server: Server) {
    console.log('WebSocket Gateway Initialized');
    
    // Check for turn timeouts every second
    setInterval(() => {
      this.checkTimers();
    }, 1000);
  }

  /**
   * Periodically check for game sessions that have timed out
   */
  private async checkTimers() {
    try {
      const now = new Date();
      const timedOutSessions = await this.prisma.gameSession.findMany({
        where: {
          timerExpiresAt: { lte: now },
          room: { status: RoomStatus.ACTIVE },
          pausedAt: null, // Not paused
        },
      });

      for (const session of timedOutSessions) {
        const currentTurnPlayer = await this.prisma.player.findUnique({
          where: { id: session.currentTurnPlayerId || '' },
        });
        const currentUsername = currentTurnPlayer?.username || 'Player';

        // Process timeout and update db
        const updated = await this.gameService.handleTurnTimeout(session.roomId);
        if (updated) {
          // Fetch complete state
          const details = await this.roomService.getRoomDetails(session.roomId);
          // Broadcast update to room
          this.server.to(session.roomId).emit('room_state', details);
          
          // Send notification
          this.server.to(session.roomId).emit('notification', {
            type: 'TURN_TIMEOUT',
            message: `${currentUsername}'s turn timed out! Moving to next player.`,
          });
        }
      }
    } catch (err) {
      console.error('Error during turn timer validation:', err);
    }
  }

  /**
   * Handle connection and associate playerId with socketId
   */
  async handleConnection(client: Socket) {
    const playerId = client.handshake.query.playerId as string;
    if (!playerId) {
      client.disconnect();
      return;
    }

    console.log(`Socket connected: ${client.id} for player: ${playerId}`);

    // Update socketId and connectionStatus in database
    await this.prisma.player.update({
      where: { id: playerId },
      data: { socketId: client.id },
    });

    // Mark as CONNECTED in all active rooms
    await this.prisma.playerRoomState.updateMany({
      where: {
        playerId,
        room: { status: { in: [RoomStatus.WAITING, RoomStatus.ACTIVE, RoomStatus.PAUSED] } },
      },
      data: { connectionStatus: ConnectionStatus.CONNECTED },
    });

    // Notify rooms player has connected/reconnected
    const activeRooms = await this.prisma.playerRoomState.findMany({
      where: { playerId, status: PlayerStatus.ACTIVE },
      include: { room: true, player: true },
    });

    for (const state of activeRooms) {
      client.join(state.roomId);
      this.server.to(state.roomId).emit('player_connected', {
        playerId,
        username: state.player.username,
      });

      // Send fresh room details to player
      const details = await this.roomService.getRoomDetails(state.roomId);
      client.emit('room_state', details);
    }
  }

  /**
   * Handle disconnect
   */
  async handleDisconnect(client: Socket) {
    console.log(`Socket disconnected: ${client.id}`);
    
    // Find player by socketId
    const player = await this.prisma.player.findFirst({
      where: { socketId: client.id },
    });

    if (!player) return;

    // Mark as DISCONNECTED in active rooms
    await this.prisma.playerRoomState.updateMany({
      where: {
        playerId: player.id,
        room: { status: { in: [RoomStatus.WAITING, RoomStatus.ACTIVE, RoomStatus.PAUSED] } },
      },
      data: { connectionStatus: ConnectionStatus.DISCONNECTED },
    });

    // Clean up socketId
    await this.prisma.player.update({
      where: { id: player.id },
      data: { socketId: null },
    });

    // Notify rooms player has disconnected
    const activeRooms = await this.prisma.playerRoomState.findMany({
      where: { playerId: player.id, status: PlayerStatus.ACTIVE },
    });

    for (const state of activeRooms) {
      this.server.to(state.roomId).emit('player_disconnected', {
        playerId: player.id,
        username: player.username,
      });
      
      // Update room state broadcast
      const details = await this.roomService.getRoomDetails(state.roomId);
      this.server.to(state.roomId).emit('room_state', details);
    }
  }

  @SubscribeMessage('subscribe_room')
  async handleSubscribeRoom(
    @MessageBody() data: { roomId: string },
    @ConnectedSocket() client: Socket
  ) {
    client.join(data.roomId);
    const details = await this.roomService.getRoomDetails(data.roomId);
    client.emit('room_state', details);
  }

  @SubscribeMessage('join_room')
  async handleJoinRoom(
    @MessageBody() data: { roomCode: string; playerId: string },
    @ConnectedSocket() client: Socket
  ) {
    try {
      const roomDetails = await this.roomService.joinRoom(data.roomCode, data.playerId);
      client.join(roomDetails!.id);

      // Broadcast room update to everyone
      const updatedDetails = await this.roomService.getRoomDetails(roomDetails!.id);
      this.server.to(roomDetails!.id).emit('room_state', updatedDetails);

      // Notify host if player is waitlisted (private room)
      const myState = updatedDetails?.playerStates.find((p) => p.playerId === data.playerId);
      if (myState && myState.status === PlayerStatus.WAITING_APPROVAL) {
        // Send join request notification to host
        const hostSocketId = await this.getPlayerSocketId(roomDetails!.hostId);
        if (hostSocketId) {
          this.server.to(hostSocketId).emit('join_request', {
            player: { id: data.playerId, username: myState.player.username },
          });
        }
      } else {
        // Send general join notification
        this.server.to(roomDetails!.id).emit('notification', {
          type: 'PLAYER_JOINED',
          message: `${myState?.player.username} joined the room.`,
        });
      }
    } catch (err: any) {
      client.emit('error', err.message);
    }
  }

  @SubscribeMessage('leave_room')
  async handleLeaveRoom(
    @MessageBody() data: { roomId: string; playerId: string },
    @ConnectedSocket() client: Socket
  ) {
    try {
      client.leave(data.roomId);

      const room = await this.prisma.room.findUnique({
        where: { id: data.roomId },
        include: { playerStates: true },
      });

      if (!room) return;

      if (room.status === RoomStatus.WAITING) {
        // Delete connection status state in lobby
        await this.prisma.playerRoomState.delete({
          where: { playerId_roomId: { playerId: data.playerId, roomId: data.roomId } },
        });

        // Host migration
        if (room.hostId === data.playerId) {
          const remaining = room.playerStates.filter(
            (p) => p.playerId !== data.playerId && p.status === PlayerStatus.ACTIVE
          );
          if (remaining.length > 0) {
            await this.prisma.room.update({
              where: { id: data.roomId },
              data: { hostId: remaining[0].playerId },
            });
          } else {
            await this.prisma.room.update({
              where: { id: data.roomId },
              data: { status: RoomStatus.FINISHED },
            });
          }
        }
      } else {
        // Active/Paused game: mark status as LEFT
        await this.prisma.playerRoomState.update({
          where: { playerId_roomId: { playerId: data.playerId, roomId: data.roomId } },
          data: { status: PlayerStatus.LEFT },
        });

        // Remove from turn order
        const session = await this.prisma.gameSession.findUnique({ where: { roomId: data.roomId } });
        if (session) {
          const turnOrder = (session.turnOrder as string[]).filter((id) => id !== data.playerId);
          let nextTurnPlayerId = session.currentTurnPlayerId;
          if (nextTurnPlayerId === data.playerId) {
            nextTurnPlayerId = turnOrder.length > 0 ? turnOrder[0] : null;
          }

          await this.prisma.gameSession.update({
            where: { roomId: data.roomId },
            data: {
              turnOrder,
              currentTurnPlayerId: nextTurnPlayerId,
            },
          });
        }
      }

      // Broadcast state update
      const updatedDetails = await this.roomService.getRoomDetails(data.roomId);
      this.server.to(data.roomId).emit('room_state', updatedDetails);

      const player = await this.prisma.player.findUnique({ where: { id: data.playerId } });
      this.server.to(data.roomId).emit('notification', {
        type: 'PLAYER_LEFT',
        message: `${player?.username || 'A player'} has left the room.`,
      });
    } catch (err: any) {
      client.emit('error', err.message);
    }
  }

  @SubscribeMessage('approve_join')
  async handleApproveJoin(
    @MessageBody() data: { hostId: string; roomId: string; playerId: string; approve: boolean },
    @ConnectedSocket() client: Socket
  ) {
    try {
      const updatedDetails = await this.roomService.handleJoinApproval(
        data.hostId,
        data.roomId,
        data.playerId,
        data.approve
      );

      // Notify host + guest + room
      this.server.to(data.roomId).emit('room_state', updatedDetails);

      // Find candidate socket and tell them if they got accepted/rejected
      const targetSocketId = await this.getPlayerSocketId(data.playerId);
      if (targetSocketId) {
        this.server.to(targetSocketId).emit('approval_result', {
          approved: data.approve,
          roomId: data.roomId,
        });
      }

      if (data.approve) {
        // If the game is already active, we also add the player to the turn order!
        const room = await this.prisma.room.findUnique({ where: { id: data.roomId } });
        if (room && room.status === RoomStatus.ACTIVE) {
          await this.gameService.addPlayerToTurnOrder(data.roomId, data.playerId);
          
          // Re-fetch details with updated turnOrder
          const refreshedDetails = await this.roomService.getRoomDetails(data.roomId);
          this.server.to(data.roomId).emit('room_state', refreshedDetails);
        }

        const player = await this.prisma.player.findUnique({ where: { id: data.playerId } });
        this.server.to(data.roomId).emit('notification', {
          type: 'PLAYER_JOINED',
          message: `${player?.username} joined the game.`,
        });
      }
    } catch (err: any) {
      client.emit('error', err.message);
    }
  }

  @SubscribeMessage('start_game')
  async handleStartGame(
    @MessageBody() data: { hostId: string; roomId: string },
    @ConnectedSocket() client: Socket
  ) {
    try {
      const updatedDetails = await this.roomService.startGame(data.hostId, data.roomId);
      this.server.to(data.roomId).emit('room_state', updatedDetails);
      this.server.to(data.roomId).emit('notification', {
        type: 'GAME_STARTED',
        message: `The host has started the game!`,
      });
    } catch (err: any) {
      client.emit('error', err.message);
    }
  }

  @SubscribeMessage('make_move')
  async handleMakeMove(
    @MessageBody() data: { roomId: string; playerId: string; row: number; col: number; letter: string },
    @ConnectedSocket() client: Socket
  ) {
    try {
      console.log('--- RECEIVED MAKE_MOVE ---');
      console.log('Move Data:', data);

      const result = await this.gameService.makeMove(
        data.roomId,
        data.playerId,
        data.row,
        data.col,
        data.letter
      );

      console.log('Move processed successfully. Score earned:', result.move.scoreEarned);

      const player = await this.prisma.player.findUnique({ where: { id: data.playerId } });
      const username = player?.username || 'Someone';

      // Send move feedback to everyone
      this.server.to(data.roomId).emit('move_made', {
        playerId: data.playerId,
        username,
        row: data.row,
        col: data.col,
        letter: data.letter,
        scoreEarned: result.move.scoreEarned,
        wordsFormed: result.move.wordsFormed,
      });

      // Send update of complete room state
      const details = await this.roomService.getRoomDetails(data.roomId);
      this.server.to(data.roomId).emit('room_state', details);

      // Trigger popups/notifications for words completed
      if (result.move.wordsFormed.length > 0) {
        for (const w of result.move.wordsFormed) {
          if (w.isNew) {
            this.server.to(data.roomId).emit('notification', {
              type: 'WORD_COMPLETED',
              message: `${username} completed "${w.word}" (+${w.points} pts)`,
              data: {
                player: username,
                word: w.word,
                definition: w.definition,
                points: w.points,
              },
            });
          }
        }
      }

      if (result.isFinished) {
        this.server.to(data.roomId).emit('notification', {
          type: 'GAME_FINISHED',
          message: `The grid is completely filled! Game Over!`,
        });
      }
    } catch (err: any) {
      console.error('--- ERROR IN MAKE_MOVE ---');
      console.error(err);
      client.emit('error', err.message);
    }
  }

  @SubscribeMessage('pause_game')
  async handlePauseGame(
    @MessageBody() data: { hostId: string; roomId: string },
    @ConnectedSocket() client: Socket
  ) {
    try {
      await this.gameService.pauseGame(data.hostId, data.roomId);
      const details = await this.roomService.getRoomDetails(data.roomId);
      this.server.to(data.roomId).emit('room_state', details);
      this.server.to(data.roomId).emit('notification', {
        type: 'GAME_PAUSED',
        message: 'The game has been paused by the host.',
      });
    } catch (err: any) {
      client.emit('error', err.message);
    }
  }

  @SubscribeMessage('resume_game')
  async handleResumeGame(
    @MessageBody() data: { hostId: string; roomId: string },
    @ConnectedSocket() client: Socket
  ) {
    try {
      await this.gameService.resumeGame(data.hostId, data.roomId);
      const details = await this.roomService.getRoomDetails(data.roomId);
      this.server.to(data.roomId).emit('room_state', details);
      this.server.to(data.roomId).emit('notification', {
        type: 'GAME_RESUMED',
        message: 'The game has been resumed by the host.',
      });
    } catch (err: any) {
      client.emit('error', err.message);
    }
  }

  @SubscribeMessage('end_game')
  async handleEndGame(
    @MessageBody() data: { hostId: string; roomId: string },
    @ConnectedSocket() client: Socket
  ) {
    try {
      await this.gameService.endGame(data.hostId, data.roomId);
      const details = await this.roomService.getRoomDetails(data.roomId);
      this.server.to(data.roomId).emit('room_state', details);
      this.server.to(data.roomId).emit('notification', {
        type: 'GAME_FINISHED',
        message: 'The game was ended early by the host.',
      });
    } catch (err: any) {
      client.emit('error', err.message);
    }
  }

  /**
   * Helper to retrieve player socketId
   */
  private async getPlayerSocketId(playerId: string): Promise<string | null> {
    const player = await this.prisma.player.findUnique({ where: { id: playerId } });
    return player ? player.socketId : null;
  }
}
