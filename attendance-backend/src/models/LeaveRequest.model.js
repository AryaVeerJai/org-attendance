// const mongoose = require('mongoose');

// /**
//  * One collection for everything that needs approval:
//  *  - kind 'leave'    -> a leave request (casual / sick / paid)
//  *  - kind 'co_earn'  -> "I worked on a weekly off / holiday, credit me a C/O"
//  *  - kind 'co_avail' -> "I want to use a C/O day off"
//  *
//  * Balances are NOT stored; they're derived from these rows (see leave.controller.js),
//  * so they can never drift out of sync.
//  */
// const leaveRequestSchema = new mongoose.Schema(
//   {
//     employee: {
//       type: mongoose.Schema.Types.ObjectId,
//       ref: 'User',
//       required: true,
//     },
//     employeeId: { type: String },

//     kind: {
//       type: String,
//       enum: ['leave', 'co_earn', 'co_avail'],
//       required: true,
//     },
//     leaveType: {
//       type: String,
//       enum: ['casual', 'sick', 'paid'],
//       // only for kind === 'leave'
//     },

//     // IST start-of-day Dates (same convention as Attendance.date)
//     fromDate: { type: Date, required: true },
//     toDate: { type: Date, required: true },
//     days: { type: Number, required: true, min: 0.5 },
//     isHalfDay: { type: Boolean, default: false },

//     reason: { type: String, required: true, trim: true, maxlength: 500 },

//     status: {
//       type: String,
//       enum: ['pending', 'approved', 'rejected', 'cancelled'],
//       default: 'pending',
//     },
//     reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
//     reviewedAt: { type: Date },
//     reviewNote: { type: String, trim: true, maxlength: 500 },

//     // co_earn only: set when approved; the C/O can't be used after this
//     expiresAt: { type: Date },
//   },
//   { timestamps: true }
// );

// leaveRequestSchema.index({ employee: 1, kind: 1, status: 1, fromDate: 1 });
// leaveRequestSchema.index({ status: 1, createdAt: 1 });

// module.exports = mongoose.model('LeaveRequest', leaveRequestSchema);



const mongoose = require('mongoose');

/**
 * One collection for everything that needs approval:
 *  - kind 'leave'    -> a leave request (casual / sick / paid)
 *  - kind 'co_earn'  -> "I worked on a weekly off / holiday, credit me a C/O"
 *  - kind 'co_avail' -> "I want to use a C/O day off"
 *
 * Balances are NOT stored; they're derived from these rows (see leave.controller.js),
 * so they can never drift out of sync.
 */
const leaveRequestSchema = new mongoose.Schema(
  {
    employee: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    employeeId: { type: String },

    kind: {
      type: String,
      enum: ['leave', 'co_earn', 'co_avail'],
      required: true,
    },
    leaveType: {
      type: String,
      enum: ['casual', 'sick', 'paid'],
      // only for kind === 'leave'
    },

    // IST start-of-day Dates (same convention as Attendance.date)
    fromDate: { type: Date, required: true },
    toDate: { type: Date, required: true },
    // Fractional for C/O earned by hours (hours / hoursPerDay), e.g. 0.125 = 1h of an 8h day
    days: { type: Number, required: true, min: 0.01 },
    // co_earn only: hours worked (full day = hoursPerDay)
    hours: { type: Number, min: 1 },
    isHalfDay: { type: Boolean, default: false },

    reason: { type: String, required: true, trim: true, maxlength: 500 },

    status: {
      type: String,
      enum: ['pending', 'approved', 'rejected', 'cancelled'],
      default: 'pending',
    },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    reviewedAt: { type: Date },
    reviewNote: { type: String, trim: true, maxlength: 500 },

    // co_earn only: set when approved; the C/O can't be used after this
    expiresAt: { type: Date },
  },
  { timestamps: true }
);

leaveRequestSchema.index({ employee: 1, kind: 1, status: 1, fromDate: 1 });
leaveRequestSchema.index({ status: 1, createdAt: 1 });

module.exports = mongoose.model('LeaveRequest', leaveRequestSchema);