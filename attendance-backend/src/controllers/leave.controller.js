// const moment = require('moment-timezone');
// const LeaveRequest = require('../models/LeaveRequest.model');
// const Attendance = require('../models/Attendance.model');
// const User = require('../models/User.model');
// const { sendNotification } = require('../services/notification.service');
// const IST = 'Asia/Kolkata';
// const { sendLeaveNotification } = require('../config/mailer');

// /* Policy */
// const CONFIG = {
//   // Annual entitlement and leave balance calculations are disabled.
//   // weeklyOffDays: 0 = Sunday ... 6 = Saturday
//   weeklyOffDays: [0],
//   coExpiryDays: 90,
//   coEarnWindowDays: 30,
// };

// const LEAVE_LABELS = {
//   casual: 'Casual Leave',
//   sick: 'Sick Leave',
//   paid: 'Paid Leave',
// };

// /* Helpers */

// // Strict YYYY-MM-DD -> IST start of day.
// const parseDay = (s) => {
//   if (typeof s !== 'string') return null;
//   const m = moment.tz(s, 'YYYY-MM-DD', true, IST);
//   return m.isValid() ? m.startOf('day') : null;
// };

// const todayIST = () => moment().tz(IST).startOf('day');
// const isWeeklyOff = (m) => CONFIG.weeklyOffDays.includes(m.day());

// // Connect your Holiday model here if holiday-based Comp-Off is required.
// const isHoliday = async () => false;

// // Count working days, excluding weekly offs.
// const countWorkingDays = (from, to) => {
//   let n = 0;
//   const d = from.clone();

//   while (d.isSameOrBefore(to, 'day')) {
//     if (!isWeeklyOff(d)) n += 1;
//     d.add(1, 'day');
//   }

//   return n;
// };

// const sum = (rows) =>
//   rows.reduce((total, row) => total + (row.days || 0), 0);

// const labelFor = (r) => {
//   if (r.kind === 'co_earn') return 'C/O Earned';
//   if (r.kind === 'co_avail') return 'C/O (Day Off)';

//   return `${LEAVE_LABELS[r.leaveType] || 'Leave'}${
//     r.isHalfDay ? ' (Half Day)' : ''
//   }`;
// };

// const serialize = (r) => ({
//   id: r._id,
//   kind: r.kind,
//   label: labelFor(r),
//   from: r.fromDate,
//   to: r.toDate,
//   days: r.days,
//   reason: r.reason,
//   status: r.status,
//   reviewNote: r.reviewNote,
//   createdAt: r.createdAt,
// });

// // Prevent overlapping pending/approved leave or Comp-Off usage.
// const findOverlap = (employee, from, to) =>
//   LeaveRequest.findOne({
//     employee,
//     kind: { $in: ['leave', 'co_avail'] },
//     status: { $in: ['pending', 'approved'] },
//     fromDate: { $lte: to.toDate() },
//     toDate: { $gte: from.toDate() },
//   });

// /* Balance data
//    Casual, Sick and Paid balances are not calculated.
//    Comp-Off balance calculation remains enabled.
// */
// const getBalanceData = async (userId) => {
//   const leave = {
//     casual: null,
//     sick: null,
//     paid: null,
//   };

//   const windowStart = todayIST()
//     .subtract(CONFIG.coExpiryDays, 'days')
//     .toDate();

//   const [earned, pendingEarn, availed] = await Promise.all([
//     LeaveRequest.find({
//       employee: userId,
//       kind: 'co_earn',
//       status: 'approved',
//       expiresAt: { $gt: new Date() },
//     }).select('days'),

//     LeaveRequest.find({
//       employee: userId,
//       kind: 'co_earn',
//       status: 'pending',
//     }).select('days'),

//     LeaveRequest.find({
//       employee: userId,
//       kind: 'co_avail',
//       status: { $in: ['pending', 'approved'] },
//       fromDate: { $gte: windowStart },
//     }).select('days'),
//   ]);

//   return {
//     leave,
//     compOff: {
//       available: Math.max(0, sum(earned) - sum(availed)),
//       pending: sum(pendingEarn),
//     },
//   };
// };

// /* Notifications */

// const notifySafe = async (payload) => {
//   try {
//     await sendNotification(payload);
//   } catch (err) {
//     console.error('Leave notification error:', err.message);
//   }
// };

// const notifyApprovers = async (user, request) => {
//   try {
//     const approvers = await User.find({
//       $or: [
//         { role: 'manager', department: user.department },
//         { role: { $in: ['admin', 'super_admin'] } },
//       ],
//       _id: { $ne: user.id },
//     });

//     for (const approver of approvers) {
//       await notifySafe({
//         userId: approver._id,
//         title: 'New request pending approval',
//         body: `${user.name} requested ${labelFor(request)} (${moment(
//           request.fromDate
//         )
//           .tz(IST)
//           .format('DD MMM')}${request.days > 1 ? ' +' : ''})`,
//         type: 'leave_request',
//         data: {
//           requestId: request._id,
//           employeeId: user.employeeId,
//         },
//       });
//     }
//   } catch (err) {
//     console.error('Notify approvers error:', err.message);
//   }
// };

// // Email errors are caught so SMTP failures do not undo saved requests.
// const notifyEmailSafe = async (payload) => {
//   try {
//     await sendLeaveNotification(payload);
//     console.log(
//       `Leave email notification sent: ${payload.eventType || 'request update'}`
//     );
//   } catch (err) {
//     console.error('Leave email notification failed:', err.message);
//   }
// };

// /* Attendance helper
//    An approved full-day leave or Comp-Off day blocks clock-in.
// */
// const getApprovedAbsence = (userId, day) =>
//   LeaveRequest.findOne({
//     employee: userId,
//     kind: { $in: ['leave', 'co_avail'] },
//     status: 'approved',
//     isHalfDay: false,
//     fromDate: { $lte: day },
//     toDate: { $gte: day },
//   });

// /* Employee endpoints */

// // GET /api/leave/balance
// exports.getBalance = async (req, res) => {
//   try {
//     const data = await getBalanceData(req.user.id);

//     return res.status(200).json({
//       status: 'success',
//       data,
//     });
//   } catch (error) {
//     console.error('Get balance error:', error);

//     return res.status(500).json({
//       status: 'error',
//       message: 'Error fetching leave balance',
//     });
//   }
// };

// // GET /api/leave/requests?limit=5
// exports.getMyRequests = async (req, res) => {
//   try {
//     const limit = Math.min(parseInt(req.query.limit, 10) || 5, 50);

//     const rows = await LeaveRequest.find({
//       employee: req.user.id,
//     })
//       .sort({ createdAt: -1 })
//       .limit(limit);

//     return res.status(200).json({
//       status: 'success',
//       data: {
//         requests: rows.map(serialize),
//       },
//     });
//   } catch (error) {
//     console.error('Get my requests error:', error);

//     return res.status(500).json({
//       status: 'error',
//       message: 'Error fetching requests',
//     });
//   }
// };

// // POST /api/leave/apply
// // Body: { leaveType, fromDate, toDate, isHalfDay, reason }
// // Dates must use YYYY-MM-DD.
// exports.applyLeave = async (req, res) => {
//   try {
//     const { leaveType, fromDate, toDate, reason } = req.body;

//     const isHalfDay =
//       req.body.isHalfDay === true ||
//       req.body.isHalfDay === 'true';

//     if (!['casual', 'sick', 'paid'].includes(leaveType)) {
//       return res.status(400).json({
//         status: 'error',
//         message: 'Invalid leave type.',
//       });
//     }

//     if (!reason || !String(reason).trim()) {
//       return res.status(400).json({
//         status: 'error',
//         message: 'Reason is required.',
//       });
//     }

//     const from = parseDay(fromDate);
//     const to = parseDay(toDate || fromDate);

//     if (!from || !to) {
//       return res.status(400).json({
//         status: 'error',
//         message: 'Dates must be in YYYY-MM-DD format.',
//       });
//     }

//     if (to.isBefore(from)) {
//       return res.status(400).json({
//         status: 'error',
//         message: "'To' date cannot be before 'From' date.",
//       });
//     }

//     if (from.isBefore(todayIST())) {
//       return res.status(400).json({
//         status: 'error',
//         message: 'Leave cannot be applied for past dates.',
//       });
//     }

//     let days;

//     if (isHalfDay) {
//       if (!from.isSame(to, 'day')) {
//         return res.status(400).json({
//           status: 'error',
//           message: 'Half day leave must be for a single date.',
//         });
//       }

//       if (isWeeklyOff(from)) {
//         return res.status(400).json({
//           status: 'error',
//           message: 'Selected date is a weekly off.',
//         });
//       }

//       days = 0.5;
//     } else {
//       days = countWorkingDays(from, to);

//       if (days === 0) {
//         return res.status(400).json({
//           status: 'error',
//           message: 'Selected dates fall entirely on weekly offs.',
//         });
//       }
//     }

//     if (await findOverlap(req.user.id, from, to)) {
//       return res.status(409).json({
//         status: 'error',
//         message:
//           'You already have a leave / C/O request overlapping these dates.',
//       });
//     }

//     // Annual leave balance validation is intentionally disabled.
//     const request = await LeaveRequest.create({
//       employee: req.user.id,
//       employeeId: req.user.employeeId,
//       kind: 'leave',
//       leaveType,
//       fromDate: from.toDate(),
//       toDate: to.toDate(),
//       days,
//       isHalfDay,
//       reason: String(reason).trim(),
//     });

//     await notifyApprovers(req.user, request);

//     await notifyEmailSafe({
//       eventType: 'leave_applied',
//       employeeName:
//         req.user.name ||
//         req.user.fullName ||
//         req.user.username ||
//         'Employee',
//       employeeId: req.user.employeeId || 'N/A',
//       leaveType,
//       requestKind: request.kind,
//       fromDate: request.fromDate,
//       toDate: request.toDate,
//       days,
//       isHalfDay,
//       reason: String(reason).trim(),
//       status: request.status,
//     });

//     return res.status(201).json({
//       status: 'success',
//       message: 'Leave request submitted.',
//       data: {
//         request: serialize(request),
//       },
//     });
//   } catch (error) {
//     console.error('Apply leave error:', error);

//     return res.status(500).json({
//       status: 'error',
//       message: 'Error submitting leave request',
//     });
//   }
// };
// /* Comp-Off endpoint
//    POST /api/leave/comp-off
//    Body: { mode: "earn" | "avail", date, reason }
// */

// exports.requestCompOff = async (req, res) => {
//   try {
//     const { mode, date, reason } = req.body;

//     if (!['earn', 'avail'].includes(mode)) {
//       return res.status(400).json({
//         status: 'error',
//         message: "mode must be 'earn' or 'avail'.",
//       });
//     }

//     if (!reason || !String(reason).trim()) {
//       return res.status(400).json({
//         status: 'error',
//         message: 'Reason is required.',
//       });
//     }

//     const day = parseDay(date);

//     if (!day) {
//       return res.status(400).json({
//         status: 'error',
//         message: 'Date must be in YYYY-MM-DD format.',
//       });
//     }

//     const today = todayIST();
//     let request;

//     if (mode === 'earn') {
//       if (day.isAfter(today)) {
//         return res.status(400).json({
//           status: 'error',
//           message: 'Worked date cannot be in the future.',
//         });
//       }

//       if (
//         day.isBefore(
//           today.clone().subtract(CONFIG.coEarnWindowDays, 'days')
//         )
//       ) {
//         return res.status(400).json({
//           status: 'error',
//           message: `C/O must be claimed within ${CONFIG.coEarnWindowDays} days of the worked date.`,
//         });
//       }

//       if (!isWeeklyOff(day) && !(await isHoliday(day))) {
//         return res.status(400).json({
//           status: 'error',
//           message:
//             'C/O can only be earned for work done on a weekly off or holiday.',
//         });
//       }

//       const attendance = await Attendance.findOne({
//         employee: req.user.id,
//         date: day.toDate(),
//       });

//       if (!attendance || !attendance.clockIn) {
//         return res.status(400).json({
//           status: 'error',
//           message:
//             'No attendance found for that date. Clock in on the day you work to earn a C/O.',
//         });
//       }

//       const duplicate = await LeaveRequest.findOne({
//         employee: req.user.id,
//         kind: 'co_earn',
//         status: { $in: ['pending', 'approved'] },
//         fromDate: day.toDate(),
//       });

//       if (duplicate) {
//         return res.status(409).json({
//           status: 'error',
//           message: 'C/O already requested for this date.',
//         });
//       }

//       request = await LeaveRequest.create({
//         employee: req.user.id,
//         employeeId: req.user.employeeId,
//         kind: 'co_earn',
//         fromDate: day.toDate(),
//         toDate: day.toDate(),
//         days: 1,
//         reason: String(reason).trim(),
//       });
//     } else {
//       if (day.isBefore(today)) {
//         return res.status(400).json({
//           status: 'error',
//           message: 'C/O day off must be today or a future date.',
//         });
//       }

//       if (isWeeklyOff(day)) {
//         return res.status(400).json({
//           status: 'error',
//           message: 'Selected date is already a weekly off.',
//         });
//       }

//       if (await findOverlap(req.user.id, day, day)) {
//         return res.status(409).json({
//           status: 'error',
//           message: 'You already have a leave / C/O request for this date.',
//         });
//       }

//       const balance = await getBalanceData(req.user.id);

//       if (balance.compOff.available < 1) {
//         return res.status(400).json({
//           status: 'error',
//           message: 'You have no C/O balance available.',
//         });
//       }

//       request = await LeaveRequest.create({
//         employee: req.user.id,
//         employeeId: req.user.employeeId,
//         kind: 'co_avail',
//         fromDate: day.toDate(),
//         toDate: day.toDate(),
//         days: 1,
//         reason: String(reason).trim(),
//       });
//     }

//     await notifyApprovers(req.user, request);

//     await notifyEmailSafe({
//       eventType:
//         mode === 'earn'
//           ? 'comp_off_earned_requested'
//           : 'comp_off_day_off_requested',
//       employeeName:
//         req.user.name ||
//         req.user.fullName ||
//         req.user.username ||
//         'Employee',
//       employeeId: req.user.employeeId || 'N/A',
//       requestKind: request.kind,
//       fromDate: request.fromDate,
//       toDate: request.toDate,
//       days: request.days,
//       reason: request.reason,
//       status: request.status,
//     });

//     return res.status(201).json({
//       status: 'success',
//       message: 'C/O request submitted.',
//       data: {
//         request: serialize(request),
//       },
//     });
//   } catch (error) {
//     console.error('Request comp-off error:', error);

//     return res.status(500).json({
//       status: 'error',
//       message: 'Error submitting C/O request',
//     });
//   }
// };

// /* Cancel request
//    PATCH /api/leave/requests/:id/cancel
// */

// exports.cancelRequest = async (req, res) => {
//   try {
//     const request = await LeaveRequest.findOne({
//       _id: req.params.id,
//       employee: req.user.id,
//     });

//     if (!request) {
//       return res.status(404).json({
//         status: 'error',
//         message: 'Request not found.',
//       });
//     }

//     const cancellable =
//       request.status === 'pending' ||
//       (
//         request.status === 'approved' &&
//         request.kind !== 'co_earn' &&
//         moment(request.fromDate)
//           .tz(IST)
//           .isAfter(todayIST())
//       );

//     if (!cancellable) {
//       return res.status(400).json({
//         status: 'error',
//         message: 'This request can no longer be cancelled.',
//       });
//     }

//     request.status = 'cancelled';
//     await request.save();

//     const employee = await User.findById(req.user.id).select(
//       'name fullName username employeeId'
//     );

//     await notifyEmailSafe({
//       eventType: 'request_cancelled',
//       employeeName:
//         employee?.name ||
//         employee?.fullName ||
//         employee?.username ||
//         'Employee',
//       employeeId:
//         employee?.employeeId ||
//         request.employeeId ||
//         'N/A',
//       requestKind: request.kind,
//       leaveType: request.leaveType,
//       fromDate: request.fromDate,
//       toDate: request.toDate,
//       days: request.days,
//       isHalfDay: request.isHalfDay,
//       reason: request.reason,
//       status: request.status,
//     });

//     return res.status(200).json({
//       status: 'success',
//       message: 'Request cancelled.',
//       data: {
//         request: serialize(request),
//       },
//     });
//   } catch (error) {
//     console.error('Cancel request error:', error);

//     return res.status(500).json({
//       status: 'error',
//       message: 'Error cancelling request',
//     });
//   }
// };

// /* Manager / admin endpoints */

// // GET /api/leave/pending
// exports.getPending = async (req, res) => {
//   try {
//     const filter = {
//       status: 'pending',
//     };

//     if (req.user.role === 'manager') {
//       filter.employee = {
//         $in: await User.find({
//           department: req.user.department,
//         }).distinct('_id'),
//       };
//     }

//     const rows = await LeaveRequest.find(filter)
//       .sort({ createdAt: 1 })
//       .populate('employee', 'name employeeId department');

//     return res.status(200).json({
//       status: 'success',
//       data: {
//         requests: rows.map((r) => ({
//           ...serialize(r),
//           employee: r.employee,
//         })),
//       },
//     });
//   } catch (error) {
//     console.error('Get pending error:', error);

//     return res.status(500).json({
//       status: 'error',
//       message: 'Error fetching pending requests',
//     });
//   }
// };
// // PATCH /api/leave/requests/:id/review
// // Body: { action: "approve" | "reject", note }

// exports.reviewRequest = async (req, res) => {
//   try {
//     const { action, note } = req.body;

//     if (!['approve', 'reject'].includes(action)) {
//       return res.status(400).json({
//         status: 'error',
//         message: "action must be 'approve' or 'reject'.",
//       });
//     }

//     const request = await LeaveRequest.findById(req.params.id)
//       .populate('employee', 'name employeeId department email');

//     if (!request) {
//       return res.status(404).json({
//         status: 'error',
//         message: 'Request not found.',
//       });
//     }

//     if (request.status !== 'pending') {
//       return res.status(400).json({
//         status: 'error',
//         message: `Request is already ${request.status}.`,
//       });
//     }

//     // Keep the existing self-review policy unchanged.
//     // To prevent self-approval, uncomment this block:
//     //
//     // if (request.employee._id.toString() === req.user.id.toString()) {
//     //   return res.status(403).json({
//     //     status: 'error',
//     //     message: 'You cannot review your own request.',
//     //   });
//     // }

//     if (
//       req.user.role === 'manager' &&
//       request.employee.department !== req.user.department
//     ) {
//       return res.status(403).json({
//         status: 'error',
//         message: 'This employee is not in your department.',
//       });
//     }

//     request.status =
//       action === 'approve' ? 'approved' : 'rejected';

//     request.reviewedBy = req.user.id;
//     request.reviewedAt = new Date();

//     if (note) {
//       request.reviewNote = String(note).trim();
//     }

//     if (action === 'approve' && request.kind === 'co_earn') {
//       request.expiresAt = moment()
//         .add(CONFIG.coExpiryDays, 'days')
//         .toDate();
//     }

//     await request.save();

//     await notifySafe({
//       userId: request.employee._id,
//       title: `Request ${request.status}`,
//       body: `Your ${labelFor(request)} request was ${request.status}.${
//         note ? ` Note: ${note}` : ''
//       }`,
//       type: 'leave_review',
//       data: {
//         requestId: request._id,
//         status: request.status,
//       },
//     });

//     // Email the employee who submitted the request.
//     await notifyEmailSafe({
//       eventType: 'request_reviewed',
//       employeeName: request.employee?.name || 'Employee',
//       employeeId:
//         request.employee?.employeeId ||
//         request.employeeId ||
//         'N/A',
//       requestKind: request.kind,
//       leaveType: request.leaveType,
//       fromDate: request.fromDate,
//       toDate: request.toDate,
//       days: request.days,
//       isHalfDay: request.isHalfDay,
//       reason: request.reason,
//       status: request.status,
//       reviewNote: request.reviewNote || '',
//       recipients: request.employee?.email
//         ? [request.employee.email]
//         : undefined,
//     });

//     return res.status(200).json({
//       status: 'success',
//       message: `Request ${request.status}.`,
//       data: {
//         request: serialize(request),
//       },
//     });
//   } catch (error) {
//     console.error('Review request error:', error);

//     return res.status(500).json({
//       status: 'error',
//       message: 'Error reviewing request',
//     });
//   }
// };

// /* Get all requests
//    GET /api/leave/all?status=&kind=&search=&page=&limit=
// */

// const escapeRegex = (s) =>
//   String(s).replace(/[.*+?^${}()|{}\[\]\\]/g, '\\$&');

// exports.getAllRequests = async (req, res) => {
//   try {
//     const { status, kind, search } = req.query;

//     const page = Math.max(
//       parseInt(req.query.page, 10) || 1,
//       1
//     );

//     const limit = Math.min(
//       Math.max(parseInt(req.query.limit, 10) || 20, 1),
//       100
//     );

//     // Base filter for request counts and result filtering.
//     const base = {};

//     if (kind && ['leave', 'co_earn', 'co_avail'].includes(kind)) {
//       base.kind = kind;
//     }

//     const userFilter = {};

//     if (req.user.role === 'manager') {
//       userFilter.department = req.user.department;
//     }

//     if (search && String(search).trim()) {
//       const rx = new RegExp(
//         escapeRegex(String(search).trim()),
//         'i'
//       );

//       userFilter.$or = [
//         { name: rx },
//         { employeeId: rx },
//       ];
//     }

//     if (Object.keys(userFilter).length) {
//       base.employee = {
//         $in: await User.find(userFilter).distinct('_id'),
//       };
//     }

//     const filter = { ...base };

//     if (
//       status &&
//       ['pending', 'approved', 'rejected', 'cancelled'].includes(status)
//     ) {
//       filter.status = status;
//     }

//     const [rows, total, countRows] = await Promise.all([
//       LeaveRequest.find(filter)
//         .sort(
//           filter.status === 'pending'
//             ? { createdAt: 1 }
//             : { createdAt: -1 }
//         )
//         .skip((page - 1) * limit)
//         .limit(limit)
//         .populate('employee', 'name employeeId department')
//         .populate('reviewedBy', 'name'),

//       LeaveRequest.countDocuments(filter),

//       LeaveRequest.aggregate([
//         { $match: base },
//         {
//           $group: {
//             _id: '$status',
//             n: { $sum: 1 },
//           },
//         },
//       ]),
//     ]);

//     const counts = {
//       pending: 0,
//       approved: 0,
//       rejected: 0,
//       cancelled: 0,
//     };

//     countRows.forEach((c) => {
//       counts[c._id] = c.n;
//     });

//     counts.all = Object.values(counts).reduce(
//       (totalCount, count) => totalCount + count,
//       0
//     );

//     return res.status(200).json({
//       status: 'success',
//       data: {
//         requests: rows.map((r) => ({
//           ...serialize(r),
//           employee: r.employee,
//           reviewedBy: r.reviewedBy?.name || null,
//           reviewedAt: r.reviewedAt,
//         })),
//         counts,
//         pagination: {
//           total,
//           page,
//           limit,
//           pages: Math.ceil(total / limit),
//         },
//       },
//     });
//   } catch (error) {
//     console.error('Get all requests error:', error);

//     return res.status(500).json({
//       status: 'error',
//       message: 'Error fetching leave requests',
//     });
//   }
// };

// /* Helpers for attendance.controller.js */

// exports.getApprovedAbsence = getApprovedAbsence;
// exports.labelFor = labelFor;


const moment = require('moment-timezone');
const LeaveRequest = require('../models/LeaveRequest.model');
const User = require('../models/User.model');
const { sendNotification } = require('../services/notification.service');
const IST = 'Asia/Kolkata';
const { sendLeaveNotification } = require('../config/mailer');

/* Policy */
const CONFIG = {
  // Annual entitlement and leave balance calculations are disabled.
  // weeklyOffDays: 0 = Sunday ... 6 = Saturday
  weeklyOffDays: [0],
  // A full working day = this many hours. Earned C/O hours convert to days
  // as hours / hoursPerDay (2h = 0.25 day, full day = 1 day).
  hoursPerDay: 8,
  coExpiryDays: 90,
  coEarnWindowDays: 30,
};

const LEAVE_LABELS = {
  casual: 'Casual Leave',
  sick: 'Sick Leave',
  paid: 'Paid Leave',
};

/* Helpers */

// Strict YYYY-MM-DD -> IST start of day.
const parseDay = (s) => {
  if (typeof s !== 'string') return null;
  const m = moment.tz(s, 'YYYY-MM-DD', true, IST);
  return m.isValid() ? m.startOf('day') : null;
};

const todayIST = () => moment().tz(IST).startOf('day');
const isWeeklyOff = (m) => CONFIG.weeklyOffDays.includes(m.day());

// Count working days, excluding weekly offs.
const countWorkingDays = (from, to) => {
  let n = 0;
  const d = from.clone();

  while (d.isSameOrBefore(to, 'day')) {
    if (!isWeeklyOff(d)) n += 1;
    d.add(1, 'day');
  }

  return n;
};

const sum = (rows) =>
  rows.reduce((total, row) => total + (row.days || 0), 0);

const labelFor = (r) => {
  if (r.kind === 'co_earn') {
    return r.hours && r.hours < CONFIG.hoursPerDay
      ? `C/O Earned (${r.hours} hr${r.hours === 1 ? '' : 's'})`
      : 'C/O Earned (Full Day)';
  }
  if (r.kind === 'co_avail') return 'C/O (Day Off)';

  return `${LEAVE_LABELS[r.leaveType] || 'Leave'}${
    r.isHalfDay ? ' (Half Day)' : ''
  }`;
};

const serialize = (r) => ({
  id: r._id,
  kind: r.kind,
  label: labelFor(r),
  from: r.fromDate,
  to: r.toDate,
  days: r.days,
  hours: r.hours,
  reason: r.reason,
  status: r.status,
  reviewNote: r.reviewNote,
  createdAt: r.createdAt,
});

// Prevent overlapping pending/approved leave or Comp-Off usage.
const findOverlap = (employee, from, to) =>
  LeaveRequest.findOne({
    employee,
    kind: { $in: ['leave', 'co_avail'] },
    status: { $in: ['pending', 'approved'] },
    fromDate: { $lte: to.toDate() },
    toDate: { $gte: from.toDate() },
  });

/* Balance data
   Casual, Sick and Paid balances are not calculated.
   Comp-Off balance calculation remains enabled.
*/
const getBalanceData = async (userId) => {
  const leave = {
    casual: null,
    sick: null,
    paid: null,
  };

  const windowStart = todayIST()
    .subtract(CONFIG.coExpiryDays, 'days')
    .toDate();

  const [earned, pendingEarn, availed] = await Promise.all([
    LeaveRequest.find({
      employee: userId,
      kind: 'co_earn',
      status: 'approved',
      expiresAt: { $gt: new Date() },
    }).select('days'),

    LeaveRequest.find({
      employee: userId,
      kind: 'co_earn',
      status: 'pending',
    }).select('days'),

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

/* Notifications */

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

    for (const approver of approvers) {
      await notifySafe({
        userId: approver._id,
        title: 'New request pending approval',
        body: `${user.name} requested ${labelFor(request)} (${moment(
          request.fromDate
        )
          .tz(IST)
          .format('DD MMM')}${request.days > 1 ? ' +' : ''})`,
        type: 'leave_request',
        data: {
          requestId: request._id,
          employeeId: user.employeeId,
        },
      });
    }
  } catch (err) {
    console.error('Notify approvers error:', err.message);
  }
};

// Email errors are caught so SMTP failures do not undo saved requests.
const notifyEmailSafe = async (payload) => {
  try {
    await sendLeaveNotification(payload);
    console.log(
      `Leave email notification sent: ${payload.eventType || 'request update'}`
    );
  } catch (err) {
    console.error('Leave email notification failed:', err.message);
  }
};

/* Attendance helper
   An approved full-day leave or Comp-Off day blocks clock-in.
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

/* Employee endpoints */

// GET /api/leave/balance
exports.getBalance = async (req, res) => {
  try {
    const data = await getBalanceData(req.user.id);

    return res.status(200).json({
      status: 'success',
      data,
    });
  } catch (error) {
    console.error('Get balance error:', error);

    return res.status(500).json({
      status: 'error',
      message: 'Error fetching leave balance',
    });
  }
};

// GET /api/leave/requests?limit=5
exports.getMyRequests = async (req, res) => {
  try {
    const limit = Math.min(parseInt(req.query.limit, 10) || 5, 50);

    const rows = await LeaveRequest.find({
      employee: req.user.id,
    })
      .sort({ createdAt: -1 })
      .limit(limit);

    return res.status(200).json({
      status: 'success',
      data: {
        requests: rows.map(serialize),
      },
    });
  } catch (error) {
    console.error('Get my requests error:', error);

    return res.status(500).json({
      status: 'error',
      message: 'Error fetching requests',
    });
  }
};

// POST /api/leave/apply
// Body: { leaveType, fromDate, toDate, isHalfDay, reason }
// Dates must use YYYY-MM-DD.
exports.applyLeave = async (req, res) => {
  try {
    const { leaveType, fromDate, toDate, reason } = req.body;

    const isHalfDay =
      req.body.isHalfDay === true ||
      req.body.isHalfDay === 'true';

    if (!['casual', 'sick', 'paid'].includes(leaveType)) {
      return res.status(400).json({
        status: 'error',
        message: 'Invalid leave type.',
      });
    }

    if (!reason || !String(reason).trim()) {
      return res.status(400).json({
        status: 'error',
        message: 'Reason is required.',
      });
    }

    const from = parseDay(fromDate);
    const to = parseDay(toDate || fromDate);

    if (!from || !to) {
      return res.status(400).json({
        status: 'error',
        message: 'Dates must be in YYYY-MM-DD format.',
      });
    }

    if (to.isBefore(from)) {
      return res.status(400).json({
        status: 'error',
        message: "'To' date cannot be before 'From' date.",
      });
    }

    if (from.isBefore(todayIST())) {
      return res.status(400).json({
        status: 'error',
        message: 'Leave cannot be applied for past dates.',
      });
    }

    let days;

    if (isHalfDay) {
      if (!from.isSame(to, 'day')) {
        return res.status(400).json({
          status: 'error',
          message: 'Half day leave must be for a single date.',
        });
      }

      if (isWeeklyOff(from)) {
        return res.status(400).json({
          status: 'error',
          message: 'Selected date is a weekly off.',
        });
      }

      days = 0.5;
    } else {
      days = countWorkingDays(from, to);

      if (days === 0) {
        return res.status(400).json({
          status: 'error',
          message: 'Selected dates fall entirely on weekly offs.',
        });
      }
    }

    if (await findOverlap(req.user.id, from, to)) {
      return res.status(409).json({
        status: 'error',
        message:
          'You already have a leave / C/O request overlapping these dates.',
      });
    }

    // Annual leave balance validation is intentionally disabled.
    const request = await LeaveRequest.create({
      employee: req.user.id,
      employeeId: req.user.employeeId,
      kind: 'leave',
      leaveType,
      fromDate: from.toDate(),
      toDate: to.toDate(),
      days,
      isHalfDay,
      reason: String(reason).trim(),
    });

    await notifyApprovers(req.user, request);

    await notifyEmailSafe({
      eventType: 'leave_applied',
      employeeName:
        req.user.name ||
        req.user.fullName ||
        req.user.username ||
        'Employee',
      employeeId: req.user.employeeId || 'N/A',
      leaveType,
      requestKind: request.kind,
      fromDate: request.fromDate,
      toDate: request.toDate,
      days,
      isHalfDay,
      reason: String(reason).trim(),
      status: request.status,
    });

    return res.status(201).json({
      status: 'success',
      message: 'Leave request submitted.',
      data: {
        request: serialize(request),
      },
    });
  } catch (error) {
    console.error('Apply leave error:', error);

    return res.status(500).json({
      status: 'error',
      message: 'Error submitting leave request',
    });
  }
};
/* Comp-Off endpoint
   POST /api/leave/comp-off
   Body: { mode: "earn" | "avail", date, reason }
   earn also takes: hours (1..hoursPerDay) OR isFullDay: true
*/

exports.requestCompOff = async (req, res) => {
  try {
    const { mode, date, reason, isFullDay } = req.body;

    if (!['earn', 'avail'].includes(mode)) {
      return res.status(400).json({
        status: 'error',
        message: "mode must be 'earn' or 'avail'.",
      });
    }

    if (!reason || !String(reason).trim()) {
      return res.status(400).json({
        status: 'error',
        message: 'Reason is required.',
      });
    }

    const day = parseDay(date);

    if (!day) {
      return res.status(400).json({
        status: 'error',
        message: 'Date must be in YYYY-MM-DD format.',
      });
    }

    const today = todayIST();
    let request;
    let hours; // earn only

    if (mode === 'earn') {
      if (day.isAfter(today)) {
        return res.status(400).json({
          status: 'error',
          message: 'Worked date cannot be in the future.',
        });
      }

      if (
        day.isBefore(
          today.clone().subtract(CONFIG.coEarnWindowDays, 'days')
        )
      ) {
        return res.status(400).json({
          status: 'error',
          message: `C/O must be claimed within ${CONFIG.coEarnWindowDays} days of the worked date.`,
        });
      }

      // No weekly-off / holiday / attendance verification — the approver decides.
      // Hours worked: a full day, or a whole number of hours (1..hoursPerDay).
      if (isFullDay === true || isFullDay === 'true') {
        hours = CONFIG.hoursPerDay;
      } else {
        hours = Number(req.body.hours);

        if (
          !Number.isInteger(hours) ||
          hours < 1 ||
          hours > CONFIG.hoursPerDay
        ) {
          return res.status(400).json({
            status: 'error',
            message: `Hours must be a whole number between 1 and ${CONFIG.hoursPerDay}, or select Full Day.`,
          });
        }
      }

      const duplicate = await LeaveRequest.findOne({
        employee: req.user.id,
        kind: 'co_earn',
        status: { $in: ['pending', 'approved'] },
        fromDate: day.toDate(),
      });

      if (duplicate) {
        return res.status(409).json({
          status: 'error',
          message: 'C/O already requested for this date.',
        });
      }

      request = await LeaveRequest.create({
        employee: req.user.id,
        employeeId: req.user.employeeId,
        kind: 'co_earn',
        fromDate: day.toDate(),
        toDate: day.toDate(),
        hours,
        days: hours / CONFIG.hoursPerDay,
        reason: String(reason).trim(),
      });
    } else {
      if (day.isBefore(today)) {
        return res.status(400).json({
          status: 'error',
          message: 'C/O day off must be today or a future date.',
        });
      }

      if (isWeeklyOff(day)) {
        return res.status(400).json({
          status: 'error',
          message: 'Selected date is already a weekly off.',
        });
      }

      if (await findOverlap(req.user.id, day, day)) {
        return res.status(409).json({
          status: 'error',
          message: 'You already have a leave / C/O request for this date.',
        });
      }

      const balance = await getBalanceData(req.user.id);

      if (balance.compOff.available < 1) {
        return res.status(400).json({
          status: 'error',
          message: 'You have no C/O balance available.',
        });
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

    await notifyEmailSafe({
      eventType:
        mode === 'earn'
          ? 'comp_off_earned_requested'
          : 'comp_off_day_off_requested',
      employeeName:
        req.user.name ||
        req.user.fullName ||
        req.user.username ||
        'Employee',
      employeeId: req.user.employeeId || 'N/A',
      requestKind: request.kind,
      label: labelFor(request),
      hours: request.hours,
      fromDate: request.fromDate,
      toDate: request.toDate,
      days: request.days,
      reason: request.reason,
      status: request.status,
    });

    return res.status(201).json({
      status: 'success',
      message: 'C/O request submitted.',
      data: {
        request: serialize(request),
      },
    });
  } catch (error) {
    console.error('Request comp-off error:', error);

    return res.status(500).json({
      status: 'error',
      message: 'Error submitting C/O request',
    });
  }
};

/* Cancel request
   PATCH /api/leave/requests/:id/cancel
*/

exports.cancelRequest = async (req, res) => {
  try {
    const request = await LeaveRequest.findOne({
      _id: req.params.id,
      employee: req.user.id,
    });

    if (!request) {
      return res.status(404).json({
        status: 'error',
        message: 'Request not found.',
      });
    }

    const cancellable =
      request.status === 'pending' ||
      (
        request.status === 'approved' &&
        request.kind !== 'co_earn' &&
        moment(request.fromDate)
          .tz(IST)
          .isAfter(todayIST())
      );

    if (!cancellable) {
      return res.status(400).json({
        status: 'error',
        message: 'This request can no longer be cancelled.',
      });
    }

    request.status = 'cancelled';
    await request.save();

    const employee = await User.findById(req.user.id).select(
      'name fullName username employeeId'
    );

    await notifyEmailSafe({
      eventType: 'request_cancelled',
      employeeName:
        employee?.name ||
        employee?.fullName ||
        employee?.username ||
        'Employee',
      employeeId:
        employee?.employeeId ||
        request.employeeId ||
        'N/A',
      requestKind: request.kind,
      leaveType: request.leaveType,
      fromDate: request.fromDate,
      toDate: request.toDate,
      days: request.days,
      isHalfDay: request.isHalfDay,
      label: labelFor(request),
      hours: request.hours,
      reason: request.reason,
      status: request.status,
    });

    return res.status(200).json({
      status: 'success',
      message: 'Request cancelled.',
      data: {
        request: serialize(request),
      },
    });
  } catch (error) {
    console.error('Cancel request error:', error);

    return res.status(500).json({
      status: 'error',
      message: 'Error cancelling request',
    });
  }
};

/* Admin cancel an APPROVED request
   PATCH /api/leave/requests/:id/cancel   (admin only)
*/
exports.adminCancelRequest = async (req, res) => {
  try {
    const note = (req.body?.note || '').trim();

    if (!note) {
      return res.status(400).json({
        status: 'error',
        message: 'A note is required to cancel an approved request.',
      });
    }

    // No `employee` filter: the admin can act on any employee's request
    const request = await LeaveRequest.findById(req.params.id);

    if (!request) {
      return res.status(404).json({
        status: 'error',
        message: 'Request not found.',
      });
    }

    if (request.status !== 'approved') {
      return res.status(400).json({
        status: 'error',
        message: 'Only approved requests can be cancelled from here.',
      });
    }

    request.status = 'cancelled';
    request.reviewNote = note;          // use the same field names as your review controller
    request.reviewedBy = req.user.id;
    request.reviewedAt = new Date();
    await request.save();

    const employee = await User.findById(request.employee).select(
      'name fullName username employeeId'
    );

    await notifyEmailSafe({
      eventType: 'request_cancelled',   // or a new 'request_cancelled_by_admin' so the employee gets the mail
      employeeName:
        employee?.name || employee?.fullName || employee?.username || 'Employee',
      employeeId: employee?.employeeId || request.employeeId || 'N/A',
      requestKind: request.kind,
      leaveType: request.leaveType,
      fromDate: request.fromDate,
      toDate: request.toDate,
      days: request.days,
      isHalfDay: request.isHalfDay,
      label: labelFor(request),
      hours: request.hours,
      reason: request.reason,
      status: request.status,
      note,
    });

    return res.status(200).json({
      status: 'success',
      message: 'Request cancelled.',
      data: { request: serialize(request) },
    });
  } catch (error) {
    console.error('Admin cancel request error:', error);
    return res.status(500).json({
      status: 'error',
      message: 'Error cancelling request',
    });
  }
};

/* Manager / admin endpoints */

// GET /api/leave/pending
exports.getPending = async (req, res) => {
  try {
    const filter = {
      status: 'pending',
    };

    if (req.user.role === 'manager') {
      filter.employee = {
        $in: await User.find({
          department: req.user.department,
        }).distinct('_id'),
      };
    }

    const rows = await LeaveRequest.find(filter)
      .sort({ createdAt: 1 })
      .populate('employee', 'name employeeId department');

    return res.status(200).json({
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

    return res.status(500).json({
      status: 'error',
      message: 'Error fetching pending requests',
    });
  }
};
// PATCH /api/leave/requests/:id/review
// Body: { action: "approve" | "reject", note }

exports.reviewRequest = async (req, res) => {
  try {
    const { action, note } = req.body;

    if (!['approve', 'reject'].includes(action)) {
      return res.status(400).json({
        status: 'error',
        message: "action must be 'approve' or 'reject'.",
      });
    }

    const request = await LeaveRequest.findById(req.params.id)
      .populate('employee', 'name employeeId department email');

    if (!request) {
      return res.status(404).json({
        status: 'error',
        message: 'Request not found.',
      });
    }

    if (request.status !== 'pending') {
      return res.status(400).json({
        status: 'error',
        message: `Request is already ${request.status}.`,
      });
    }

    // Keep the existing self-review policy unchanged.
    // To prevent self-approval, uncomment this block:
    //
    // if (request.employee._id.toString() === req.user.id.toString()) {
    //   return res.status(403).json({
    //     status: 'error',
    //     message: 'You cannot review your own request.',
    //   });
    // }

    if (
      req.user.role === 'manager' &&
      request.employee.department !== req.user.department
    ) {
      return res.status(403).json({
        status: 'error',
        message: 'This employee is not in your department.',
      });
    }

    request.status =
      action === 'approve' ? 'approved' : 'rejected';

    request.reviewedBy = req.user.id;
    request.reviewedAt = new Date();

    if (note) {
      request.reviewNote = String(note).trim();
    }

    if (action === 'approve' && request.kind === 'co_earn') {
      request.expiresAt = moment()
        .add(CONFIG.coExpiryDays, 'days')
        .toDate();
    }

    await request.save();

    await notifySafe({
      userId: request.employee._id,
      title: `Request ${request.status}`,
      body: `Your ${labelFor(request)} request was ${request.status}.${
        note ? ` Note: ${note}` : ''
      }`,
      type: 'leave_review',
      data: {
        requestId: request._id,
        status: request.status,
      },
    });

    // Email the employee who submitted the request.
    await notifyEmailSafe({
      eventType: 'request_reviewed',
      employeeName: request.employee?.name || 'Employee',
      employeeId:
        request.employee?.employeeId ||
        request.employeeId ||
        'N/A',
      requestKind: request.kind,
      leaveType: request.leaveType,
      fromDate: request.fromDate,
      toDate: request.toDate,
      days: request.days,
      isHalfDay: request.isHalfDay,
      reason: request.reason,
      status: request.status,
      label: labelFor(request),
      hours: request.hours,
      reviewNote: request.reviewNote || '',
      recipients: request.employee?.email
        ? [request.employee.email]
        : undefined,
    });

    return res.status(200).json({
      status: 'success',
      message: `Request ${request.status}.`,
      data: {
        request: serialize(request),
      },
    });
  } catch (error) {
    console.error('Review request error:', error);

    return res.status(500).json({
      status: 'error',
      message: 'Error reviewing request',
    });
  }
};

/* Get all requests
   GET /api/leave/all?status=&kind=&search=&page=&limit=
*/

const escapeRegex = (s) =>
  String(s).replace(/[.*+?^${}()|{}\[\]\\]/g, '\\$&');

exports.getAllRequests = async (req, res) => {
  try {
    const { status, kind, search } = req.query;

    const page = Math.max(
      parseInt(req.query.page, 10) || 1,
      1
    );

    const limit = Math.min(
      Math.max(parseInt(req.query.limit, 10) || 20, 1),
      100
    );

    // Base filter for request counts and result filtering.
    const base = {};

    if (kind && ['leave', 'co_earn', 'co_avail'].includes(kind)) {
      base.kind = kind;
    }

    const userFilter = {};

    if (req.user.role === 'manager') {
      userFilter.department = req.user.department;
    }

    if (search && String(search).trim()) {
      const rx = new RegExp(
        escapeRegex(String(search).trim()),
        'i'
      );

      userFilter.$or = [
        { name: rx },
        { employeeId: rx },
      ];
    }

    if (Object.keys(userFilter).length) {
      base.employee = {
        $in: await User.find(userFilter).distinct('_id'),
      };
    }

    const filter = { ...base };

    if (
      status &&
      ['pending', 'approved', 'rejected', 'cancelled'].includes(status)
    ) {
      filter.status = status;
    }

    const [rows, total, countRows] = await Promise.all([
      LeaveRequest.find(filter)
        .sort(
          filter.status === 'pending'
            ? { createdAt: 1 }
            : { createdAt: -1 }
        )
        .skip((page - 1) * limit)
        .limit(limit)
        .populate('employee', 'name employeeId department')
        .populate('reviewedBy', 'name'),

      LeaveRequest.countDocuments(filter),

      LeaveRequest.aggregate([
        { $match: base },
        {
          $group: {
            _id: '$status',
            n: { $sum: 1 },
          },
        },
      ]),
    ]);

    const counts = {
      pending: 0,
      approved: 0,
      rejected: 0,
      cancelled: 0,
    };

    countRows.forEach((c) => {
      counts[c._id] = c.n;
    });

    counts.all = Object.values(counts).reduce(
      (totalCount, count) => totalCount + count,
      0
    );

    return res.status(200).json({
      status: 'success',
      data: {
        requests: rows.map((r) => ({
          ...serialize(r),
          employee: r.employee,
          reviewedBy: r.reviewedBy?.name || null,
          reviewedAt: r.reviewedAt,
        })),
        counts,
        pagination: {
          total,
          page,
          limit,
          pages: Math.ceil(total / limit),
        },
      },
    });
  } catch (error) {
    console.error('Get all requests error:', error);

    return res.status(500).json({
      status: 'error',
      message: 'Error fetching leave requests',
    });
  }
};

/* Helpers for attendance.controller.js */

exports.getApprovedAbsence = getApprovedAbsence;
exports.labelFor = labelFor;