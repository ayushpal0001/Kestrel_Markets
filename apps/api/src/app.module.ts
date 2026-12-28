import { Module } from "@nestjs/common";
import { APP_GUARD } from "@nestjs/core";
import { ConfigModule } from "@nestjs/config";
import { PrismaModule } from "./prisma/prisma.module";
import { MailModule } from "./mail/mail.module";
import { AuthModule } from "./auth/auth.module";
import { UsersModule } from "./users/users.module";
import { AssetsModule } from "./assets/assets.module";
import { HealthModule } from "./health/health.module";
import { TradingModule } from "./trading/trading.module";
import { MarketsModule } from "./markets/markets.module";
import { SportsModule } from "./sports/sports.module";
import { CasinoModule } from "./casino/casino.module";
import { ReferralsModule } from "./referrals/referrals.module";
import { ChatModule } from "./chat/chat.module";
import { PerksModule } from "./perks/perks.module";
import { AdminModule } from "./admin/admin.module";
import { JwtAuthGuard } from "./common/jwt-auth.guard";
import { ThrottlerGuard, ThrottlerModule } from "@nestjs/throttler";

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    PrismaModule,
    MailModule,
    AuthModule,
    UsersModule,
    AssetsModule,
    HealthModule,
    TradingModule,
    MarketsModule,
    SportsModule,
    CasinoModule,
    ReferralsModule,
    ChatModule,
    PerksModule,
    AdminModule,
    ThrottlerModule.forRoot({
      throttlers: [{ name: "default", ttl: 60_000, limit: 600 }],
    }),
  ],
  providers: [
    {
      provide: APP_GUARD,
      useClass: JwtAuthGuard,
    },
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
  ],
})
export class AppModule {}