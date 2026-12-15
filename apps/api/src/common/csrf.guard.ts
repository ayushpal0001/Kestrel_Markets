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
  "/api/auth/mfa/verify",
  "/api/auth/google/callback",
];

/**
 * Double-submit CSRF protection: a readable `kestrel_csrf` cookie must match
 * the `x-csrf-token` header on state-changing requests. Public auth endpoints
 * that bootstrap the session are exempt; they are also SameSite=Lax and
 * origin-checked by the browser.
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