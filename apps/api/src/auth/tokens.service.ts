import { Injectable } from "@nestjs/common";
import { SignJWT, jwtVerify } from "jose";
import { env } from "../config/env";

const accessKey = new TextEncoder().encode(env.jwtSecret);
const mfaKey = new TextEncoder().encode(env.jwtRefreshSecret);

@Injectable()
export class TokensService {
  async signAccess(userId: string, sessionId: string, role: string): Promise<string> {
    return new SignJWT({ sid: sessionId, role })
      .setProtectedHeader({ alg: "HS256" })
      .setSubject(userId)
      .setIssuer("kestrel-api")
      .setIssuedAt()
      .setExpirationTime("15m")
      .sign(accessKey);
  }

  async verifyAccess(token: string): Promise<{ sub: string; sid: string; role: string }> {
    const { payload } = await jwtVerify(token, accessKey, { issuer: "kestrel-api" });
    return payload as unknown as { sub: string; sid: string; role: string };
  }

  async signMfaChallenge(userId: string): Promise<string> {
    return new SignJWT({ scope: "mfa" })
      .setProtectedHeader({ alg: "HS256" })
      .setSubject(userId)
      .setIssuer("kestrel-api")
      .setIssuedAt()
      .setExpirationTime("5m")
      .sign(mfaKey);
  }

  async verifyMfaChallenge(token: string): Promise<string> {
    const { payload } = await jwtVerify(token, mfaKey, { issuer: "kestrel-api" });
    if (payload.scope !== "mfa") throw new Error("Invalid token");
    return payload.sub as string;
  }
}