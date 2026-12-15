const Counter = require("../models/Counter.model");

exports.getNextEmployeeId = async () => {
  const counter = await Counter.findOneAndUpdate(
    { _id: "employeeId" },
    { $inc: { seq: 1 } },
    {
      new: true,
      runValidators: true,
    }
  );

  if (!counter) {
    throw new Error(
      "Employee ID counter is not initialized. Complete initial setup first."
    );
  }

  return `${counter.prefix || ""}${counter.seq}`;
};