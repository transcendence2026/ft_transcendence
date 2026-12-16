import { Throttle } from '@nestjs/throttler';
import { Controller, Post, Body, UseGuards, Request, Res } from '@nestjs/common';
import type { Response } from 'express';
import { JwtAuthGuard } from '../guards/jwt-auth.guard.js'; // Tu guard personalizado
import { TwoFactorService } from './two-factor.service.js';
import { AuthService } from '../auth.service.js';

@Controller('api/auth/2fa')
export class TwoFactorController {
	constructor(
		private readonly twoFactorService: TwoFactorService,
		private readonly authService: AuthService,
	) {}

	// generate: Generates the secret code and QR image to activate 2FA
	@Post('generate')
	@UseGuards(JwtAuthGuard)
	async registerTwofactor(@Request() req: any) {
		const userId = req.user.id;
		const userEmail = req.user.email;
		return this.twoFactorService.generateTwoFactorSecret(userId, userEmail);
	}

	// turn-on: Enables 2FA after entering the 6-digit code from their phone.
	@Post('turn-on')
	@Throttle({ default: { limit: 10, ttl: 60000 } })
	@UseGuards(JwtAuthGuard)
	async turnOnTwoFactor(
		@Request() req: any,
		@Body('code') code: string
	) {
		const userId = req.user.id;
		await this.twoFactorService.turnOnTwoFactor(userId, code);
		return { message: 'Two-factor authentication successfully enabled'};
	}

	@Post('authenticate')
	@Throttle({ default: { limit: 10, ttl: 60000 } })
  async authenticate2fa(
    @Body('userId') userId: string,
    @Body('code') code: string,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.authService.authenticate2faLogin(userId, code);

    const isProd = process.env.NODE_ENV === 'production';
    const cookieOptions = {
      httpOnly: true,
      secure: isProd, // HTTPS
      sameSite: 'lax' as const,
    };

	// Short-lived token (Access Token)-> 15 min
    if (result.accessToken) {
      res.cookie('accessToken', result.accessToken, {
        ...cookieOptions,
        maxAge: 15 * 60 * 1000,
        path: '/',
      });
    }

	//long-lived token (Refresh Token) -> 7 days
    if (result.refreshToken) {
      res.cookie('refreshToken', result.refreshToken, {
        ...cookieOptions,
        maxAge: 7 * 24 * 60 * 60 * 1000,
        path: '/api/auth/refresh',
      });
    }
	const { accessToken, refreshToken, token, ...safeResult } = result;
    return safeResult;
  }

	// turn-off: Disable 2FA
	@Post('turn-off')
	@UseGuards(JwtAuthGuard)
	async turnOffTwoFactor(
		@Request() req: any,
		@Body('code') code: string
	) {
		await this.twoFactorService.turnOffTwoFactor(req.user.id, code);
		return { message: 'Two-factor authentication successfully disabled'};
	}
}