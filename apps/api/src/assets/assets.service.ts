import { BadRequestException, Injectable } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";
import { env } from "../config/env";

@Injectable()
export class AssetsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(params: { category?: string; query?: string; otc?: string; includeDisabled?: string } ) {
    const where: any = {};
    if (params.includeDisabled !== "true") where.status = "ENABLED";
    if (params.category && params.category !== "ALL") where.category = params.category as any;
    if (params.otc === "true") where.isOtc = true;
    if (params.query) {
      const q = params.query.trim();
      where.OR = [{ symbol: { contains: q, mode: "insensitive" } }, { name: { contains: q, mode: "insensitive" } }];
    }
    return this.prisma.asset.findMany({
      where,
      select: {
        id: true,
        symbol: true,
        name: true,
        category: true,
        decimals: true,
        minStake: true,
        maxStake: true,
        payoutRate: true,
        status: true,
        isOtc: true,
        expiryOptions: true,
      },
      orderBy: [{ category: "asc" }, { symbol: "asc" }],
    });
  }

  async detail(symbol: string) {
    const asset = await this.prisma.asset.findUnique({
      where: { symbol },
      include: { revisions: { orderBy: { createdAt: "desc" }, take: 1 } },
    });
    if (!asset) throw new BadRequestException("Asset not found");
    return asset;
  }
}