const { seatLimit } = require('./tenant');

exports.oneSeat = seatLimit();
exports.importSeats = seatLimit((req) => (Array.isArray(req.body.employees) ? req.body.employees.length : 0));
