import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from "@nestjs/common";
import { jwtVerify } from "jose";
import { AdminAccount } from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service";
import { env } from "../config/env";

const adminKey = new TextEncoder().encode(env.jwtSecret);

@Injectable()
export class AdminJwtGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const bearer = request.headers.authorization;
    const token = typeof bearer === "string" && bearer.startsWith("Bearer ") ? bearer.slice(7) : undefined;
    if (!token) throw new UnauthorizedException("Admin authentication required");

    let payload: { sub: string; scope?: string };
    try {
      const verified = await jwtVerify(token, adminKey, { issuer: "kestrel-api" });
      payload = verified.payload as unknown as { sub: string; scope?: string };
    } catch {
      throw new UnauthorizedException("Invalid admin token");
    }
    if (payload.scope !== "admin") throw new UnauthorizedException("Invalid admin token");

    const admin = await this.prisma.adminAccount.findUnique({ where: { id: payload.sub } });
    if (!admin || !admin.active) throw new UnauthorizedException("Admin account is not active");

    request.admin = admin as AdminAccount;
    return true;
  }
}