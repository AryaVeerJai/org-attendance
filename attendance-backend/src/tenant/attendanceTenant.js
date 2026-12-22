const User = require('../models/User.model');
const Organisation = require('../models/Organisation.model');
const Counter = require('../models/Counter.model');
const { startTenantSync } = require('./tenant');

async function createOrUpdate(admin, passwordChanged, settings) {
  await Organisation.updateOne(
    { installationKey: 'primary' },
    {
      $set: { name: settings.name, ...(settings.logoUrl && { logo: settings.logoUrl }) },
      $setOnInsert: { email: admin.email, timezone: 'Asia/Kolkata' },
    },
    { upsert: true },
  );
  await Counter.updateOne({ _id: 'employeeId' }, { $setOnInsert: { seq: 1, prefix: '' } }, { upsert: true });

  const email = admin.email.toLowerCase();
  if (!(await User.collection.findOne({ email }))) {
    // insertOne keeps the already hashed password (no save hooks)
    const doc = new User({
      employeeId: '1', name: admin.name, email, password: admin.passwordHash,
      department: 'Administration', position: 'Administrator',
      role: 'super_admin', status: 'active',
    });
    await doc.validate();
    await User.collection.insertOne(doc.toObject());
  } else if (passwordChanged) {
    await User.collection.updateOne({ email }, { $set: { password: admin.passwordHash, passwordChangedAt: new Date() } });
  }
}

module.exports = async () => {
  await Promise.all([User.init(), Organisation.init(), Counter.init()]);
  await startTenantSync(createOrUpdate);
};
