import "reflect-metadata";
import { Logger } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import cookieParser from "cookie-parser";
import helmet from "helmet";
import { AppModule } from "./app.module";
import { env } from "./config/env";
import { CsrfGuard } from "./common/csrf.guard";

async function bootstrap() {
  const app = await NestFactory.create(AppModule, { bufferLogs: true });
  app.use(cookieParser());
  app.use(helmet());
  app.getHttpAdapter().getInstance().set("trust proxy", 1);
  app.enableCors({
    origin: (origin: string | undefined, callback: (err: Error | null, allow?: boolean) => void) => {
      if (!origin || env.corsOrigins.includes(origin)) callback(null, true);
      else callback(null, false); // no CORS headers; browser blocks the response
    },
    credentials: true,
  });
  app.setGlobalPrefix("api");
  app.useGlobalGuards(new CsrfGuard());
  await app.listen(env.port, "0.0.0.0");
  Logger.log(`Kestrel API listening on http://localhost:${env.port}/api`);
}

void bootstrap();