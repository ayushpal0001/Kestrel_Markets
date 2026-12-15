import { Controller, Get, Param, Query } from "@nestjs/common";
import { Public } from "../common/public.decorator";
import { ZodValidationPipe } from "../common/zod.pipe";
import { AssetsService } from "./assets.service";
import { listAssetsSchema } from "./assets.dto";

@Controller("assets")
@Public()
export class AssetsController {
  constructor(private readonly assets: AssetsService) {}

  @Get()
  list(@Query(new ZodValidationPipe(listAssetsSchema)) query: any) {
    return this.assets.list(query);
  }

  @Get(":symbol")
  detail(@Param("symbol") symbol: string) {
    return this.assets.detail(symbol);
  }
}