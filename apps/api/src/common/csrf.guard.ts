import {
  BadRequestException,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from "@nestjs/common";

const PUBLIC_PATHS = [
  "/api/auth/register",
  "/api/auth/login",
  "/api/auth/refresh",
  "/api/auth/forgot-password",
  "/api/auth/reset-password",
  "/api/auth/verify-email",
  "/api/auth/resend-verification",
  "/api/auth/mfa/verify",
  "/api/auth/google/callback",
];

/**
 * Double-submit CSRF protection: a readable `kestrel_csrf` cookie must match
 * the `x-csrf-token` header on state-changing requests. Public auth endpoints
 * that bootstrap a session are exempt; they are SameSite=None and cross-origin
 * checked by CORS. Token-only endpoints (verify-email, reset-password,
 * resend-verification) are exempt because the emailed token is the credential.
 */
@Injectable()
export class CsrfGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest();
    if (["GET", "HEAD", "OPTIONS"].includes(request.method)) return true;
    const path: string = String(request.url ?? "").split("?")[0];
    if (PUBLIC_PATHS.some((publicPath) => path.startsWith(publicPath))) return true;

    const cookieToken = request.cookies?.["kestrel_csrf"];
    const headerToken = request.headers["x-csrf-token"];
    if (typeof cookieToken !== "string" || typeof headerToken !== "string" || cookieToken !== headerToken) {
      throw new ForbiddenException("Invalid CSRF token");
    }
    return true;
  }
}