import nodemailer from 'nodemailer';
import { ServerConfigError } from './auth';

declare global {
  var __bitabyteLastDevOtp: Map<string, string> | undefined;
}

function getSmtpConfig() {
  const host = process.env.SMTP_HOST?.trim();
  const port = Number(process.env.SMTP_PORT?.trim() || '587');
  const user = process.env.SMTP_USER?.trim();
  const pass = process.env.SMTP_PASS?.trim();
  const from = process.env.SMTP_FROM?.trim() || (user ? `BitaByte Studio <${user}>` : '');

  if (!host || !user || !pass) {
    return null;
  }

  return { host, port, user, pass, from };
}

export function isEmailConfigured(): boolean {
  return Boolean(getSmtpConfig());
}

export function getLastDevOtp(email: string): string | undefined {
  return globalThis.__bitabyteLastDevOtp?.get(email.trim().toLowerCase());
}

export async function sendVerificationEmail(params: {
  to: string;
  name: string;
  code: string;
}): Promise<void> {
  const normalizedTo = params.to.trim().toLowerCase();
  const smtp = getSmtpConfig();

  if (!smtp) {
    if (process.env.NODE_ENV === 'production') {
      throw new ServerConfigError(
        'Email verification is not configured: SMTP_HOST, SMTP_USER, and SMTP_PASS environment variables are missing.'
      );
    }
    const store = (globalThis.__bitabyteLastDevOtp ??= new Map<string, string>());
    store.set(normalizedTo, params.code);
    if (process.env.NODE_ENV !== 'test') {
      console.info(`[email] Dev verification code for ${normalizedTo}: ${params.code}`);
    }
    return;
  }

  const transporter = nodemailer.createTransport({
    host: smtp.host,
    port: smtp.port,
    secure: smtp.port === 465,
    auth: {
      user: smtp.user,
      pass: smtp.pass,
    },
  });

  const safeName = params.name.replace(/[<>&"']/g, '');

  const html = `
    <div style="background:#f4f6fa;padding:32px 16px;font-family:Inter,Segoe UI,Arial,sans-serif;">
      <div style="max-width:480px;margin:0 auto;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #e2e8f0;">
        <div style="background:#002050;padding:24px 28px;border-bottom:4px solid #F07000;">
          <div style="font-size:20px;font-weight:800;letter-spacing:-0.02em;color:#ffffff;">
            <span style="color:#ffffff;">Bita</span><span style="color:#F07000;">Byte</span>
            <span style="font-weight:600;font-size:14px;color:#00A0F0;margin-left:6px;">Studio</span>
          </div>
          <div style="font-size:11px;letter-spacing:0.18em;color:#cbd5e1;margin-top:4px;">
            BITABYTE TECHNOLOGIES
          </div>
        </div>
        <div style="padding:28px;color:#0f172a;">
          <h1 style="margin:0 0 8px;font-size:20px;color:#002050;">Verify your email address</h1>
          <p style="margin:0 0 20px;font-size:14px;line-height:1.6;color:#475569;">
            Hi ${safeName || 'Creator'}, enter this 6-digit verification code in BitaByte Studio to verify your email and unlock MP4/WebM exports:
          </p>
          <div style="background:#f8fafc;border:2px solid #00A0F0;border-radius:12px;padding:18px;text-align:center;margin-bottom:20px;">
            <span style="font-family:Consolas,Monaco,monospace;font-size:32px;font-weight:800;letter-spacing:0.28em;color:#002050;">
              ${params.code}
            </span>
          </div>
          <p style="margin:0;font-size:12px;line-height:1.5;color:#666666;">
            This code expires in <strong>15 minutes</strong>. Your video files never leave your browser—your account is used strictly for login verification.
          </p>
        </div>
        <div style="background:#f8fafc;padding:14px 28px;border-top:1px solid #e2e8f0;font-size:11px;color:#666666;">
          BitaByte Technologies • bitabyte.in
        </div>
      </div>
    </div>
  `;

  await transporter.sendMail({
    from: smtp.from,
    to: normalizedTo,
    subject: `${params.code} is your BitaByte Studio verification code`,
    text: `Hi ${params.name},\n\nYour BitaByte Studio verification code is: ${params.code}\n\nThis code expires in 15 minutes.\n\nBitaByte Technologies (bitabyte.in)`,
    html,
  });
}
