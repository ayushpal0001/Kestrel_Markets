import type { Request } from "express";

export interface RequestMeta {
  ip?: string;
  userAgent?: string;
}

export function metaFromRequest(req: Request): RequestMeta {
  return {
    ip: req.ip,
    userAgent: req.headers["user-agent"],
  };
}