import { createParamDecorator, ExecutionContext } from "@nestjs/common";

export const CurrentUser = createParamDecorator((data: string | undefined, ctx: ExecutionContext) => {
  const request = ctx.switchToHttp().getRequest();
  if (!data) return request.user;
  return request.user?.[data];
});

export const CurrentSession = createParamDecorator((_data: unknown, ctx: ExecutionContext) => {
  return ctx.switchToHttp().getRequest().session;
});

export const CurrentAdmin = createParamDecorator((data: string | undefined, ctx: ExecutionContext) => {
  const admin = ctx.switchToHttp().getRequest().admin;
  return data ? admin?.[data] : admin;
});