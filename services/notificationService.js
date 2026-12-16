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

  const phoneDigits = String(to).replace(/\D/g, '');
  const smsTo = String(to).trim().startsWith('+')
    ? `+${phoneDigits}`
    : phoneDigits.startsWith('880')
      ? `+${phoneDigits}`
      : phoneDigits.startsWith('01') && phoneDigits.length === 11
        ? `+880${phoneDigits.slice(1)}`
        : to;

  if (
    process.env.TWILIO_ACCOUNT_SID &&
    process.env.TWILIO_AUTH_TOKEN &&
    process.env.TWILIO_FROM_PHONE
  ) {
    const sid = process.env.TWILIO_ACCOUNT_SID;
    const auth = Buffer.from(`${sid}:${process.env.TWILIO_AUTH_TOKEN}`).toString('base64');
    const body = new URLSearchParams({
      To: smsTo,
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
    return { channel: 'sms', mode: 'twilio', sent: true, sid: data.sid, to: smsTo };
  }

  if (process.env.NODE_ENV !== 'test') {
    console.info(`\n[SMS HOOK]\nTo: ${to}\nMessage: ${message}\n`);
  }
  return { channel: 'sms', mode: 'simulated', sent: true, to, message };
};

const buildNotificationCopy = (eventType, booking) => {
  const name = booking.customerName || 'Customer';
  const service = booking.serviceName || 'your service';
  const dateTime = `${booking.bookingDate || ''} ${booking.bookingTime || ''}`.trim();
  const amount = Number(booking.totalPrice || 0).toLocaleString('en-BD');
  const bookingRef = String(booking._id || booking.id || '').slice(-8).toUpperCase();

  if (eventType === 'created') {
    return {
      subject: `Booking received: ${service} (SB-${bookingRef})`,
      text: [
        `Hello ${name},`,
        '',
        `We received your booking request for ${service}.`,
        `Date and time: ${dateTime}`,
        `Guests / seats: ${booking.seats || 1}`,
        `Total: BDT ${amount}`,
        `Booking reference: SB-${bookingRef}`,
        'Booking status: Pending payment and admin review.',
        '',
        'We will send another update when your payment or booking status changes.',
      ].join('\\n'),
      sms: `SmartBooking: Booking received for ${service}, ${dateTime}, ${booking.seats || 1} seat(s), BDT ${amount}. Ref SB-${bookingRef}. Status: Pending.`,
    };
  }

  if (eventType === 'paid') {
    const closed = ['Cancelled', 'Rejected'].includes(booking.bookingStatus);
    return {
      subject: `Payment received: ${service}`,
      text: [
        `Hello ${name},`,
        '',
        `Your payment of BDT ${amount} for ${service} was successful.`,
        `Date and time: ${dateTime}`,
        `Guests / seats: ${booking.seats || 1}`,
        `Payment method: ${booking.paymentMethod || 'Online payment'}`,
        `Booking reference: SB-${bookingRef}`,
        closed ? `Booking status: ${booking.bookingStatus}. Payment arrived after the booking was closed; contact support to review the refund.` : 'Booking status: Waiting for admin approval.',
        '',
        'We will notify you when the admin reviews your reservation.',
        'Thank you for choosing SmartBooking.',
      ].join('\n'),
      sms: closed
        ? `SmartBooking: BDT ${amount} payment received for closed booking ${service} (Ref SB-${bookingRef}). Refund status: ${booking.refundStatus || 'Not refunded'}. Contact support.`
        : `SmartBooking: Payment successful. ${service}, ${dateTime}, ${booking.seats || 1} seat(s), BDT ${amount}. Ref SB-${bookingRef}. Waiting for admin approval; we will notify you after review.`,
    };
  }

  if (eventType === 'approved') {
    const paymentMethod = booking.paymentMethod === 'Sandbox' ? 'Online payment' : booking.paymentMethod || 'Online payment';
    return {
      subject: `Reservation approved: ${service} (SB-${bookingRef})`,
      text: [
        `Hello ${name},`,
        '',
        'Your reservation has been approved by the SmartBooking admin team.',
        '',
        'BOOKING DETAILS',
        `Reference: SB-${bookingRef}`,
        `Service: ${service}`,
        `Date and time: ${dateTime}`,
        `Guests / seats: ${booking.seats || 1}`,
        `Total paid: BDT ${amount}`,
        `Payment method: ${paymentMethod}`,
        `Payment status: ${booking.paymentStatus || 'Paid'}`,
        'Booking status: APPROVED',
        '',
        'Please keep this reference for your records. We look forward to serving you.',
        'Thank you for choosing SmartBooking.',
      ].join('\n'),
      sms: `SmartBooking: Reservation APPROVED. ${service}, ${dateTime}, ${booking.seats || 1} seat(s), BDT ${amount}. Payment ${booking.paymentStatus || 'Paid'} via ${paymentMethod}. Ref SB-${bookingRef}.`,
    };
  }

  if (eventType === 'rejected') {
    return {
      subject: `Reservation update: ${service} (SB-${bookingRef})`,
      text: `Hello ${name}, your reservation for ${service} on ${dateTime} (reference SB-${bookingRef}) was ${String(booking.bookingStatus || 'REJECTED').toUpperCase()}. Please contact support if you need help.`,
      sms: `SmartBooking: ${service} on ${dateTime} (ref SB-${bookingRef}) was ${String(booking.bookingStatus || 'REJECTED').toUpperCase()}. Contact support for help.`,
    };
  }

  if (eventType === 'cancelled') {
    const paid = booking.paymentStatus === 'Paid';
    const refundLine = paid
      ? `Payment status: Paid. Refund status: ${booking.refundStatus === 'Refunded' ? 'Refunded' : 'Not refunded'}.`
      : 'No payment was collected for this booking.';
    const cancelledBy = booking.cancelledBy === 'Customer' ? 'you' : booking.cancelledBy === 'System' ? 'the payment system' : 'our admin team';
    return {
      subject: `Reservation cancelled: ${service} (SB-${bookingRef})`,
      text: [
        `Hello ${name},`,
        '',
        `Your reservation for ${service} has been cancelled by ${cancelledBy}.`,
        `Date and time: ${dateTime}`,
        `Guests / seats: ${booking.seats || 1}`,
        `Booking reference: SB-${bookingRef}`,
        refundLine,
        paid && booking.refundStatus !== 'Refunded' ? 'No refund is issued when a booking is cancelled.' : '',
        '',
        'Contact support if you need help with this reservation.',
      ].filter(Boolean).join('\n'),
      sms: `SmartBooking: ${service} booking (${dateTime}, ${booking.seats || 1} seat(s), ref SB-${bookingRef}) cancelled by ${cancelledBy}. ${refundLine}${paid && booking.refundStatus !== 'Refunded' ? ' No refund is issued.' : ''}`,
    };
  }

  return {
    subject: `Booking update: ${service}`,
    text: `Hello ${name}, we received your booking for ${service} on ${dateTime}.`,
    sms: `SmartBooking: Booking received for ${service} on ${dateTime}.`,
  };
};
const escapeHtml = (value) => String(value)
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;')
  .replace(/'/g, '&#39;');

/**
 * Sends email and SMS after payment success and admin approval/rejection transitions.
 */
export const notifyBookingEvent = async (eventType, booking) => {
  const copy = buildNotificationCopy(eventType, booking);

  const [emailResult, smsResult] = await Promise.allSettled([
    sendEmailNotification({
      to: booking.customerEmail,
      subject: copy.subject,
      text: copy.text,
      html: `<div style="font-family:Arial,sans-serif;line-height:1.65;color:#1f2937">${copy.text.split('\n').map(escapeHtml).join('<br>')}</div>`,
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

