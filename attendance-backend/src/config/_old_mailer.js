const nodemailer = require('nodemailer');

const SMTP_HOST = process.env.SMTP_HOST || 'smtp.gmail.com';
const SMTP_PORT = Number(process.env.SMTP_PORT || 587);
const SMTP_SECURE =
  String(process.env.SMTP_SECURE || 'false').toLowerCase() === 'true';

const SMTP_USER = process.env.SMTP_USER;
const SMTP_PASS = process.env.SMTP_PASS;

const DEFAULT_RECIPIENTS = (
  process.env.LEAVE_NOTIFICATION_EMAILS || ''
)
  .split(',')
  .map((email) => email.trim())
  .filter(Boolean);

if (!SMTP_USER || !SMTP_PASS) {
  console.warn(
    '[Mailer] SMTP_USER or SMTP_PASS is missing. Email notifications may fail.'
  );
}

const transporter = nodemailer.createTransport({
  host: SMTP_HOST,
  port: SMTP_PORT,
  secure: SMTP_SECURE,
  auth: {
    user: SMTP_USER,
    pass: SMTP_PASS,
  },
});

/* -------------------- Helpers -------------------- */

const escapeHtml = (value = '') =>
  String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const formatDate = (date) => {
  if (!date) return 'N/A';

  const parsed = new Date(date);

  if (Number.isNaN(parsed.getTime())) return 'N/A';

  return parsed.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Kolkata',
  });
};

const formatDays = (days, isHalfDay) => {
  if (isHalfDay) return '0.5 day (Half Day)';
  if (days === undefined || days === null) return 'N/A';

  return `${days} ${Number(days) === 1 ? 'day' : 'days'}`;
};

const getRequestLabel = (payload) => {
  if (payload.requestKind === 'co_earn') {
    return 'Comp-Off Earn Request';
  }

  if (payload.requestKind === 'co_avail') {
    return 'Comp-Off Day-Off Request';
  }

  const leaveLabels = {
    casual: 'Casual Leave',
    sick: 'Sick Leave',
    paid: 'Paid Leave',
  };

  return leaveLabels[payload.leaveType] || 'Leave Request';
};

const getStatusLabel = (status) => {
  const labels = {
    pending: 'Pending Approval',
    approved: 'Approved',
    rejected: 'Rejected',
    cancelled: 'Cancelled',
  };

  return labels[status] || status || 'N/A';
};

/* -------------------- Email Content -------------------- */

const getEmailDetails = (payload) => {
  const employeeName = payload.employeeName || 'Employee';
  const requestLabel = getRequestLabel(payload);

  const fromDate = formatDate(payload.fromDate);
  const toDate = formatDate(payload.toDate);
  const days = formatDays(payload.days, payload.isHalfDay);
  const status = getStatusLabel(payload.status);

  const eventDetails = {
    leave_applied: {
      subject: `New ${requestLabel} - ${employeeName}`,
      heading: 'New Leave Request',
      message: `${employeeName} has submitted a new leave request. Please review it.`,
    },

    comp_off_earned_requested: {
      subject: `New Comp-Off Earn Request - ${employeeName}`,
      heading: 'New Comp-Off Earn Request',
      message: `${employeeName} has requested Comp-Off credit for work performed on a weekly off or holiday.`,
    },

    comp_off_day_off_requested: {
      subject: `New Comp-Off Day-Off Request - ${employeeName}`,
      heading: 'New Comp-Off Day-Off Request',
      message: `${employeeName} has requested to use a Comp-Off day.`,
    },

    request_cancelled: {
      subject: `Request Cancelled - ${employeeName}`,
      heading: 'Leave / Comp-Off Request Cancelled',
      message: `${employeeName} has cancelled a leave or Comp-Off request.`,
    },

    request_reviewed: {
      subject: `Request ${status} - ${employeeName}`,
      heading: `Request ${status}`,
      message: `Your ${requestLabel.toLowerCase()} has been ${String(
        payload.status || 'updated'
      ).toLowerCase()}.`,
    },
  };

  const details = eventDetails[payload.eventType];

  if (!details) {
    throw new Error(
      `Unsupported leave email eventType: ${payload.eventType}`
    );
  }

  const rows = [
    ['Employee', employeeName],
    ['Employee ID', payload.employeeId || 'N/A'],
    ['Request Type', requestLabel],
    ['From Date', fromDate],
    ['To Date', toDate],
    ['Duration', days],
    ['Reason', payload.reason || 'N/A'],
    ['Status', status],
  ];

  if (payload.reviewNote) {
    rows.push(['Review Note', payload.reviewNote]);
  }

  const tableRows = rows
    .map(
      ([label, value]) => `
        <tr>
          <td style="
            padding: 10px;
            border: 1px solid #e5e7eb;
            background: #f9fafb;
            font-weight: 600;
            width: 150px;
          ">
            ${escapeHtml(label)}
          </td>
          <td style="
            padding: 10px;
            border: 1px solid #e5e7eb;
          ">
            ${escapeHtml(value)}
          </td>
        </tr>
      `
    )
    .join('');

  const html = `
    <!DOCTYPE html>
    <html lang="en">
      <head>
        <meta charset="UTF-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <title>${escapeHtml(details.heading)}</title>
      </head>

      <body style="
        margin: 0;
        padding-top: 20px;
        padding-bottom: 20px;
        background: #f3f4f6;
        font-family: Arial, Helvetica, sans-serif;
        color: #111827;
      ">
        <div style="
          max-width: 650px;
          margin: auto;
          background: #ffffff;
          border: 1px solid #e5e7eb;
          border-radius: 8px;
          overflow: hidden;
        ">
          <div style="
            padding: 22px;
            background: #1f2937;
            color: #ffffff;
          ">
            <h2 style="margin: 0;">
              ${escapeHtml(details.heading)}
            </h2>
          </div>

          <div style="padding: 24px;">
            <p style="font-size: 15px; line-height: 1.6;">
              ${escapeHtml(details.message)}
            </p>

            <table style="
              width: 100%;
              border-collapse: collapse;
              margin-top: 20px;
              font-size: 14px;
            ">
              <tbody>
                ${tableRows}
              </tbody>
            </table>

            <p style="
              margin-top: 24px;
              color: #6b7280;
              font-size: 12px;
              line-height: 1.5;
            ">
              This is an automated notification from the Attendance Management
              System. Please do not reply directly to this email.
            </p>
          </div>
        </div>
      </body>
    </html>
  `;

  const text = [
    details.heading,
    '',
    details.message,
    '',
    ...rows.map(([label, value]) => `${label}: ${value}`),
  ].join('\n');

  return {
    subject: details.subject,
    html,
    text,
  };
};

/* -------------------- Main Email Function -------------------- */

const sendLeaveNotification = async (payload = {}) => {
  if (!SMTP_USER || !SMTP_PASS) {
    throw new Error(
      'SMTP_USER and SMTP_PASS must be configured in the environment.'
    );
  }

  if (!payload.eventType) {
    throw new Error('Email payload eventType is required.');
  }

  const details = getEmailDetails(payload);

  // Use explicit recipients when provided, otherwise use the configured list.
  const recipients = Array.isArray(payload.recipients)
    ? payload.recipients
    : DEFAULT_RECIPIENTS;

  const validRecipients = [
    ...new Set(
      recipients
        .filter((email) => typeof email === 'string')
        .map((email) => email.trim())
        .filter((email) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
    ),
  ];

  if (validRecipients.length === 0) {
    throw new Error(
      'No valid email recipients configured. Check LEAVE_NOTIFICATION_EMAILS or payload.recipients.'
    );
  }

  const mailOptions = {
    from: {
      name: 'Attendance Management',
      address: SMTP_USER,
    },
    to: validRecipients,
    subject: details.subject,
    text: details.text,
    html: details.html,
  };

  const result = await transporter.sendMail(mailOptions);

  console.log('[Mailer] Email sent:', {
    eventType: payload.eventType,
    messageId: result.messageId,
    recipients: validRecipients,
  });

  return result;
};

/* -------------------- SMTP Verification -------------------- */

const verifyMailer = async () => {
  try {
    await transporter.verify();
    console.log('[Mailer] SMTP connection verified successfully.');
    return true;
  } catch (error) {
    console.error('[Mailer] SMTP verification failed:', error.message);
    return false;
  }
};

module.exports = {
  sendLeaveNotification,
  verifyMailer,
};