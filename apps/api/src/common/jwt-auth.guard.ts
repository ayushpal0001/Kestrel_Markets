import { CanActivate, ExecutionContext, Injectable, UnauthorizedException, SetMetadata } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { jwtVerify } from "jose";
import { UserStatus } from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service";
import { env } from "../config/env";

export const IS_PUBLIC_KEY = "isPublic";
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly prisma: PrismaService,
    private readonly reflector: Reflector,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const request = context.switchToHttp().getRequest();
    const bearer = request.headers.authorization;
    const token =
      (typeof bearer === "string" && bearer.startsWith("Bearer ") ? bearer.slice(7) : undefined) ??
      request.cookies?.["kestrel_at"];

    if (!token) throw new UnauthorizedException("Authentication required");

    let payload: { sub: string; sid: string; role: string };
    try {
      const key = new TextEncoder().encode(env.jwtSecret);
      const verified = await jwtVerify(token, key, { issuer: "kestrel-api" });
      payload = verified.payload as unknown as { sub: string; sid: string; role: string };
    } catch {
      throw new UnauthorizedException("Invalid or expired session");
    }

    if (!payload.sid) throw new UnauthorizedException("Invalid or expired session");

    const session = await this.prisma.session.findUnique({
      where: { id: payload.sid },
      include: { user: { include: { mfa: true } } },
    });

    if (!session || session.revokedAt || session.expiresAt < new Date()) {
      throw new UnauthorizedException("Session expired");
    }
    if (session.user.mfa?.confirmedAt && !session.mfaVerifiedAt) {
      throw new UnauthorizedException("Multi-factor authentication required");
    }
    if (session.user.status !== UserStatus.ACTIVE) {
      throw new UnauthorizedException("This account is not active");
    }

    request.user = session.user;
    request.session = session;
    return true;
  }
}