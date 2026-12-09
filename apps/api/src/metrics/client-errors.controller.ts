import { Body, Controller, HttpCode, Logger, Post, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { AuthenticatedUser, CurrentUser } from '../auth/current-user.decorator';
import { OptionalJwtAuthGuard } from '../auth/optional-jwt-auth.guard';

const clip = (value: unknown, max: number) => (typeof value === 'string' ? value.slice(0, max) : undefined);

@Controller('client-errors')
export class ClientErrorsController {
  private readonly logger = new Logger('ClientError');

  @Post()
  @HttpCode(204)
  @UseGuards(OptionalJwtAuthGuard)
  @Throttle({ default: { ttl: 60_000, limit: 10 } })
  report(@CurrentUser() user: AuthenticatedUser | null, @Body() body: Record<string, unknown>) {
    this.logger.error(JSON.stringify({
      userId: user?.id ?? null,
      message: clip(body?.message, 1000),
      stack: clip(body?.stack, 4000),
      componentStack: clip(body?.componentStack, 4000),
      where: clip(body?.where, 200),
      fatal: body?.fatal === true,
      platform: clip(body?.platform, 20),
      os: clip(body?.os, 40),
      build: clip(body?.build, 40),
      route: clip(body?.route, 200),
    }));
  }
}
