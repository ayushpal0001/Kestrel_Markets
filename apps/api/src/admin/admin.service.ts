import { BadRequestException, Injectable, UnauthorizedException } from "@nestjs/common";
import { SignJWT, jwtVerify } from "jose";
import { verifyPassword } from "../auth/crypto";
import { PrismaService } from "../prisma/prisma.service";
import { MarketsService } from "../markets/markets.service";
import { env } from "../config/env";

const adminKey = new TextEncoder().encode(env.jwtSecret);

const DUMMY_ADMIN_HASH = "$argon2id$v=19$m=19456,t=2,p=1$AAAAAAAAAAAAAAAAAAAAAA$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA";

@Injectable()
export class AdminService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly markets: MarketsService,
  ) {}

  async login(email: string, password: string) {
    const admin = await this.prisma.adminAccount.findUnique({ where: { email } });
    const valid = await verifyPassword(password, admin?.active ? admin.passwordHash : DUMMY_ADMIN_HASH);
    if (!admin || !admin.active || !valid) throw new UnauthorizedException("Invalid credentials");

    await this.prisma.adminAccount.update({ where: { id: admin.id }, data: { lastLoginAt: new Date() } });
    const token = await new SignJWT({ sub: admin.id, role: admin.role, scope: "admin" })
      .setProtectedHeader({ alg: "HS256" })
      .setSubject(admin.id)
      .setIssuer("kestrel-api")
      .setIssuedAt()
      .setExpirationTime("8h")
      .sign(adminKey);

    return {
      token,
      admin: {
        id: admin.id,
        email: admin.email,
        role: admin.role,
        permissions: admin.permissions,
      },
    };
  }

  async resolve(adminId: string, marketId: string, outcomeId: string, source: string) {
    const market = await this.markets.resolveMarket(adminId, marketId, outcomeId, source);
    return { market: { id: market.id, slug: market.slug, status: market.status, resolvedOutcomeId: market.resolvedOutcomeId } };
  }

  async cancel(adminId: string, marketId: string) {
    const market = await this.markets.cancelMarket(adminId, marketId);
    return { market: { id: market.id, slug: market.slug, status: market.status } };
  }
}