import { BadRequestException, CanActivate, ExecutionContext, Injectable, PipeTransform } from "@nestjs/common";
import type { ZodTypeAny } from "zod";
import { z } from "zod";

@Injectable()
export class ZodValidationPipe<T extends ZodTypeAny> implements PipeTransform {
  constructor(private readonly schema: T) {}

  transform(value: unknown): z.infer<T> {
    const result = this.schema.safeParse(value);
    if (!result.success) {
      throw new BadRequestException({
        message: "Validation failed",
        issues: result.error.issues.map((issue) => ({
          path: issue.path.join(".") || "body",
          message: issue.message,
        })),
      });
    }
    return result.data;
  }
}