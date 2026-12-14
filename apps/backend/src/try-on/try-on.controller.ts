import { Body, Controller, Get, HttpCode, Post, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import type { JwtAccessPayload } from '../auth/strategies/jwt-access.strategy';
import { RenderTryOnDto } from './dto/render-try-on.dto';
import { TryOnService } from './try-on.service';

@Controller('try-on')
@UseGuards(JwtAuthGuard)
export class TryOnController {
  constructor(private readonly tryOnService: TryOnService) {}

  @Get('status')
  status(@CurrentUser() user: JwtAccessPayload) {
    return this.tryOnService.status(user.sub);
  }

  /** Generates (or returns the cached) photo of the user's avatar wearing the items. */
  @Post('render')
  @HttpCode(200)
  @Throttle({ default: { limit: 6, ttl: 60000 } })
  render(@CurrentUser() user: JwtAccessPayload, @Body() dto: RenderTryOnDto) {
    return this.tryOnService.render(user.sub, dto.items);
  }
}
