import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { env, isTest } from '../../config/env.js';

export interface MailMessage {
  to: string;
  subject: string;
  text: string;
  html?: string;
}

export interface Mailer {
  send(msg: MailMessage): Promise<void>;
}

/** Dev mailer: prints to the console and writes an .eml file to MAIL_DIR (tmp/mail). */
export class ConsoleFileMailer implements Mailer {
  constructor(
    private readonly dir: string,
    private readonly quiet = false,
  ) {}
  async send(msg: MailMessage): Promise<void> {
    if (!this.quiet) {
      console.log(`\n📧  Email to ${msg.to}: ${msg.subject}\n${msg.text}\n`);
    }
    await mkdir(this.dir, { recursive: true });
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    const safeTo = msg.to.replace(/[^a-z0-9@._-]/gi, '_');
    const eml = [
      `From: ${env.MAIL_FROM}`,
      `To: ${msg.to}`,
      `Subject: ${msg.subject}`,
      `Date: ${new Date().toUTCString()}`,
      'Content-Type: text/plain; charset=utf-8',
      '',
      msg.text,
    ].join('\r\n');
    await writeFile(path.join(this.dir, `${stamp}_${safeTo}.eml`), eml, 'utf8');
  }
}

/** Resend HTTP API (https://resend.com) – no SDK needed. */
export class ResendMailer implements Mailer {
  constructor(private readonly apiKey: string) {}
  async send(msg: MailMessage): Promise<void> {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${this.apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: env.MAIL_FROM,
        to: msg.to,
        subject: msg.subject,
        text: msg.text,
        html: msg.html,
      }),
    });
    if (!res.ok) throw new Error(`Resend failed: ${res.status} ${await res.text()}`);
  }
}

export class SmtpMailer implements Mailer {
  async send(msg: MailMessage): Promise<void> {
    const nodemailer = await import('nodemailer');
    const transport = nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT ?? 587,
      secure: (env.SMTP_PORT ?? 587) === 465,
      auth: env.SMTP_USER ? { user: env.SMTP_USER, pass: env.SMTP_PASS } : undefined,
    });
    await transport.sendMail({ from: env.MAIL_FROM, ...msg });
  }
}

function createMailer(): Mailer {
  if (env.MAIL_PROVIDER === 'resend' && env.RESEND_API_KEY)
    return new ResendMailer(env.RESEND_API_KEY);
  if (env.MAIL_PROVIDER === 'smtp' && env.SMTP_HOST) return new SmtpMailer();
  return new ConsoleFileMailer(env.MAIL_DIR, isTest);
}

let mailer: Mailer = createMailer();
export const getMailer = () => mailer;
/** Tests swap in a recording mailer. */
export const setMailer = (m: Mailer) => {
  mailer = m;
};

/** Sends without failing the request: email problems are logged, never shown to the user. */
export async function sendMail(msg: MailMessage): Promise<void> {
  try {
    await mailer.send(msg);
  } catch (err) {
    console.error('Email failed:', err instanceof Error ? err.message : err);
  }
}
