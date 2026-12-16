import nodemailer from 'nodemailer';

export function getAppUrl() {
  return (process.env.APP_URL || process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000').replace(/\/+$/, '');
}

export function getGuestStatusUrl(publicCode) {
  const guestPortalUrl = (process.env.GUEST_PORTAL_URL || '').trim().replace(/\/+$/, '');
  if (guestPortalUrl) {
    return `${guestPortalUrl}/lookup?ref=${encodeURIComponent(publicCode)}`;
  }
  return `${getAppUrl()}/booking-status?code=${encodeURIComponent(publicCode)}`;
}

function isPlaceholderCredential(val) {
  const s = String(val || '').trim().toLowerCase();
  if (!s) return true;
  return (
    s === 'your-email@gmail.com' ||
    s === 'your-16-char-app-password' ||
    s.startsWith('your-') ||
    s.includes('example.com') ||
    s === 'changeme'
  );
}

export async function sendEmail({ to, subject, html, text }) {
  const host = process.env.SMTP_HOST;
  const port = Number(process.env.SMTP_PORT || 587);
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  const from = process.env.EMAIL_FROM || 'AURELMONT HOUSE PMS <no-reply@aurelmonthouse.local>';

  if (!host || isPlaceholderCredential(user) || isPlaceholderCredential(pass)) {
    console.warn(
      `[EMAIL DEV FALLBACK] SMTP env vars are not configured. Logging email instead:\n` +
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
    connectionTimeout: 4000,
    greetingTimeout: 4000,
    socketTimeout: 6000,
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

export async function sendReservationConfirmationEmail({
  to,
  guestName,
  publicCode,
  checkInDate,
  checkOutDate,
  roomTypes,
  totalAmount,
}) {
  const statusUrl = getGuestStatusUrl(publicCode);
  const hotelPhone = process.env.HOTEL_CONTACT_PHONE || '+92 42 3576 1900';
  const hotelEmail = process.env.HOTEL_CONTACT_EMAIL || 'concierge@aurelmonthouse.com';
  const hotelAddress = process.env.HOTEL_ADDRESS || "Domaine d'Aurelmont";
  const cancellationTerms =
    'Free cancellation up to 24 hours before check-in (14:00 local time). Late cancellations or no-shows may incur a 1-night charge.';

  const subject = `AURELMONT HOUSE — Booking Confirmation (${publicCode})`;
  const text =
    `Dear ${guestName},\n\n` +
    `Thank you for booking with AURELMONT HOUSE.\n\n` +
    `Reservation ID: ${publicCode}\n` +
    `Check-In Date: ${checkInDate}\n` +
    `Check-Out Date: ${checkOutDate}\n` +
    `Room Type(s): ${roomTypes}\n` +
    `Estimated Total: PKR ${Number(totalAmount || 0).toLocaleString()}\n\n` +
    `Check your booking status anytime here (you will be asked for your email, phone, or last name to verify):\n` +
    `${statusUrl}\n\n` +
    `Hotel Contact:\n` +
    `AURELMONT HOUSE • ${hotelAddress}\n` +
    `Phone: ${hotelPhone} • Email: ${hotelEmail}\n\n` +
    `Cancellation Terms:\n${cancellationTerms}\n`;

  const html = `
    <div style="font-family:Arial,sans-serif;max-width:580px;margin:0 auto;color:#202322;">
      <h2 style="color:#14213D;">AURELMONT HOUSE — Booking Confirmation</h2>
      <p>Dear ${guestName},</p>
      <p>Thank you for choosing AURELMONT HOUSE. Your reservation details are below:</p>
      <table style="width:100%;border-collapse:collapse;background:#EEECE6;border-radius:4px;margin:16px 0;">
        <tr><td style="padding:8px 14px;color:#5C574F;">Reservation ID</td><td style="padding:8px 14px;font-weight:bold;font-family:monospace;color:#14213D;">${publicCode}</td></tr>
        <tr><td style="padding:8px 14px;color:#5C574F;">Check-In</td><td style="padding:8px 14px;font-weight:bold;">${checkInDate}</td></tr>
        <tr><td style="padding:8px 14px;color:#5C574F;">Check-Out</td><td style="padding:8px 14px;font-weight:bold;">${checkOutDate}</td></tr>
        <tr><td style="padding:8px 14px;color:#5C574F;">Room Type(s)</td><td style="padding:8px 14px;">${roomTypes}</td></tr>
        <tr><td style="padding:8px 14px;color:#5C574F;">Total Amount</td><td style="padding:8px 14px;font-weight:bold;color:#14213D;">PKR ${Number(totalAmount || 0).toLocaleString()}</td></tr>
      </table>
      <p style="margin:20px 0;">
        <a href="${statusUrl}" style="background:#14213D;color:#F7F4EE;padding:12px 20px;border-radius:4px;text-decoration:none;font-weight:bold;">
          View Booking Status
        </a>
      </p>
      <p style="font-size:12px;color:#5C574F;">For your privacy, the status page will ask you to confirm your email, phone number, or last name.</p>
      <hr style="border:none;border-top:1px solid #D6CEC0;margin:20px 0;" />
      <p style="font-size:12px;color:#5C574F;">
        <strong>AURELMONT HOUSE</strong> &bull; ${hotelAddress}<br />
        Phone: ${hotelPhone} &bull; Email: ${hotelEmail}
      </p>
      <p style="font-size:11px;color:#5C574F;"><strong>Cancellation Terms:</strong> ${cancellationTerms}</p>
    </div>
  `;

  return sendEmail({ to, subject, text, html });
}
