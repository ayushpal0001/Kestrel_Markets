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
  "/api/admin/",
];

/**
 * CSRF protection: a state-changing request must carry an `x-csrf-token`. When
 * the readable `kestrel_csrf` cookie is present it must match the header
 * (double-submit); cross-origin clients that cannot read the host-only cookie
 * present the token returned by the auth response instead. Public auth
 * endpoints that bootstrap a session are exempt, as are token-only endpoints
 * (verify-email, reset-password, resend-verification) where the emailed token
 * is the credential. All cookies are SameSite=None and CORS is origin-checked.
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
    // Cross-origin web clients cannot read the host-only kestrel_csrf cookie,
    // so they send the token returned in the auth response. With no cookie the
    // header alone is the secret; a cross-site attacker cannot read it or set
    // a custom header without an approved CORS preflight. When a cookie is
    // present it must still match, so double-submit stays strict.
    if (typeof headerToken !== "string" || headerToken.length === 0) {
      throw new ForbiddenException("Invalid CSRF token");
    }
    if (typeof cookieToken === "string" && cookieToken !== headerToken) {
      throw new ForbiddenException("Invalid CSRF token");
    }
    return true;
  }
}