/** Delivery channels. Each one is off until its settings are present in the environment. */
import nodemailer from 'nodemailer';

let transport;

export async function sendEmail({ to, subject, text }) {
  const { SMTP_HOST, SMTP_PORT = '465', SMTP_USER, SMTP_PASS, SMTP_FROM, NOTIFY_OVERRIDE_EMAIL } = process.env;
  if (!SMTP_HOST) return false;
  const recipient = NOTIFY_OVERRIDE_EMAIL || to;
  if (recipient.endsWith('.test')) return false; // demo addresses do not exist
  transport ??= nodemailer.createTransport({
    host: SMTP_HOST, port: Number(SMTP_PORT), secure: Number(SMTP_PORT) === 465,
    auth: SMTP_USER ? { user: SMTP_USER, pass: SMTP_PASS } : undefined,
    connectionTimeout: 10_000,
  });
  await transport.sendMail({ from: SMTP_FROM || SMTP_USER, to: recipient, subject: `FoodBridge: ${subject}`, text });
  return true;
}

/** 10-digit numbers are treated as Indian (+91). */
export function toE164(phone) {
  const digits = String(phone).replace(/[^\d+]/g, '');
  if (digits.startsWith('+')) return digits;
  return digits.length === 10 ? `+91${digits}` : `+${digits}`;
}

export async function sendWhatsApp({ to, subject, text }) {
  const { TWILIO_ACCOUNT_SID: sid, TWILIO_AUTH_TOKEN: token, NOTIFY_OVERRIDE_PHONE } = process.env;
  if (!sid || !token) return false;
  if (!NOTIFY_OVERRIDE_PHONE && /^\+91\s?00000/.test(to)) return false; // demo numbers
  const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
    method: 'POST',
    headers: { Authorization: `Basic ${Buffer.from(`${sid}:${token}`).toString('base64')}` },
    body: new URLSearchParams({
      From: process.env.TWILIO_WHATSAPP_FROM || 'whatsapp:+14155238886',
      To: `whatsapp:${toE164(NOTIFY_OVERRIDE_PHONE || to)}`,
      Body: `*${subject}*\n${text}`,
    }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`Twilio ${res.status}: ${(await res.json().catch(() => ({}))).message ?? ''}`);
  return true;
}
