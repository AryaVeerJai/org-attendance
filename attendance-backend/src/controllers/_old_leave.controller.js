const moment = require('moment-timezone');
const LeaveRequest = require('../models/LeaveRequest.model');
const Attendance = require('../models/Attendance.model');
const User = require('../models/User.model');
const { sendNotification } = require('../services/notification.service');

const IST = 'Asia/Kolkata';

/* ------------------------------------------------------------------ */
/* Policy — change these to match your company rules                   */
/* ------------------------------------------------------------------ */
const CONFIG = {
  // days per calendar year (IST)
  annualEntitlement: { casual: 12, sick: 12, paid: 15 },
  // 0 = Sunday ... 6 = Saturday. Weekly offs aren't counted as leave days
  // and are the days on which a C/O can be earned.
  weeklyOffDays: [0],
  // an approved C/O must be used within this many days
  coExpiryDays: 90,
  // how far back you can claim "I worked on my day off"
  coEarnWindowDays: 30,
};

const LEAVE_TYPES = Object.keys(CONFIG.annualEntitlement);
const LEAVE_LABELS = {
  casual: 'Casual Leave',
  sick: 'Sick Leave',
  paid: 'Paid Leave',
};

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

// Strict "YYYY-MM-DD" -> IST start of day (matches how Attendance.date is stored)
const parseDay = (s) => {
  if (typeof s !== 'string') return null;
  const m = moment.tz(s, 'YYYY-MM-DD', true, IST);
  return m.isValid() ? m.startOf('day') : null;
};

const todayIST = () => moment().tz(IST).startOf('day');

const isWeeklyOff = (m) => CONFIG.weeklyOffDays.includes(m.day());

// TODO: plug in your Holiday model here if you have one, e.g.
//   return !!(await Holiday.exists({ date: m.toDate() }));
// A holiday counts as a non-working day for earning C/O.
const isHoliday = async () => false;

// inclusive working-day count (weekly offs skipped)
const countWorkingDays = (from, to) => {
  let n = 0;
  const d = from.clone();
  while (d.isSameOrBefore(to, 'day')) {
    if (!isWeeklyOff(d)) n += 1;
    d.add(1, 'day');
  }
  return n;
};

const sum = (rows) => rows.reduce((t, r) => t + (r.days || 0), 0);

const labelFor = (r) => {
  if (r.kind === 'co_earn') return 'C/O Earned';
  if (r.kind === 'co_avail') return 'C/O (Day Off)';
  return `${LEAVE_LABELS[r.leaveType] || 'Leave'}${r.isHalfDay ? ' (Half Day)' : ''}`;
};

const serialize = (r) => ({
  id: r._id,
  kind: r.kind,
  label: labelFor(r),
  from: r.fromDate,
  to: r.toDate,
  days: r.days,
  reason: r.reason,
  status: r.status,
  reviewNote: r.reviewNote,
  createdAt: r.createdAt,
});

const findOverlap = (employee, from, to) =>
  LeaveRequest.findOne({
    employee,
    kind: { $in: ['leave', 'co_avail'] },
    status: { $in: ['pending', 'approved'] },
    fromDate: { $lte: to.toDate() },
    toDate: { $gte: from.toDate() },
  });

/**
 * Derived balances.
 *  leave:  entitlement - (pending + approved days this calendar year)
 *  compOff.available: approved & unexpired earns - pending/approved avails in the window
 *  compOff.pending:   earns still awaiting approval
 */
const getBalanceData = async (userId) => {
  const year = moment().tz(IST).year();
  const yStart = moment.tz([year, 0, 1], IST).startOf('day').toDate();
  const yEnd = moment.tz([year, 11, 31], IST).endOf('day').toDate();

  const leaves = await LeaveRequest.find({
    employee: userId,
    kind: 'leave',
    status: { $in: ['pending', 'approved'] },
    fromDate: { $gte: yStart, $lte: yEnd },
  }).select('leaveType days');

  const leave = {};
  LEAVE_TYPES.forEach((t) => {
    const used = sum(leaves.filter((l) => l.leaveType === t));
    leave[t] = Math.max(0, CONFIG.annualEntitlement[t] - used);
  });

  const windowStart = todayIST().subtract(CONFIG.coExpiryDays, 'days').toDate();
  const [earned, pendingEarn, availed] = await Promise.all([
    LeaveRequest.find({
      employee: userId,
      kind: 'co_earn',
      status: 'approved',
      expiresAt: { $gt: new Date() },
    }).select('days'),
    LeaveRequest.find({ employee: userId, kind: 'co_earn', status: 'pending' }).select('days'),
    LeaveRequest.find({
      employee: userId,
      kind: 'co_avail',
      status: { $in: ['pending', 'approved'] },
      fromDate: { $gte: windowStart },
    }).select('days'),
  ]);

  return {
    leave,
    compOff: {
      available: Math.max(0, sum(earned) - sum(availed)),
      pending: sum(pendingEarn),
    },
  };
};

const notifySafe = async (payload) => {
  try {
    await sendNotification(payload);
  } catch (err) {
    console.error('Leave notification error:', err.message);
  }
};

const notifyApprovers = async (user, request) => {
  try {
    const approvers = await User.find({
      $or: [
        { role: 'manager', department: user.department },
        { role: { $in: ['admin', 'super_admin'] } },
      ],
      _id: { $ne: user.id },
    });

    for (const a of approvers) {
      await notifySafe({
        userId: a._id,
        title: 'New request pending approval',
        body: `${user.name} requested ${labelFor(request)} (${moment(request.fromDate)
          .tz(IST)
          .format('DD MMM')}${request.days > 1 ? ' +' : ''})`,
        type: 'leave_request',
        data: { requestId: request._id, employeeId: user.employeeId },
      });
    }
  } catch (err) {
    console.error('Notify approvers error:', err.message);
  }
};

/**
 * Used by the attendance controller.
 * Returns an approved FULL-DAY leave / C/O-availed request covering `day`, or null.
 * (Half-day leave doesn't block clock-in.)
 */
const getApprovedAbsence = (userId, day) =>
  LeaveRequest.findOne({
    employee: userId,
    kind: { $in: ['leave', 'co_avail'] },
    status: 'approved',
    isHalfDay: false,
    fromDate: { $lte: day },
    toDate: { $gte: day },
  });

/* ------------------------------------------------------------------ */
/* Employee endpoints                                                  */
/* ------------------------------------------------------------------ */

// @route GET /api/leave/balance
exports.getBalance = async (req, res) => {
  try {
    const data = await getBalanceData(req.user.id);
    res.status(200).json({ status: 'success', data });
  } catch (error) {
    console.error('Get balance error:', error);
    res.status(500).json({ status: 'error', message: 'Error fetching leave balance' });
  }
};

// @route GET /api/leave/requests?limit=5
exports.getMyRequests = async (req, res) => {
  try {
    const limit = Math.min(parseInt(req.query.limit, 10) || 5, 50);
    const rows = await LeaveRequest.find({ employee: req.user.id })
      .sort({ createdAt: -1 })
      .limit(limit);
    res.status(200).json({ status: 'success', data: { requests: rows.map(serialize) } });
  } catch (error) {
    console.error('Get my requests error:', error);
    res.status(500).json({ status: 'error', message: 'Error fetching requests' });
  }
};

// @route POST /api/leave/apply
// body: { leaveType, fromDate, toDate, isHalfDay, reason }   (dates: "YYYY-MM-DD")
exports.applyLeave = async (req, res) => {
  try {
    const { leaveType, fromDate, toDate, isHalfDay = false, reason } = req.body;

    if (!LEAVE_TYPES.includes(leaveType)) {
      return res.status(400).json({ status: 'error', message: 'Invalid leave type.' });
    }
    if (!reason || !String(reason).trim()) {
      return res.status(400).json({ status: 'error', message: 'Reason is required.' });
    }

    const from = parseDay(fromDate);
    const to = parseDay(toDate || fromDate);
    if (!from || !to) {
      return res.status(400).json({ status: 'error', message: 'Dates must be in YYYY-MM-DD format.' });
    }
    if (to.isBefore(from)) {
      return res.status(400).json({ status: 'error', message: "'To' date cannot be before 'From' date." });
    }
    if (from.isBefore(todayIST())) {
      return res.status(400).json({ status: 'error', message: 'Leave cannot be applied for past dates.' });
    }

    let days;
    if (isHalfDay) {
      if (!from.isSame(to, 'day')) {
        return res.status(400).json({ status: 'error', message: 'Half day leave must be for a single date.' });
      }
      if (isWeeklyOff(from)) {
        return res.status(400).json({ status: 'error', message: 'Selected date is a weekly off.' });
      }
      days = 0.5;
    } else {
      days = countWorkingDays(from, to);
      if (days === 0) {
        return res.status(400).json({ status: 'error', message: 'Selected dates fall entirely on weekly offs.' });
      }
    }

    if (await findOverlap(req.user.id, from, to)) {
      return res.status(409).json({
        status: 'error',
        message: 'You already have a leave / C/O request overlapping these dates.',
      });
    }

    const balance = await getBalanceData(req.user.id);
    if (days > balance.leave[leaveType]) {
      return res.status(400).json({
        status: 'error',
        message: `Insufficient balance. You have ${balance.leave[leaveType]} day(s) of ${leaveType} leave left.`,
      });
    }

    const request = await LeaveRequest.create({
      employee: req.user.id,
      employeeId: req.user.employeeId,
      kind: 'leave',
      leaveType,
      fromDate: from.toDate(),
      toDate: to.toDate(),
      days,
      isHalfDay: Boolean(isHalfDay),
      reason: String(reason).trim(),
    });

    await notifyApprovers(req.user, request);

    res.status(201).json({
      status: 'success',
      message: 'Leave request submitted.',
      data: { request: serialize(request) },
    });
  } catch (error) {
    console.error('Apply leave error:', error);
    res.status(500).json({ status: 'error', message: 'Error submitting leave request' });
  }
};

// @route POST /api/leave/comp-off
// body: { mode: "earn" | "avail", date: "YYYY-MM-DD", reason }
exports.requestCompOff = async (req, res) => {
  try {
    const { mode, date, reason } = req.body;

    if (!['earn', 'avail'].includes(mode)) {
      return res.status(400).json({ status: 'error', message: "mode must be 'earn' or 'avail'." });
    }
    if (!reason || !String(reason).trim()) {
      return res.status(400).json({ status: 'error', message: 'Reason is required.' });
    }
    const day = parseDay(date);
    if (!day) {
      return res.status(400).json({ status: 'error', message: 'Date must be in YYYY-MM-DD format.' });
    }

    const today = todayIST();
    let request;

    if (mode === 'earn') {
      if (day.isAfter(today)) {
        return res.status(400).json({ status: 'error', message: 'Worked date cannot be in the future.' });
      }
      if (day.isBefore(today.clone().subtract(CONFIG.coEarnWindowDays, 'days'))) {
        return res.status(400).json({
          status: 'error',
          message: `C/O must be claimed within ${CONFIG.coEarnWindowDays} days of the worked date.`,
        });
      }
      // if (!isWeeklyOff(day) && !(await isHoliday(day))) {
      //   return res.status(400).json({
      //     status: 'error',
      //     message: 'C/O can only be earned for work done on a weekly off or holiday.',
      //   });
      // }

      // must have actually worked that day
      const attendance = await Attendance.findOne({ employee: req.user.id, date: day.toDate() });
      if (!attendance || !attendance.clockIn) {
        return res.status(400).json({
          status: 'error',
          message: 'No attendance found for that date. Clock in on the day you work to earn a C/O.',
        });
      }

      const dup = await LeaveRequest.findOne({
        employee: req.user.id,
        kind: 'co_earn',
        status: { $in: ['pending', 'approved'] },
        fromDate: day.toDate(),
      });
      if (dup) {
        return res.status(409).json({ status: 'error', message: 'C/O already requested for this date.' });
      }

      request = await LeaveRequest.create({
        employee: req.user.id,
        employeeId: req.user.employeeId,
        kind: 'co_earn',
        fromDate: day.toDate(),
        toDate: day.toDate(),
        days: 1,
        reason: String(reason).trim(),
      });
    } else {
      if (day.isBefore(today)) {
        return res.status(400).json({ status: 'error', message: 'C/O day off must be today or a future date.' });
      }
      if (isWeeklyOff(day)) {
        return res.status(400).json({ status: 'error', message: 'Selected date is already a weekly off.' });
      }
      if (await findOverlap(req.user.id, day, day)) {
        return res.status(409).json({
          status: 'error',
          message: 'You already have a leave / C/O request for this date.',
        });
      }
      const balance = await getBalanceData(req.user.id);
      if (balance.compOff.available < 1) {
        return res.status(400).json({ status: 'error', message: 'You have no C/O balance available.' });
      }

      request = await LeaveRequest.create({
        employee: req.user.id,
        employeeId: req.user.employeeId,
        kind: 'co_avail',
        fromDate: day.toDate(),
        toDate: day.toDate(),
        days: 1,
        reason: String(reason).trim(),
      });
    }

    await notifyApprovers(req.user, request);

    res.status(201).json({
      status: 'success',
      message: 'C/O request submitted.',
      data: { request: serialize(request) },
    });
  } catch (error) {
    console.error('Request comp-off error:', error);
    res.status(500).json({ status: 'error', message: 'Error submitting C/O request' });
  }
};

// @route PATCH /api/leave/requests/:id/cancel
exports.cancelRequest = async (req, res) => {
  try {
    const request = await LeaveRequest.findOne({ _id: req.params.id, employee: req.user.id });
    if (!request) {
      return res.status(404).json({ status: 'error', message: 'Request not found.' });
    }

    const cancellable =
      request.status === 'pending' ||
      (request.status === 'approved' &&
        request.kind !== 'co_earn' &&
        moment(request.fromDate).tz(IST).isAfter(todayIST()));

    if (!cancellable) {
      return res.status(400).json({ status: 'error', message: 'This request can no longer be cancelled.' });
    }

    request.status = 'cancelled';
    await request.save();
    res.status(200).json({ status: 'success', message: 'Request cancelled.', data: { request: serialize(request) } });
  } catch (error) {
    console.error('Cancel request error:', error);
    res.status(500).json({ status: 'error', message: 'Error cancelling request' });
  }
};

/* ------------------------------------------------------------------ */
/* Manager / admin endpoints                                           */
/* ------------------------------------------------------------------ */

// @route GET /api/leave/pending
exports.getPending = async (req, res) => {
  try {
    const filter = { status: 'pending' };

    if (req.user.role === 'manager') {
      filter.employee = { $in: await User.find({ department: req.user.department }).distinct('_id') };
    }

    const rows = await LeaveRequest.find(filter)
      .sort({ createdAt: 1 })
      .populate('employee', 'name employeeId department');

    res.status(200).json({
      status: 'success',
      data: {
        requests: rows.map((r) => ({
          ...serialize(r),
          employee: r.employee,
        })),
      },
    });
  } catch (error) {
    console.error('Get pending error:', error);
    res.status(500).json({ status: 'error', message: 'Error fetching pending requests' });
  }
};

// @route PATCH /api/leave/requests/:id/review
// body: { action: "approve" | "reject", note }
exports.reviewRequest = async (req, res) => {
  try {
    const { action, note } = req.body;
    if (!['approve', 'reject'].includes(action)) {
      return res.status(400).json({ status: 'error', message: "action must be 'approve' or 'reject'." });
    }

    const request = await LeaveRequest.findById(req.params.id).populate('employee', 'name department');
    if (!request) {
      return res.status(404).json({ status: 'error', message: 'Request not found.' });
    }
    if (request.status !== 'pending') {
      return res.status(400).json({ status: 'error', message: `Request is already ${request.status}.` });
    }

    const ownerId = request.employee._id.toString();
    if (ownerId === req.user.id.toString()) {
      return res.status(403).json({ status: 'error', message: 'You cannot review your own request.' });
    }
    if (req.user.role === 'manager' && request.employee.department !== req.user.department) {
      return res.status(403).json({ status: 'error', message: 'This employee is not in your department.' });
    }

    request.status = action === 'approve' ? 'approved' : 'rejected';
    request.reviewedBy = req.user.id;
    request.reviewedAt = new Date();
    if (note) request.reviewNote = String(note).trim();
    if (action === 'approve' && request.kind === 'co_earn') {
      request.expiresAt = moment().add(CONFIG.coExpiryDays, 'days').toDate();
    }
    await request.save();

    await notifySafe({
      userId: request.employee._id,
      title: `Request ${request.status}`,
      body: `Your ${labelFor(request)} request was ${request.status}.${note ? ` Note: ${note}` : ''}`,
      type: 'leave_review',
      data: { requestId: request._id, status: request.status },
    });

    res.status(200).json({
      status: 'success',
      message: `Request ${request.status}.`,
      data: { request: serialize(request) },
    });
  } catch (error) {
    console.error('Review request error:', error);
    res.status(500).json({ status: 'error', message: 'Error reviewing request' });
  }
};

// helpers for attendance.controller.js
exports.getApprovedAbsence = getApprovedAbsence;
exports.labelFor = labelFor;
