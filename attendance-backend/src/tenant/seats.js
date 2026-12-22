const User = require('../models/User.model');
const { seatLimit } = require('./tenant');

// Counted on the collection so that model query filters cannot hide anyone
const activeUsers = () => User.collection.countDocuments({ status: 'active', active: { $ne: false } });

exports.oneSeat = seatLimit(activeUsers);
exports.importSeats = seatLimit(activeUsers, (req) => (Array.isArray(req.body.employees) ? req.body.employees.length : 0));
const reactivate = seatLimit(activeUsers);
exports.reactivationSeat = async (req, res, next) => {
  try {
    if (req.body.status !== 'active' && req.body.active !== true) return next();
    const user = await User.collection.findOne({ _id: new User.base.Types.ObjectId(req.params.id) });
    if (!user || (user.status === 'active' && user.active !== false)) return next();
    return reactivate(req, res, next);
  } catch (error) { next(error); }
};
