// jobs/autoClockOut.job.js
// Auto clock-out for anyone still clocked in at 11:59 PM IST.
// Clock-out time is set to 6:00 PM IST of that same day.
//
// Setup:  npm i node-cron
// Usage:  in server.js, after the DB connects ->  require('./jobs/autoClockOut.job').start();

const cron = require('node-cron');
const moment = require('moment-timezone');
const Attendance = require('../models/Attendance.model');
const socketService = require('../services/socket.service');

const IST = 'Asia/Kolkata';
const AUTO_CLOCKOUT_HOUR = 18; // 6:00 PM
const AUTO_CLOCKOUT_MINUTE = 0;

/**
 * Close every open attendance record for the given IST day.
 * Safe to call manually (e.g. for backfilling) and safe to run twice:
 * records that already have a clock-out are never matched.
 *
 * @param {moment.Moment} [day] any moment inside the IST day to process (default: now)
 */
async function runAutoClockOut(day = moment().tz(IST)) {
  const dayStart = day.clone().tz(IST).startOf('day');
  const date = dayStart.toDate(); // same shape controller uses for `date`
  const cutoff = dayStart
    .clone()
    .hour(AUTO_CLOCKOUT_HOUR)
    .minute(AUTO_CLOCKOUT_MINUTE)
    .second(0)
    .millisecond(0);

  // Clocked in, never clocked out (matches missing or null clockOut.time)
  const openRecords = await Attendance.find({
    date,
    'clockIn.time': { $exists: true, $ne: null },
    'clockOut.time': null,
  }).populate('employee', 'shiftTimings');

  console.log(`[AutoClockOut] ${dayStart.format('YYYY-MM-DD')}: ${openRecords.length} open record(s)`);

  let processed = 0;
  let failed = 0;

  for (const attendance of openRecords) {
    try {
      const clockInTime = moment(attendance.clockIn.time);

      // If someone clocked in after 6 PM, don't create a clock-out before the clock-in.
      const lateClockIn = clockInTime.isAfter(cutoff);
      const clockOutTime = lateClockIn ? clockInTime.clone() : cutoff.clone();

      // Close a break that was left open
      const lastBreak = attendance.breaks?.[attendance.breaks.length - 1];
      if (lastBreak && lastBreak.start && !lastBreak.end) {
        const breakEnd = moment.max(moment(lastBreak.start.time), clockOutTime);
        lastBreak.end = { time: breakEnd.toDate(), address: 'Auto closed' };
        lastBreak.duration = (breakEnd.toDate() - lastBreak.start.time) / (1000 * 60);
      }

      attendance.clockOut = {
        time: clockOutTime.toDate(),
        address: 'Auto clock-out',
      };

      // Early leave vs the employee's own shift end (if configured)
      const shiftEndStr = attendance.employee?.shiftTimings?.end;
      if (shiftEndStr) {
        const [h, m] = shiftEndStr.split(':').map(Number);
        const shiftEnd = dayStart.clone().hour(h).minute(m).second(0);
        if (clockOutTime.isBefore(shiftEnd)) {
          attendance.isEarlyLeave = true;
          attendance.earlyLeaveMinutes = shiftEnd.diff(clockOutTime, 'minutes');
        } else {
          attendance.isEarlyLeave = false;
          attendance.earlyLeaveMinutes = 0;
        }
      }

      // totalHours / breakHours / netHours / overtimeHours are calculated by the
      // pre('save') hook in Attendance.model.js, so they are not repeated here.
      attendance.attendanceStatus = 'clocked_out';
      attendance.isAutoClockOut = true;
      attendance.notes = [attendance.notes, 'Auto clocked out by system (forgot to clock out).']
        .filter(Boolean)
        .join(' | ');

      await attendance.save();
      socketService.emitAttendanceUpdate(attendance);
      processed++;
    } catch (err) {
      failed++;
      console.error(`[AutoClockOut] Failed for attendance ${attendance._id}:`, err);
    }
  }

  console.log(`[AutoClockOut] Done. processed=${processed} failed=${failed}`);
  return { processed, failed };
}

function start() {
  // 11:59 PM IST every day
  cron.schedule(
    '59 23 * * *',
    () => runAutoClockOut().catch((e) => console.error('[AutoClockOut] Job error:', e)),
    { timezone: IST }
  );
  console.log('[AutoClockOut] Scheduled for 23:59 IST daily');
}

module.exports = { start, runAutoClockOut };