import { Controller, Get } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";
import { env } from "../config/env";
import { Public } from "../common/public.decorator";

@Controller()
@Public()
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  @Get("health")
  async health() {
    await this.prisma.$queryRaw`SELECT 1`;
    return {
      status: "ok",
      service: "kestrel-api",
      time: new Date().toISOString(),
      realMoneyEnabled: env.realMoney,
      demoBalance: env.demoBalance,
      simulatedPrices: true,
    };
  }

  @Get("meta")
  async meta() {
    const blocked = await this.prisma.blockedCountry.findMany({ orderBy: { code: "asc" } });
    return {
      appName: "Kestrel Markets",
      locales: ["en", "ar"],
      demoBalance: env.demoBalance,
      realMoneyEnabled: env.realMoney,
      featureFlags: env.featureFlags,
      blockedCountries: blocked.map((country) => ({ code: country.code, reason: country.reason })),
      supportEmail: "support@kestrel.example",
    };
  }
}