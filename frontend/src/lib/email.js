import nodemailer from 'nodemailer';

export function getAppUrl() {
  return (process.env.APP_URL || 'http://localhost:3000').replace(/\/+$/, '');
}

export async function sendEmail({ to, subject, html, text }) {
  const host = process.env.SMTP_HOST;
  const port = Number(process.env.SMTP_PORT || 587);
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  const from = process.env.EMAIL_FROM || 'AURELMONT HOUSE PMS <no-reply@grandhorizon.local>';

  if (!host || !user || !pass) {
    console.warn(
      `[EMAIL DEV FALLBACK] SMTP env vars (SMTP_HOST/SMTP_USER/SMTP_PASS) are not configured. Logging email instead:\n` +
        `  To: ${to}\n` +
        `  Subject: ${subject}\n` +
        `  Body:\n${text || html}`
    );
    return { sent: false, fallbackLogged: true };
  }

  const transporter = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user, pass },
  });

  await transporter.sendMail({
    from,
    to,
    subject,
    text,
    html,
  });

  return { sent: true, fallbackLogged: false };
}
