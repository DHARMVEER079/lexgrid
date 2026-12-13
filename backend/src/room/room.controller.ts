import { Controller, Post, Get, Body, Param, HttpException, HttpStatus } from '@nestjs/common';
import { RoomService } from './room.service';
import { RoomPrivacy } from '../common/types';

@Controller('rooms')
export class RoomController {
  constructor(private roomService: RoomService) {}

  @Get('public')
  async getPublicRooms() {
    try {
      return await this.roomService.getPublicRooms();
    } catch (err: any) {
      throw new HttpException(err.message, HttpStatus.BAD_REQUEST);
    }
  }

  @Post('create')
  async create(
    @Body('hostId') hostId: string,
    @Body('name') name: string,
    @Body('gridSize') gridSize: number,
    @Body('turnTimer') turnTimer: number,
    @Body('maxPlayers') maxPlayers: number,
    @Body('privacy') privacy: RoomPrivacy
  ) {
    try {
      return await this.roomService.createRoom(
        hostId,
        name,
        gridSize || 10,
        turnTimer || 15,
        maxPlayers || 10,
        privacy || RoomPrivacy.PUBLIC
      );
    } catch (err: any) {
      throw new HttpException(err.message, HttpStatus.BAD_REQUEST);
    }
  }

  @Post('join')
  async join(@Body('code') code: string, @Body('playerId') playerId: string) {
    if (!code || !playerId) {
      throw new HttpException('Room code and Player ID are required.', HttpStatus.BAD_REQUEST);
    }
    try {
      return await this.roomService.joinRoom(code, playerId);
    } catch (err: any) {
      throw new HttpException(err.message, HttpStatus.BAD_REQUEST);
    }
  }

  @Get('code/:code')
  async getByCode(@Param('code') code: string) {
    try {
      return await this.roomService.getRoomByCode(code);
    } catch (err: any) {
      throw new HttpException(err.message, HttpStatus.NOT_FOUND);
    }
  }

  @Get(':id')
  async getById(@Param('id') id: string) {
    try {
      const room = await this.roomService.getRoomDetails(id);
      if (!room) {
        throw new HttpException('Room not found', HttpStatus.NOT_FOUND);
      }
      return room;
    } catch (err: any) {
      throw new HttpException(err.message, HttpStatus.BAD_REQUEST);
    }
  }
}
