import { BadRequestException, ConflictException, Injectable, NotFoundException, UnauthorizedException } from "@nestjs/common";
import { ThrottlerException } from "@nestjs/throttler";
import { UserStatus, type AccountType } from "@prisma/client";
import { env } from "../config/env";
import { PrismaService } from "../prisma/prisma.service";
import { LedgerService, microsFromDecimal } from "../ledger/ledger.service";
import { MailService } from "../mail/mail.service";
import { TokensService } from "./tokens.service";
import { ReferralsService } from "../referrals/referrals.service";
import { generateTotpSecret, otpauthUri, verifyTotp } from "./crypto";
import { decryptSecret, encryptSecret } from "./secret-box";
import { hashPassword, randomToken, sha256, verifyPassword } from "./crypto";
import type { RequestMeta } from "./request-meta";

const REFRESH_TTL_MS = 30 * 24 * 60 * 60 * 1000;

const publicUserSelect = {
  id: true,
  email: true,
  name: true,
  country: true,
  locale: true,
  emailVerifiedAt: true,
  status: true,
  role: true,
  tier: true,
  kycStatus: true,
  totalDeposits: true,
  createdAt: true,
  wallets: true,
  settings: true,
  mfa: { select: { id: true, type: true, confirmedAt: true } },
} as const;

export type PublicUser = Awaited<ReturnType<AuthService["safeUser"]>>;

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly mail: MailService,
    private readonly tokens: TokensService,
    private readonly ledger: LedgerService,
    private readonly referrals: ReferralsService,
  ) {}

  private async safeUser(userId: string) {
    return this.prisma.user.findUnique({
      where: { id: userId },
      select: publicUserSelect,
    });
  }

  private async issueSession(
    user: { id: string; role: string },
    meta: RequestMeta,
    mfaVerifiedAt = new Date(),
  ) {
    const refreshToken = randomToken(48);
    const session = await this.prisma.session.create({
      data: {
        userId: user.id,
        refreshTokenHash: sha256(refreshToken),
        userAgent: meta.userAgent?.slice(0, 400),
        ip: meta.ip?.slice(0, 64),
        expiresAt: new Date(Date.now() + REFRESH_TTL_MS),
        mfaVerifiedAt,
      },
    });
    const accessToken = await this.tokens.signAccess(user.id, session.id, user.role);
    return { accessToken, refreshToken, sessionId: session.id };
  }

  private async audit(userId: string | null, action: string, meta: RequestMeta, metadata?: unknown) {
    await this.prisma.auditLog.create({
      data: {
        actorId: userId,
        action,
        entity: "Auth",
        ip: meta.ip?.slice(0, 64),
        userAgent: meta.userAgent?.slice(0, 400),
        metadata: metadata as object | undefined,
      },
    });
  }

  async register(dto: any, meta: RequestMeta) {
    const existing = await this.prisma.user.findUnique({ where: { email: dto.email } });
    if (existing) throw new ConflictException("An account with this email already exists.");

    const blocked = await this.prisma.blockedCountry.findUnique({ where: { code: dto.country } });
    if (blocked) throw new ConflictException("Sign-ups are not yet available in your country.");

    const passwordHash = await hashPassword(dto.password);
    const verificationToken = randomToken(32);
    const demoBalance = env.demoBalance;
    let referral: Awaited<ReturnType<ReferralsService["attachSignup"]>> | null = null;

    const user = await this.prisma.$transaction(async (tx) => {
      const created = await tx.user.create({
        data: {
          name: dto.name,
          email: dto.email,
          country: dto.country,
          dateOfBirth: new Date(`${dto.dateOfBirth}T00:00:00Z`),
          passwordHash,
          marketingConsent: dto.marketingConsent,
          termsAcceptedAt: new Date(),
          wallets: {
            create: [
              { accountType: "DEMO", balance: demoBalance },
              { accountType: "LIVE", balance: 0 },
            ],
          },
          settings: { create: {} },
          verificationTokens: {
            create: {
              tokenHash: sha256(verificationToken),
              type: "EMAIL_VERIFY",
              expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
            },
          },
        },
        select: { id: true, role: true },
      });
      await this.ledger.postJournal(tx, {
        userId: created.id,
        currency: "USD",
        type: "BONUS",
        memo: "Signup demo balance",
        amountMicros: microsFromDecimal(demoBalance.toString()),
        refType: "SIGNUP",
        idempotencyKey: `signup-demo-${randomToken(8)}`,
      });
      referral = await this.referrals.attachSignup(tx, created.id, dto.referralCode);
      return created;
    });

    const mail = await this.mail.send({
      to: dto.email,
      subject: "Verify your Kestrel email",
      text: `Welcome to Kestrel Markets.\n\nVerify your email address:\n${env.appUrl}/en/verify-email?token=${verificationToken}\n\nThis link expires in 24 hours.\n\nIf you did not create this account, ignore this message.`,
      html: `<p>Welcome to <strong>Kestrel Markets</strong>.</p><p><a href="${env.appUrl}/en/verify-email?token=${verificationToken}">Verify your email</a>. This link expires in 24 hours.</p>`,
    });

    const full = await this.safeUser(user.id);
    const session = await this.issueSession(user, meta);

    await this.audit(user.id, "auth.register", meta, { email: dto.email });

    return {
      user: full,
      accessToken: session.accessToken,
      refreshToken: session.refreshToken,
      sessionId: session.sessionId,
      devEmail: env.devEmailLinks && mail.dev ? `${env.appUrl}/en/verify-email?token=${verificationToken}` : undefined,
      referral: referral ?? undefined,
    };
  }

  async login(dto: { email: string; password: string }, meta: RequestMeta) {
    const user = await this.prisma.user.findUnique({
      where: { email: dto.email },
      include: { mfa: true },
    });

    if (!user?.passwordHash) {
      await verifyPassword(dto.password, "$argon2id$v=19$m=19456,t=2,p=1$AAAAAAAAAAAAAAAAAAAAAA$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA");
      throw new UnauthorizedException("Invalid email or password");
    }

    const valid = await verifyPassword(dto.password, user.passwordHash);
    if (!valid) {
      await this.audit(user.id, "auth.login_failed", meta, { email: dto.email });
      throw new UnauthorizedException("Invalid email or password");
    }

    if (user.status !== UserStatus.ACTIVE) {
      throw new UnauthorizedException("This account is not active. Contact support.");
    }

    if (user.mfa?.confirmedAt) {
      const mfaToken = await this.tokens.signMfaChallenge(user.id);
      return { mfaRequired: true as const, mfaToken, user: await this.safeUser(user.id) };
    }

    const session = await this.issueSession(user, meta);
    await this.prisma.session.update({
      where: { id: session.sessionId },
      data: { lastUsedAt: new Date() },
    });
    await this.audit(user.id, "auth.login", meta);

    return {
      user: await this.safeUser(user.id),
      accessToken: session.accessToken,
      refreshToken: session.refreshToken,
      sessionId: session.sessionId,
    };
  }

  async refresh(refreshToken: string, meta: RequestMeta) {
    if (!refreshToken) throw new UnauthorizedException("Missing refresh token");

    const session = await this.prisma.session.findUnique({
      where: { refreshTokenHash: sha256(refreshToken) },
      include: { user: { include: { mfa: true } } },
    });

    if (!session || session.revokedAt || session.expiresAt < new Date()) {
      throw new UnauthorizedException("Session expired");
    }
    if (session.user.status !== UserStatus.ACTIVE) throw new UnauthorizedException("This account is not active");
    if (session.user.mfa?.confirmedAt && !session.mfaVerifiedAt) {
      throw new UnauthorizedException("Multi-factor authentication required");
    }

    const nextRefresh = randomToken(48);
    await this.prisma.session.update({
      where: { id: session.id },
      data: { refreshTokenHash: sha256(nextRefresh), lastUsedAt: new Date() },
    });
    const accessToken = await this.tokens.signAccess(session.user.id, session.id, session.user.role);

    await this.audit(session.user.id, "auth.refresh", meta);

    return {
      user: await this.safeUser(session.user.id),
      accessToken,
      refreshToken: nextRefresh,
      sessionId: session.id,
    };
  }

  async logout(refreshToken: string): Promise<void> {
    if (!refreshToken) return;
    await this.prisma.session.updateMany({
      where: { refreshTokenHash: sha256(refreshToken) },
      data: { revokedAt: new Date() },
    });
  }

  async verifyEmail(token: string) {
    return this.consumeToken(token, "EMAIL_VERIFY", async (userId) => {
      await this.prisma.user.update({ where: { id: userId }, data: { emailVerifiedAt: new Date() } });
    });
  }

  async resendVerification(email: string, meta: RequestMeta) {
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (!user || user.emailVerifiedAt) return { ok: true };

    const token = randomToken(32);
    await this.prisma.verificationToken.create({
      data: {
        tokenHash: sha256(token),
        userId: user.id,
        type: "EMAIL_VERIFY",
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
      },
    });
    await this.mail.send({
      to: email,
      subject: "Verify your Kestrel email",
      text: `Verify your email address:\n${env.appUrl}/en/verify-email?token=${token}\n\nThis link expires in 24 hours.`,
      html: `<p><a href="${env.appUrl}/en/verify-email?token=${token}">Verify your email</a>. Expires in 24 hours.</p>`,
    });
    await this.audit(user.id, "auth.verify_resent", meta);
    return { ok: true };
  }

  async forgotPassword(email: string, meta: RequestMeta) {
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (!user) return { ok: true };

    const token = randomToken(32);
    await this.prisma.verificationToken.create({
      data: {
        tokenHash: sha256(token),
        userId: user.id,
        type: "PASSWORD_RESET",
        expiresAt: new Date(Date.now() + 60 * 60 * 1000),
      },
    });
    const url = `${env.appUrl}/en/reset-password?token=${token}`;
    await this.mail.send({
      to: email,
      subject: "Reset your Kestrel password",
      text: `Reset your password:\n${url}\n\nThis link expires in 60 minutes. If you did not request this, ignore this email.`,
      html: `<p><a href="${url}">Reset your password</a>. Expires in 60 minutes.</p>`,
    });
    await this.audit(user.id, "auth.password_reset_requested", meta);
    return { ok: true, devUrl: env.devEmailLinks ? url : undefined };
  }

  async resetPassword(token: string, newPassword: string, meta: RequestMeta) {
    const tokenHash = sha256(token);
    const record = await this.prisma.verificationToken.findUnique({
      where: { tokenHash },
      include: { user: true },
    });
    if (!record || record.type !== "PASSWORD_RESET" || record.usedAt || record.expiresAt < new Date() || !record.userId) {
      throw new BadRequestException("This reset link is invalid or has expired");
    }
    const targetUserId = record.userId;
    const passwordHash = await hashPassword(newPassword);
    await this.prisma.$transaction(async (tx) => {
      const claimed = await tx.verificationToken.updateMany({
        where: { id: record.id, usedAt: null },
        data: { usedAt: new Date() },
      });
      if (claimed.count === 0) throw new BadRequestException("This reset link is invalid or has expired");
      await tx.user.update({ where: { id: targetUserId }, data: { passwordHash } });
      await tx.session.updateMany({ where: { userId: targetUserId }, data: { revokedAt: new Date() } });
    });
    await this.audit(targetUserId, "auth.password_reset", meta);
    return { ok: true };
  }

  private async consumeToken(
    token: string,
    type: "EMAIL_VERIFY" | "PASSWORD_RESET",
    action: (userId: string) => Promise<void>,
  ) {
    const record = await this.prisma.verificationToken.findUnique({ where: { tokenHash: sha256(token) } });
    if (!record || record.type !== type || record.usedAt || record.expiresAt < new Date() || !record.userId) {
      throw new BadRequestException("This link is invalid or has expired");
    }
    const claimed = await this.prisma.verificationToken.updateMany({
      where: { id: record.id, usedAt: null },
      data: { usedAt: new Date() },
    });
    if (claimed.count === 0) throw new BadRequestException("This link is invalid or has expired");
    await action(record.userId);
    return { ok: true };
  }

  async mfaEnroll(userId: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId }, include: { mfa: true } });
    if (!user) throw new UnauthorizedException();
    if (user.mfa?.confirmedAt) throw new ConflictException("Multi-factor authentication is already enabled");

    const secret = generateTotpSecret();
    await this.prisma.userMfa.upsert({
      where: { userId },
      create: { userId, secret: encryptSecret(secret), type: "TOTP" },
      update: { secret: encryptSecret(secret), confirmedAt: null },
    });
    return {
      secret,
      otpauthUri: otpauthUri(secret, user.email),
      message: "Add this secret to your authenticator app, then confirm the 6-digit code.",
    };
  }

  async mfaConfirm(userId: string, code: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId }, include: { mfa: true } });
    if (!user?.mfa || user.mfa.confirmedAt) throw new BadRequestException("Set up MFA first");
    if (!verifyTotp(decryptSecret(user.mfa.secret), code)) throw new BadRequestException("Invalid code");
    await this.prisma.userMfa.update({ where: { userId }, data: { confirmedAt: new Date() } });
    return { ok: true };
  }

  async mfaDisable(userId: string, password: string, code: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId }, include: { mfa: true } });
    if (!user?.passwordHash) throw new BadRequestException("No password is associated with this account");
    if (!(await verifyPassword(password, user.passwordHash))) throw new UnauthorizedException("Incorrect password");
    if (!user.mfa || !verifyTotp(decryptSecret(user.mfa.secret), code)) throw new BadRequestException("Invalid code");
    await this.prisma.userMfa.delete({ where: { userId } });
    return { ok: true };
  }

  async mfaChallenge(mfaToken: string, code: string, meta: RequestMeta) {
    let userId: string;
    try {
      userId = await this.tokens.verifyMfaChallenge(mfaToken);
    } catch {
      throw new UnauthorizedException("MFA session expired. Please log in again.");
    }
    const user = await this.prisma.user.findUnique({ where: { id: userId }, include: { mfa: true } });
    if (!user?.mfa?.confirmedAt) throw new UnauthorizedException("MFA is not enabled");
    if (user.status !== UserStatus.ACTIVE) throw new UnauthorizedException("This account is not active");
    const now = new Date();
    if (user.mfa.lastUsedAt && now.getTime() - user.mfa.lastUsedAt.getTime() < 30_000) {
      throw new ThrottlerException("Too many attempts. Try again shortly.");
    }
    if (!verifyTotp(decryptSecret(user.mfa.secret), code)) throw new BadRequestException("Invalid code");
    const claimed = await this.prisma.userMfa.updateMany({
      where: {
        userId,
        OR: [{ lastUsedAt: null }, { lastUsedAt: { lt: new Date(now.getTime() - 30_000) } }],
      },
      data: { lastUsedAt: now },
    });
    if (claimed.count === 0) throw new ThrottlerException("Too many attempts. Try again shortly.");

    const session = await this.issueSession(user, meta);
    await this.audit(user.id, "auth.mfa_login", meta);
    return {
      user: await this.safeUser(user.id),
      accessToken: session.accessToken,
      refreshToken: session.refreshToken,
      sessionId: session.sessionId,
    };
  }

  async listSessions(userId: string) {
    const sessions = await this.prisma.session.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        createdAt: true,
        lastUsedAt: true,
        expiresAt: true,
        revokedAt: true,
        userAgent: true,
        ip: true,
        mfaVerifiedAt: true,
      },
    });
    return sessions.map((session) => ({ ...session, current: false }));
  }

  async revokeSession(userId: string, sessionId: string) {
    const result = await this.prisma.session.updateMany({
      where: { id: sessionId, userId },
      data: { revokedAt: new Date() },
    });
    if (result.count === 0) throw new NotFoundException("Session not found");
    return { ok: true };
  }

  async oauthLogin(profile: { sub: string; email: string; name: string; emailVerified: boolean }, meta: RequestMeta) {
    if (!profile.emailVerified) throw new UnauthorizedException("Please verify your Google account first");

    const existingAccount = await this.prisma.oAuthAccount.findUnique({
      where: { provider_providerAccountId: { provider: "google", providerAccountId: profile.sub } },
      include: { user: true },
    });

    if (existingAccount) {
      if (existingAccount.user.status !== UserStatus.ACTIVE) throw new UnauthorizedException("This account is not active");
      const session = await this.issueSession(existingAccount.user, meta);
      await this.audit(existingAccount.user.id, "auth.oauth_login", meta);
      return {
        user: await this.safeUser(existingAccount.user.id),
        accessToken: session.accessToken,
        refreshToken: session.refreshToken,
        sessionId: session.sessionId,
      };
    }

    const byEmail = await this.prisma.user.findUnique({ where: { email: profile.email } });
    if (byEmail) {
      if (byEmail.status !== UserStatus.ACTIVE) throw new UnauthorizedException("This account is not active");
      await this.prisma.oAuthAccount.create({
        data: { provider: "google", providerAccountId: profile.sub, userId: byEmail.id },
      });
      if (!byEmail.emailVerifiedAt) {
        await this.prisma.user.update({ where: { id: byEmail.id }, data: { emailVerifiedAt: new Date() } });
      }
      const session = await this.issueSession(byEmail, meta);
      await this.audit(byEmail.id, "auth.oauth_login", meta);
      return {
        user: await this.safeUser(byEmail.id),
        accessToken: session.accessToken,
        refreshToken: session.refreshToken,
        sessionId: session.sessionId,
      };
    }

    const demoBalance = env.demoBalance;
    const user = await this.prisma.$transaction(async (tx) => {
      const created = await tx.user.create({
        data: {
          name: profile.name,
          email: profile.email,
          country: env.defaultCountry,
          dateOfBirth: new Date("1990-01-01T00:00:00Z"),
          passwordHash: null,
          emailVerifiedAt: new Date(),
          termsAcceptedAt: new Date(),
          wallets: { create: [{ accountType: "DEMO", balance: demoBalance }, { accountType: "LIVE", balance: 0 }] },
          settings: { create: {} },
          verificationTokens: { create: { tokenHash: sha256(randomToken(32)), type: "EMAIL_VERIFY", expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000) } },
          oauthAccounts: { create: { provider: "google", providerAccountId: profile.sub } },
        },
        select: { id: true, role: true },
      });
      await this.ledger.postJournal(tx, {
        userId: created.id,
        currency: "USD",
        type: "BONUS",
        memo: "OAuth signup demo balance",
        amountMicros: microsFromDecimal(demoBalance.toString()),
        refType: "SIGNUP",
        idempotencyKey: `oauth-demo-${randomToken(8)}`,
      });
      return created;
    });

    const session = await this.issueSession(user, meta);
    await this.audit(user.id, "auth.oauth_register", meta);
    return {
      user: await this.safeUser(user.id),
      accessToken: session.accessToken,
      refreshToken: session.refreshToken,
      sessionId: session.sessionId,
    };
  }
}