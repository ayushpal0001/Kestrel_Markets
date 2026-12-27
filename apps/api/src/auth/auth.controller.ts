import { Throttle } from "@nestjs/throttler";
import { Body, Controller, Delete, Get, HttpCode, Post, Query, Res, Request, UseGuards, Param, BadRequestException, UnauthorizedException } from "@nestjs/common";
import type { Response } from "express";
import { env } from "../config/env";
import { JwtAuthGuard } from "../common/jwt-auth.guard";
import { ZodValidationPipe } from "../common/zod.pipe";
import { CurrentUser, CurrentSession } from "../common/current-user.decorator";
import {
  forgotPasswordSchema,
  loginSchema,
  mfaConfirmSchema,
  mfaDisableSchema,
  mfaVerifySchema,
  resendVerificationSchema,
  resetPasswordSchema,
  signupSchema,
  verifyEmailSchema,
} from "./auth.dto";
import { AuthService } from "./auth.service";
import { metaFromRequest } from "./request-meta";
import { randomToken } from "./crypto";
import { env as envConfig } from "../config/env";
import { Public } from "../common/public.decorator";

const REFRESH_MS = 30 * 24 * 60 * 60 * 1000;
const ACCESS_MS = 15 * 60 * 1000;

function setSessionCookies(res: Response, accessToken: string, refreshToken: string, csrfToken: string) {
  const base = {
    secure: envConfig.cookieSecure,
    sameSite: envConfig.cookieSameSite,
    path: "/",
  };
  res.cookie("kestrel_at", accessToken, { ...base, httpOnly: true, maxAge: ACCESS_MS });
  res.cookie("kestrel_rt", refreshToken, { ...base, httpOnly: true, maxAge: REFRESH_MS });
  res.cookie("kestrel_csrf", csrfToken, { ...base, httpOnly: false, maxAge: REFRESH_MS });
}

function clearSessionCookies(res: Response) {
  const base = { secure: envConfig.cookieSecure, sameSite: envConfig.cookieSameSite, path: "/" };
  res.clearCookie("kestrel_at", base);
  res.clearCookie("kestrel_rt", base);
  res.clearCookie("kestrel_csrf", base);
}

@Controller("auth")
@Public()
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  /**
   * Returns the double-submit token for cross-origin web clients, which cannot
   * read the host-only kestrel_csrf cookie. Requires the session cookie; the
   * token is useless without it and CORS limits who can read the response.
   */
  @Get("csrf")
  async csrf(@Request() req: any) {
    const token = req.cookies?.["kestrel_csrf"];
    if (typeof token !== "string" || token.length === 0) {
      throw new UnauthorizedException("No CSRF token");
    }
    return { csrfToken: token };
  }

  @Post("register")
    @Throttle({ default: { limit: 30, ttl: 3_600_000 } })
    async register(
    @Body(new ZodValidationPipe(signupSchema)) body: any,
    @Request() req: any,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.auth.register(body, metaFromRequest(req));
    const csrfToken = randomToken(24);
    setSessionCookies(res, result.accessToken, result.refreshToken, csrfToken);
    return { user: result.user, csrfToken, devEmail: result.devEmail, referral: result.referral };
  }

  @Post("login")
    @Throttle({ default: { limit: 30, ttl: 900_000 } })
    async login(
    @Body(new ZodValidationPipe(loginSchema)) body: { email: string; password: string },
    @Request() req: any,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.auth.login(body, metaFromRequest(req));
    if ("mfaRequired" in result) return result;
    const csrfToken = randomToken(24);
    setSessionCookies(res, result.accessToken, result.refreshToken, csrfToken);
    return { user: result.user, csrfToken };
  }

  @Post("refresh")
  @Throttle({ default: { limit: 60, ttl: 60_000 } })
  async refresh(@Request() req: any, @Res({ passthrough: true }) res: Response) {
    const result = await this.auth.refresh(req.cookies?.["kestrel_rt"] ?? "", metaFromRequest(req));
    const csrfToken = randomToken(24);
    setSessionCookies(res, result.accessToken, result.refreshToken, csrfToken);
    return { user: result.user, csrfToken };
  }

  @Post("logout")
  @HttpCode(200)
  async logout(@Request() req: any, @Res({ passthrough: true }) res: Response) {
    await this.auth.logout(req.cookies?.["kestrel_rt"] ?? "");
    clearSessionCookies(res);
    return { ok: true };
  }

  @Post("verify-email")
  async verifyEmail(@Body(new ZodValidationPipe(verifyEmailSchema)) body: { token: string }) {
    return this.auth.verifyEmail(body.token);
  }

  @Post("resend-verification")
  @Throttle({ default: { limit: 30, ttl: 900_000 } })
  async resendVerification(@Body(new ZodValidationPipe(resendVerificationSchema)) body: { email: string }, @Request() req: any) {
    return this.auth.resendVerification(body.email, metaFromRequest(req));
  }

  @Post("forgot-password")
  @Throttle({ default: { limit: 30, ttl: 900_000 } })
  async forgotPassword(@Body(new ZodValidationPipe(forgotPasswordSchema)) body: { email: string }, @Request() req: any) {
    return this.auth.forgotPassword(body.email, metaFromRequest(req));
  }

  @Post("reset-password")
    @Throttle({ default: { limit: 30, ttl: 900_000 } })
    async resetPassword(
    @Body(new ZodValidationPipe(resetPasswordSchema)) body: { token: string; password: string },
    @Request() req: any,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.auth.resetPassword(body.token, body.password, metaFromRequest(req));
    clearSessionCookies(res);
    return result;
  }

  @Post("mfa/verify")
    @Throttle({ default: { limit: 10, ttl: 900_000 } })
    async mfaVerify(
    @Body(new ZodValidationPipe(mfaVerifySchema)) body: { mfaToken: string; code: string },
    @Request() req: any,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.auth.mfaChallenge(body.mfaToken, body.code, metaFromRequest(req));
    const csrfToken = randomToken(24);
    setSessionCookies(res, result.accessToken, result.refreshToken, csrfToken);
    return { user: result.user, csrfToken };
  }

  @UseGuards(JwtAuthGuard)
  @Post("mfa/enroll")
  async mfaEnroll(@CurrentUser("id") userId: string) {
    return this.auth.mfaEnroll(userId);
  }

  @UseGuards(JwtAuthGuard)
  @Post("mfa/confirm")
  async mfaConfirm(@CurrentUser("id") userId: string, @Body(new ZodValidationPipe(mfaConfirmSchema)) body: { code: string }) {
    return this.auth.mfaConfirm(userId, body.code);
  }

  @UseGuards(JwtAuthGuard)
  @Post("mfa/disable")
  async mfaDisable(
    @CurrentUser("id") userId: string,
    @Body(new ZodValidationPipe(mfaDisableSchema)) body: { password: string; code: string },
  ) {
    return this.auth.mfaDisable(userId, body.password, body.code);
  }

  @UseGuards(JwtAuthGuard)
  @Get("sessions")
  async sessions(@CurrentUser("id") userId: string, @CurrentSession() session: any) {
    const list = await this.auth.listSessions(userId);
    return list.map((item) => ({ ...item, current: item.id === session.id }));
  }

  @UseGuards(JwtAuthGuard)
  @Delete("sessions/:id")
  async revokeSession(@CurrentUser("id") userId: string, @Param("id") id: string) {
    return this.auth.revokeSession(userId, id);
  }

  @Get("google")
  googleStart(@Request() req: any, @Res() res: Response) {
    if (!envConfig.google.clientId || !envConfig.google.clientSecret) {
      throw new BadRequestException("Google OAuth is not configured");
    }
    const state = randomToken(16);
    res.cookie("kestrel_oauth_state", state, {
      httpOnly: true,
      secure: envConfig.cookieSecure,
      sameSite: "lax",
      path: "/api/auth",
      maxAge: 10 * 60 * 1000,
    });
    const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
    url.searchParams.set("client_id", envConfig.google.clientId);
    url.searchParams.set("redirect_uri", envConfig.google.callbackUrl);
    url.searchParams.set("response_type", "code");
    url.searchParams.set("scope", "openid email profile");
    url.searchParams.set("state", state);
    url.searchParams.set("prompt", "select_account");
    res.redirect(url.toString());
  }

  @Get("google/callback")
  async googleCallback(
    @Query("code") code: string | undefined,
    @Query("state") state: string | undefined,
    @Query("error") error: string | undefined,
    @Request() req: any,
    @Res() res: Response,
  ) {
    const target = (path: string) => res.redirect(`${envConfig.appUrl}${path}`);
    if (error) return target("/en/login?error=oauth");
    if (!code || !state || req.cookies?.["kestrel_oauth_state"] !== state) return target("/en/login?error=oauth_state");
    res.clearCookie("kestrel_oauth_state", { path: "/api/auth" });

    try {
      const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
        method: "POST",
        headers: { "content-type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          client_id: envConfig.google.clientId,
          client_secret: envConfig.google.clientSecret,
          code,
          grant_type: "authorization_code",
          redirect_uri: envConfig.google.callbackUrl,
        }),
      });
      if (!tokenResponse.ok) throw new Error("Token exchange failed");
      const tokenPayload = (await tokenResponse.json()) as { access_token: string };
      const userResponse = await fetch("https://openidconnect.googleapis.com/v1/userinfo", {
        headers: { Authorization: `Bearer ${tokenPayload.access_token}` },
      });
      if (!userResponse.ok) throw new Error("Profile request failed");
      const profile = (await userResponse.json()) as {
        sub: string;
        email: string;
        name: string;
        email_verified: boolean;
      };

      const result = await this.auth.oauthLogin(
        { sub: profile.sub, email: profile.email, name: profile.name, emailVerified: profile.email_verified },
        metaFromRequest(req),
      );
      setSessionCookies(res, result.accessToken, result.refreshToken, randomToken(24));
      return target("/en/account");
    } catch {
      return target("/en/login?error=oauth");
    }
  }
}