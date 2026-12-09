require('dotenv').config();

const { sendLeaveNotification } = require('../config/mailer');

async function main() {
  const result = await sendLeaveNotification({
    eventType: 'leave_applied',
    employeeName: 'Test Employee',
    employeeId: 'TEST001',
    leaveType: 'casual',
    requestKind: 'leave',
    fromDate: '2026-10-27',
    toDate: '2026-10-27',
    days: 1,
    reason: 'Testing the production email API',
    status: 'pending',
  });

  console.log('Test email accepted by Brevo:', result.messageId);
}

main().catch((error) => {
  console.error('Test failed:', error.message);
  process.exitCode = 1;
});