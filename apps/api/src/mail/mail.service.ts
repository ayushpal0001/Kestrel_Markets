import { Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import * as nodemailer from "nodemailer";
import { env } from "../config/env";

export interface MailMessage {
  to: string;
  subject: string;
  text: string;
  html?: string;
}

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private readonly transport: nodemailer.Transporter | null;

  constructor(private readonly config: ConfigService) {
    if (env.smtp.host) {
      this.transport = nodemailer.createTransport({
        host: env.smtp.host,
        port: env.smtp.port,
        secure: env.smtp.port === 465,
        auth: env.smtp.user ? { user: env.smtp.user, pass: env.smtp.pass } : undefined,
      });
    } else {
      this.transport = null;
    }
  }

  async send(message: MailMessage): Promise<{ dev: boolean }> {
    if (!this.transport) {
      this.logger.log(`[DEV MAIL] to=${message.to} subject="${message.subject}"`);
      this.logger.log(message.text);
      return { dev: true };
    }
    await this.transport.sendMail({
      from: env.smtp.from,
      to: message.to,
      subject: message.subject,
      text: message.text,
      html: message.html,
    });
    return { dev: false };
  }
}