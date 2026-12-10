import nodemailer from 'nodemailer';

let cachedTransporter = null;

const getMailTransporter = () => {
  if (cachedTransporter) return cachedTransporter;
  if (process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS) {
    cachedTransporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT || 587),
      secure: process.env.SMTP_SECURE === 'true',
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    });
    return cachedTransporter;
  }
  return null;
};

/**
 * Sends an email notification via SMTP (Nodemailer) or logs a structured hook in dev/test mode.
 */
export const sendEmailNotification = async ({ to, subject, text, html }) => {
  if (!to) {
    return { channel: 'email', sent: false, reason: 'No recipient email' };
  }

  const transporter = getMailTransporter();
  if (transporter) {
    const info = await transporter.sendMail({
      from: process.env.SMTP_FROM || process.env.SMTP_USER,
      to,
      subject,
      text,
      html,
    });
    return { channel: 'email', mode: 'smtp', sent: true, messageId: info.messageId, to, subject };
  }

  if (process.env.NODE_ENV !== 'test') {
    console.log(`[EMAIL HOOK] To: ${to} | Subject: ${subject} | Body: ${text}`);
  }
  return { channel: 'email', mode: 'simulated', sent: true, to, subject };
};

/**
 * Sends an SMS notification via Twilio REST API or logs a structured hook in dev/test mode.
 */
export const sendSmsNotification = async ({ to, message }) => {
  if (!to) {
    return { channel: 'sms', sent: false, reason: 'No recipient phone' };
  }

  if (
    process.env.TWILIO_ACCOUNT_SID &&
    process.env.TWILIO_AUTH_TOKEN &&
    process.env.TWILIO_FROM_PHONE
  ) {
    const sid = process.env.TWILIO_ACCOUNT_SID;
    const auth = Buffer.from(`${sid}:${process.env.TWILIO_AUTH_TOKEN}`).toString('base64');
    const body = new URLSearchParams({
      To: to,
      From: process.env.TWILIO_FROM_PHONE,
      Body: message,
    });

    const response = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${auth}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body,
    });
    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.message || 'Twilio SMS failed');
    }
    return { channel: 'sms', mode: 'twilio', sent: true, sid: data.sid, to };
  }

  if (process.env.NODE_ENV !== 'test') {
    console.log(`[SMS HOOK] To: ${to} | Message: ${message}`);
  }
  return { channel: 'sms', mode: 'simulated', sent: true, to, message };
};

const buildNotificationCopy = (eventType, booking) => {
  const name = booking.customerName || 'Customer';
  const service = booking.serviceName || 'your service';
  const dateTime = `${booking.bookingDate || ''} ${booking.bookingTime || ''}`.trim();

  if (eventType === 'approved') {
    return {
      subject: `Booking Approved: ${service}`,
      text: `Hi ${name}, your booking for ${service} on ${dateTime} has been APPROVED.`,
      sms: `SmartBooking: Hi ${name}, your ${service} booking (${dateTime}) is APPROVED.`,
    };
  }

  if (eventType === 'rejected') {
    return {
      subject: `Booking Update: ${service}`,
      text: `Hi ${name}, unfortunately your booking for ${service} on ${dateTime} was REJECTED/CANCELLED.`,
      sms: `SmartBooking: Hi ${name}, your ${service} booking (${dateTime}) was REJECTED/CANCELLED.`,
    };
  }

  return {
    subject: `Booking Received: ${service}`,
    text: `Hi ${name}, we received your booking for ${service} on ${dateTime}. Payment status: ${booking.paymentStatus || 'Pending'}.`,
    sms: `SmartBooking: Hi ${name}, booking for ${service} on ${dateTime} received (${booking.paymentStatus || 'Pending'}).`,
  };
};

/**
 * Triggers non-blocking email and SMS hooks on booking create, approve, or reject transitions.
 */
export const notifyBookingEvent = async (eventType, booking) => {
  const copy = buildNotificationCopy(eventType, booking);

  const [emailResult, smsResult] = await Promise.allSettled([
    sendEmailNotification({
      to: booking.customerEmail,
      subject: copy.subject,
      text: copy.text,
      html: `<p>${copy.text}</p>`,
    }),
    sendSmsNotification({
      to: booking.customerPhone,
      message: copy.sms,
    }),
  ]);

  return {
    event: eventType,
    email:
      emailResult.status === 'fulfilled'
        ? emailResult.value
        : { channel: 'email', sent: false, error: emailResult.reason?.message },
    sms:
      smsResult.status === 'fulfilled'
        ? smsResult.value
        : { channel: 'sms', sent: false, error: smsResult.reason?.message },
  };
};

