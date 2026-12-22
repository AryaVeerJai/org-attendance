const Counter = require('../models/Counter.model');

exports.getNextEmployeeId = async () => {
  const counter = await Counter.findOneAndUpdate(
    { _id: 'employeeId' },
    { $inc: { seq: 1 } },
    {
      new: true,
      upsert: true,
      setDefaultsOnInsert: true,
    }
  );

  return String(counter.seq);
};