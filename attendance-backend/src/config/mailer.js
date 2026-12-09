// require('dotenv').config({
//   path: require('path').resolve(__dirname, '../../.env'),
// });
// const BREVO_API_URL = 'https://api.brevo.com/v3/smtp/email';

// const API_KEY = process.env.BREVO_API_KEY;
// const SENDER_EMAIL = process.env.BREVO_SENDER_EMAIL;
// const SENDER_NAME =
//   process.env.BREVO_SENDER_NAME || 'Attendance Management';

// const DEFAULT_RECIPIENTS = (
//   process.env.LEAVE_NOTIFICATION_EMAILS || ''
// )
//   .split(',')
//   .map((email) => email.trim())
//   .filter(Boolean);

// /* -------------------- Helpers -------------------- */

// const escapeHtml = (value = '') =>
//   String(value)
//     .replace(/&/g, '&amp;')
//     .replace(/</g, '&lt;')
//     .replace(/>/g, '&gt;')
//     .replace(/"/g, '&quot;')
//     .replace(/'/g, '&#39;');

// const formatDate = (date) => {
//   if (!date) return 'N/A';

//   const parsed = new Date(date);

//   if (Number.isNaN(parsed.getTime())) return 'N/A';

//   return parsed.toLocaleDateString('en-IN', {
//     day: '2-digit',
//     month: 'short',
//     year: 'numeric',
//     timeZone: 'Asia/Kolkata',
//   });
// };

// const formatDays = (days, isHalfDay) => {
//   if (isHalfDay) return '0.5 day (Half Day)';

//   if (days === undefined || days === null) {
//     return 'N/A';
//   }

//   return `${days} ${Number(days) === 1 ? 'day' : 'days'}`;
// };

// const getRequestLabel = (payload) => {
//   if (payload.requestKind === 'co_earn') {
//     return 'Comp-Off Earn Request';
//   }

//   if (payload.requestKind === 'co_avail') {
//     return 'Comp-Off Day-Off Request';
//   }

//   const labels = {
//     casual: 'Casual Leave',
//     sick: 'Sick Leave',
//     paid: 'Paid Leave',
//   };

//   return labels[payload.leaveType] || 'Leave Request';
// };

// const getStatusLabel = (status) => {
//   const labels = {
//     pending: 'Pending Approval',
//     approved: 'Approved',
//     rejected: 'Rejected',
//     cancelled: 'Cancelled',
//   };

//   return labels[status] || status || 'N/A';
// };

// /* -------------------- Email Template -------------------- */

// const getEmailDetails = (payload) => {
//   const employeeName = payload.employeeName || 'Employee';
//   const requestLabel = getRequestLabel(payload);
//   const status = getStatusLabel(payload.status);

//   const eventDetails = {
//     leave_applied: {
//       subject: `New ${requestLabel} - ${employeeName}`,
//       heading: 'New Leave Request',
//       message: `${employeeName} has submitted a new leave request. Please review it.`,
//     },

//     comp_off_earned_requested: {
//       subject: `New Comp-Off Earn Request - ${employeeName}`,
//       heading: 'New Comp-Off Earn Request',
//       message: `${employeeName} has requested Comp-Off credit for work performed on a weekly off or holiday.`,
//     },

//     comp_off_day_off_requested: {
//       subject: `New Comp-Off Day-Off Request - ${employeeName}`,
//       heading: 'New Comp-Off Day-Off Request',
//       message: `${employeeName} has requested to use a Comp-Off day.`,
//     },

//     request_cancelled: {
//       subject: `Request Cancelled - ${employeeName}`,
//       heading: 'Request Cancelled',
//       message: `${employeeName} has cancelled a leave or Comp-Off request.`,
//     },

//     request_reviewed: {
//       subject: `Request ${status} - ${employeeName}`,
//       heading: `Request ${status}`,
//       message: `Your ${requestLabel.toLowerCase()} has been ${String(
//         payload.status || 'updated'
//       ).toLowerCase()}.`,
//     },
//   };

//   const details = eventDetails[payload.eventType];

//   if (!details) {
//     throw new Error(
//       `Unsupported email event: ${payload.eventType}`
//     );
//   }

//   const rows = [
//     ['Employee', employeeName],
//     ['Employee ID', payload.employeeId || 'N/A'],
//     ['Request Type', requestLabel],
//     ['From Date', formatDate(payload.fromDate)],
//     ['To Date', formatDate(payload.toDate)],
//     ['Duration', formatDays(payload.days, payload.isHalfDay)],
//     ['Reason', payload.reason || 'N/A'],
//     ['Status', status],
//   ];

//   if (payload.reviewNote) {
//     rows.push(['Review Note', payload.reviewNote]);
//   }

//   const tableRows = rows
//     .map(
//       ([label, value]) => `
//         <tr>
//           <td style="padding:10px;border:1px solid #ddd;background:#f7f7f7;">
//             <strong>${escapeHtml(label)}</strong>
//           </td>
//           <td style="padding:10px;border:1px solid #ddd;">
//             ${escapeHtml(value)}
//           </td>
//         </tr>
//       `
//     )
//     .join('');

//   const htmlContent = `
//     <!DOCTYPE html>
//     <html>
//       <head>
//         <meta charset="UTF-8">
//         <meta name="viewport" content="width=device-width, initial-scale=1">
//       </head>
//       <body style="font-family:Arial,sans-serif;background:#f4f4f4;padding:20px;">
//         <div style="max-width:650px;margin:auto;background:#fff;border:1px solid #ddd;">
//           <div style="background:#1f2937;color:#fff;padding:20px;">
//             <h2 style="margin:0;">${escapeHtml(details.heading)}</h2>
//           </div>

//           <div style="padding:20px;">
//             <p>${escapeHtml(details.message)}</p>

//             <table style="width:100%;border-collapse:collapse;font-size:14px;">
//               <tbody>${tableRows}</tbody>
//             </table>

//             <p style="margin-top:24px;font-size:12px;color:#666;">
//               This is an automated notification from Attendance Management.
//             </p>
//           </div>
//         </div>
//       </body>
//     </html>
//   `;

//   const textContent = [
//     details.heading,
//     '',
//     details.message,
//     '',
//     ...rows.map(([label, value]) => `${label}: ${value}`),
//   ].join('\n');

//   return {
//     subject: details.subject,
//     htmlContent,
//     textContent,
//   };
// };

// /* -------------------- Brevo API -------------------- */

// const sendLeaveNotification = async (payload = {}) => {
//   if (!API_KEY) {
//     throw new Error('BREVO_API_KEY is missing from .env');
//   }

//   if (!SENDER_EMAIL) {
//     throw new Error('BREVO_SENDER_EMAIL is missing from .env');
//   }

//   if (!payload.eventType) {
//     throw new Error('Email eventType is required');
//   }

//   const details = getEmailDetails(payload);

//   // Approval/rejection emails can be sent directly to the employee.
//   // Other events go to the configured notification group.
//   const recipients = Array.isArray(payload.recipients)
//     ? payload.recipients
//     : DEFAULT_RECIPIENTS;

//   const validRecipients = [
//     ...new Set(
//       recipients
//         .filter((email) => typeof email === 'string')
//         .map((email) => email.trim())
//         .filter((email) =>
//           /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
//         )
//     ),
//   ];

//   if (validRecipients.length === 0) {
//     throw new Error(
//       'No valid recipients. Check LEAVE_NOTIFICATION_EMAILS or payload.recipients.'
//     );
//   }

//   const requestBody = {
//     sender: {
//       name: SENDER_NAME,
//       email: SENDER_EMAIL,
//     },

//     to: validRecipients.map((email) => ({ email })),

//     subject: details.subject,
//     htmlContent: details.htmlContent,
//     textContent: details.textContent,
//   };

//   let response;

//   try {
//     response = await fetch(BREVO_API_URL, {
//       method: 'POST',
//       headers: {
//         accept: 'application/json',
//         'api-key': API_KEY,
//         'content-type': 'application/json',
//       },
//       body: JSON.stringify(requestBody),
//       signal: AbortSignal.timeout(20000),
//     });
//   } catch (error) {
//     throw new Error(`Brevo API connection failed: ${error.message}`);
//   }

//   const responseText = await response.text();

//   let responseData;

//   try {
//     responseData = responseText ? JSON.parse(responseText) : {};
//   } catch {
//     responseData = { message: responseText };
//   }

//   if (!response.ok) {
//     console.error('[Brevo] API error:', {
//       status: response.status,
//       response: responseData,
//     });

//     throw new Error(
//       `Brevo API returned HTTP ${response.status}: ${
//         responseData.message || responseText || 'Unknown error'
//       }`
//     );
//   }

//   console.log('[Brevo] Email accepted:', {
//     eventType: payload.eventType,
//     messageId: responseData.messageId,
//     recipients: validRecipients,
//   });

//   return responseData;
// };

// /* -------------------- API Key Verification -------------------- */

// const verifyMailer = async () => {
//   if (!API_KEY || !SENDER_EMAIL) {
//     throw new Error(
//       'Set BREVO_API_KEY and BREVO_SENDER_EMAIL in .env'
//     );
//   }

//   const response = await fetch('https://api.brevo.com/v3/account', {
//     method: 'GET',
//     headers: {
//       accept: 'application/json',
//       'api-key': API_KEY,
//     },
//     signal: AbortSignal.timeout(15000),
//   });

//   if (!response.ok) {
//     const body = await response.text();

//     throw new Error(
//       `Brevo verification failed (HTTP ${response.status}): ${body}`
//     );
//   }

//   console.log('[Brevo] API key verified successfully.');
//   return true;
// };

// module.exports = {
//   sendLeaveNotification,
//   verifyMailer,
// };


require('dotenv').config({
  path: require('path').resolve(__dirname, '../../.env'),
});
const BREVO_API_URL = 'https://api.brevo.com/v3/smtp/email';

const API_KEY = process.env.BREVO_API_KEY;
const SENDER_EMAIL = process.env.BREVO_SENDER_EMAIL;
const SENDER_NAME =
  process.env.BREVO_SENDER_NAME || 'Attendance Management';

const DEFAULT_RECIPIENTS = (
  process.env.LEAVE_NOTIFICATION_EMAILS || ''
)
  .split(',')
  .map((email) => email.trim())
  .filter(Boolean);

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

  if (days === undefined || days === null) {
    return 'N/A';
  }

  return `${days} ${Number(days) === 1 ? 'day' : 'days'}`;
};

// Keep in sync with CONFIG.hoursPerDay in leave.controller.js
const HOURS_PER_DAY = 8;

// Comp-Off earned by hours: "2 hours (0.25 day)" or "Full day (8 hours)"
const formatDuration = (payload) => {
  if (payload.requestKind === 'co_earn' && payload.hours) {
    const hours = Number(payload.hours);

    if (hours >= HOURS_PER_DAY) {
      return `Full day (${HOURS_PER_DAY} hours)`;
    }

    const dayPart =
      payload.days !== undefined && payload.days !== null
        ? ` (${Number(payload.days)} day)`
        : '';

    return `${hours} ${hours === 1 ? 'hour' : 'hours'}${dayPart}`;
  }

  return formatDays(payload.days, payload.isHalfDay);
};

const getRequestLabel = (payload) => {
  if (payload.requestKind === 'co_earn') {
    return 'Comp-Off Earn Request';
  }

  if (payload.requestKind === 'co_avail') {
    return 'Comp-Off Day-Off Request';
  }

  const labels = {
    casual: 'Casual Leave',
    sick: 'Sick Leave',
    paid: 'Paid Leave',
  };

  return labels[payload.leaveType] || 'Leave Request';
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

/* -------------------- Email Template -------------------- */

const getEmailDetails = (payload) => {
  const employeeName = payload.employeeName || 'Employee';
  const requestLabel = getRequestLabel(payload);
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
      message: `${employeeName} has requested Comp-Off credit for extra hours worked. Please review it.`,
    },

    comp_off_day_off_requested: {
      subject: `New Comp-Off Day-Off Request - ${employeeName}`,
      heading: 'New Comp-Off Day-Off Request',
      message: `${employeeName} has requested to use a Comp-Off day.`,
    },

    request_cancelled: {
      subject: `Request Cancelled - ${employeeName}`,
      heading: 'Request Cancelled',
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
      `Unsupported email event: ${payload.eventType}`
    );
  }

  // Comp-Off requests are for a single date; leave can span several days.
  const dateRows =
    payload.requestKind === 'co_earn'
      ? [['Date Worked', formatDate(payload.fromDate)]]
      : payload.requestKind === 'co_avail'
      ? [['Day Off Date', formatDate(payload.fromDate)]]
      : [
          ['From Date', formatDate(payload.fromDate)],
          ['To Date', formatDate(payload.toDate)],
        ];

  const rows = [
    ['Employee', employeeName],
    ['Employee ID', payload.employeeId || 'N/A'],
    ['Request Type', requestLabel],
    ...dateRows,
    [
      payload.requestKind === 'co_earn' ? 'Hours Worked' : 'Duration',
      formatDuration(payload),
    ],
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
          <td style="padding:10px;border:1px solid #ddd;background:#f7f7f7;">
            <strong>${escapeHtml(label)}</strong>
          </td>
          <td style="padding:10px;border:1px solid #ddd;">
            ${escapeHtml(value)}
          </td>
        </tr>
      `
    )
    .join('');

  const htmlContent = `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1">
      </head>
      <body style="font-family:Arial,sans-serif;background:#f4f4f4;padding:20px;">
        <div style="max-width:650px;margin:auto;background:#fff;border:1px solid #ddd;">
          <div style="background:#1f2937;color:#fff;padding:20px;">
            <h2 style="margin:0;">${escapeHtml(details.heading)}</h2>
          </div>

          <div style="padding:20px;">
            <p>${escapeHtml(details.message)}</p>

            <table style="width:100%;border-collapse:collapse;font-size:14px;">
              <tbody>${tableRows}</tbody>
            </table>

            <p style="margin-top:24px;font-size:12px;color:#666;">
              This is an automated notification from Attendance Management.
            </p>
          </div>
        </div>
      </body>
    </html>
  `;

  const textContent = [
    details.heading,
    '',
    details.message,
    '',
    ...rows.map(([label, value]) => `${label}: ${value}`),
  ].join('\n');

  return {
    subject: details.subject,
    htmlContent,
    textContent,
  };
};

/* -------------------- Brevo API -------------------- */

const sendLeaveNotification = async (payload = {}) => {
  if (!API_KEY) {
    throw new Error('BREVO_API_KEY is missing from .env');
  }

  if (!SENDER_EMAIL) {
    throw new Error('BREVO_SENDER_EMAIL is missing from .env');
  }

  if (!payload.eventType) {
    throw new Error('Email eventType is required');
  }

  const details = getEmailDetails(payload);

  // Approval/rejection emails can be sent directly to the employee.
  // Other events go to the configured notification group.
  const recipients = Array.isArray(payload.recipients)
    ? payload.recipients
    : DEFAULT_RECIPIENTS;

  const validRecipients = [
    ...new Set(
      recipients
        .filter((email) => typeof email === 'string')
        .map((email) => email.trim())
        .filter((email) =>
          /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
        )
    ),
  ];

  if (validRecipients.length === 0) {
    throw new Error(
      'No valid recipients. Check LEAVE_NOTIFICATION_EMAILS or payload.recipients.'
    );
  }

  const requestBody = {
    sender: {
      name: SENDER_NAME,
      email: SENDER_EMAIL,
    },

    to: validRecipients.map((email) => ({ email })),

    subject: details.subject,
    htmlContent: details.htmlContent,
    textContent: details.textContent,
  };

  let response;

  try {
    response = await fetch(BREVO_API_URL, {
      method: 'POST',
      headers: {
        accept: 'application/json',
        'api-key': API_KEY,
        'content-type': 'application/json',
      },
      body: JSON.stringify(requestBody),
      signal: AbortSignal.timeout(20000),
    });
  } catch (error) {
    throw new Error(`Brevo API connection failed: ${error.message}`);
  }

  const responseText = await response.text();

  let responseData;

  try {
    responseData = responseText ? JSON.parse(responseText) : {};
  } catch {
    responseData = { message: responseText };
  }

  if (!response.ok) {
    console.error('[Brevo] API error:', {
      status: response.status,
      response: responseData,
    });

    throw new Error(
      `Brevo API returned HTTP ${response.status}: ${
        responseData.message || responseText || 'Unknown error'
      }`
    );
  }

  console.log('[Brevo] Email accepted:', {
    eventType: payload.eventType,
    messageId: responseData.messageId,
    recipients: validRecipients,
  });

  return responseData;
};

/* -------------------- API Key Verification -------------------- */

const verifyMailer = async () => {
  if (!API_KEY || !SENDER_EMAIL) {
    throw new Error(
      'Set BREVO_API_KEY and BREVO_SENDER_EMAIL in .env'
    );
  }

  const response = await fetch('https://api.brevo.com/v3/account', {
    method: 'GET',
    headers: {
      accept: 'application/json',
      'api-key': API_KEY,
    },
    signal: AbortSignal.timeout(15000),
  });

  if (!response.ok) {
    const body = await response.text();

    throw new Error(
      `Brevo verification failed (HTTP ${response.status}): ${body}`
    );
  }

  console.log('[Brevo] API key verified successfully.');
  return true;
};

module.exports = {
  sendLeaveNotification,
  verifyMailer,
};