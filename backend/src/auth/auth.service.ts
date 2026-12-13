import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class AuthService {
  constructor(private prisma: PrismaService) {}

  /**
   * Registers a player, resolving username duplicates automatically (e.g., Rahul -> Rahul(2))
   */
  async registerGuest(proposedUsername: string) {
    const baseUsername = proposedUsername.trim().replace(/\s+/g, ' ');
    if (baseUsername.length < 2) {
      throw new Error('Username must be at least 2 characters.');
    }

    let finalUsername = baseUsername;
    let counter = 2;

    // Resolve name collision
    while (true) {
      const existing = await this.prisma.player.findUnique({
        where: { username: finalUsername },
      });
      if (!existing) {
        break;
      }
      finalUsername = `${baseUsername}(${counter})`;
      counter++;
    }

    // Create player record
    const player = await this.prisma.player.create({
      data: {
        username: finalUsername,
      },
    });

    return {
      playerId: player.id,
      username: player.username,
    };
  }

  /**
   * Recovers player session by ID
   */
  async getPlayerById(playerId: string) {
    return this.prisma.player.findUnique({
      where: { id: playerId },
    });
  }
}
