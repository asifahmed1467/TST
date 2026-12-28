// SMTP sender (nodemailer). Works with Brevo (default), or any SMTP service, or Gmail.
//   Brevo / generic:  SMTP_USER, SMTP_PASS, MAIL_FROM (a sender address verified in the provider)  [SMTP_HOST defaults to smtp-relay.brevo.com, SMTP_PORT to 587]
//   Gmail fallback:   GMAIL_USER, GMAIL_APP_PASSWORD (a Google "App password", not the login password)
import nodemailer, { type Transporter } from 'nodemailer';

interface Cfg { host: string; port: number; user: string; pass: string; from: string }
function config(): Cfg | null {
  const e = process.env;
  if (e.SMTP_USER && e.SMTP_PASS && e.MAIL_FROM) {
    const port = Number(e.SMTP_PORT ?? 587);
    return { host: e.SMTP_HOST ?? 'smtp-relay.brevo.com', port, user: e.SMTP_USER, pass: e.SMTP_PASS, from: e.MAIL_FROM };
  }
  if (e.GMAIL_USER && e.GMAIL_APP_PASSWORD) return { host: 'smtp.gmail.com', port: 465, user: e.GMAIL_USER, pass: e.GMAIL_APP_PASSWORD.replace(/\s+/g, ''), from: e.GMAIL_USER };
  return null;
}

export const mailEnabled = () => config() !== null;
export const siteUrl = () => (process.env.SITE_URL ?? 'https://the-scout-of-titans.vercel.app').replace(/\/$/, '');

let transport: Transporter | undefined;
const getTransport = (c: Cfg) => (transport ??= nodemailer.createTransport({ host: c.host, port: c.port, secure: c.port === 465, auth: { user: c.user, pass: c.pass } }));

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

/** Branded, table-free HTML that renders in Gmail/Outlook, plus a plain-text twin. */
export function emailTemplate(o: { heading: string; body: string; button: string; url: string; footer: string }) {
  const html = `<!doctype html><html><body style="margin:0;background:#05070f;font-family:Segoe UI,Arial,sans-serif">
<div style="max-width:520px;margin:0 auto;padding:32px 20px">
<p style="color:#2fd8ff;font-size:12px;letter-spacing:.2em;text-transform:uppercase;margin:0 0 8px">The Scout of Titans</p>
<div style="background:#0d1322;border:1px solid #243049;border-radius:16px;padding:28px">
<h1 style="color:#fff;font-size:22px;margin:0 0 12px">${esc(o.heading)}</h1>
<p style="color:#b8c2d9;font-size:15px;line-height:1.55;margin:0 0 24px">${esc(o.body)}</p>
<a href="${esc(o.url)}" style="display:inline-block;background:#ffb703;color:#05070f;font-weight:700;text-decoration:none;padding:13px 26px;border-radius:999px">${esc(o.button)}</a>
<p style="color:#6f7b96;font-size:12px;line-height:1.5;margin:24px 0 0">If the button does not work, copy this link:<br><span style="word-break:break-all;color:#8fa0c4">${esc(o.url)}</span></p>
</div>
<p style="color:#6f7b96;font-size:12px;margin:16px 4px 0">${esc(o.footer)}</p>
</div></body></html>`;
  const text = `${o.heading}\n\n${o.body}\n\n${o.button}: ${o.url}\n\n${o.footer}`;
  return { html, text };
}

/** Test hook: with MAIL_DRY_RUN=1 mails are collected here instead of being sent. */
export const outbox: { to: string; subject: string; text: string }[] = [];

export async function sendMail(to: string, subject: string, content: { html: string; text: string }): Promise<void> {
  if (process.env.MAIL_DRY_RUN) { outbox.push({ to, subject, text: content.text }); return; }
  const c = config();
  if (!c) throw new Error('Email is not configured');
  await getTransport(c).sendMail({ from: `"The Scout of Titans" <${c.from}>`, to, subject, html: content.html, text: content.text });
}
