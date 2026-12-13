import { Controller, Post, Get, Body, Param, HttpException, HttpStatus } from '@nestjs/common';
import { AuthService } from './auth.service';

@Controller('auth')
export class AuthController {
  constructor(private authService: AuthService) {}

  @Post('register')
  async register(@Body('username') username: string) {
    if (!username) {
      throw new HttpException('Username is required.', HttpStatus.BAD_REQUEST);
    }
    try {
      return await this.authService.registerGuest(username);
    } catch (err: any) {
      throw new HttpException(err.message, HttpStatus.BAD_REQUEST);
    }
  }

  @Get('session/:playerId')
  async validateSession(@Param('playerId') playerId: string) {
    const player = await this.authService.getPlayerById(playerId);
    if (!player) {
      throw new HttpException('Session invalid or expired.', HttpStatus.UNAUTHORIZED);
    }
    return player;
  }
}
