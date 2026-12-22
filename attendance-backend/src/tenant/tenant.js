// Connects this app to the Organisation Management panel, which writes the
// "tenant_settings" collection in this organisation's database.
const mongoose = require('mongoose');

const collection = () => mongoose.connection.db.collection('tenant_settings');
const settings = () => collection().findOne({ _id: 'global' });

// The management panel deactivates users by listing them here
const blocked = () => mongoose.connection.db.collection('tenant_blocked');
const isBlocked = async (id) => Boolean(await blocked().findOne({ _id: String(id) }));
// Users who take up a place: everyone who is not deactivated
const activeUsers = async () => mongoose.connection.db.collection('users').countDocuments({
  _id: { $nin: (await blocked().find().toArray()).map((b) => new mongoose.Types.ObjectId(b._id)) },
});

// createOrUpdate(admin, passwordChanged, settings) is specific to each app
async function syncOnce(createOrUpdate) {
  const [global, admin, applied] = await Promise.all(
    ['global', 'admin', 'applied'].map((id) => collection().findOne({ _id: id })));
  if (!global || !admin) return; // running without the management panel
  const passwordChanged = Boolean(applied) && applied.passwordHash !== admin.passwordHash;
  await createOrUpdate(admin, passwordChanged, global);
  await collection().updateOne({ _id: 'applied' }, { $set: { passwordHash: admin.passwordHash } }, { upsert: true });
}

async function startTenantSync(createOrUpdate) {
  await mongoose.connection.asPromise();
  await syncOnce(createOrUpdate);
  await collection().updateOne({ _id: 'app' }, { $set: { userControl: true } }, { upsert: true });
  setInterval(() => syncOnce(createOrUpdate).catch((e) => console.error('Tenant sync failed:', e.message)), 30000).unref();
}

// Stops more users being added than the panel allows. One request at a time,
// so two requests cannot both take the last place.
let queue = Promise.resolve();
const seatLimit = (needed = () => 1) => async (req, res, next) => {
  const previous = queue;
  let release;
  queue = new Promise((resolve) => { release = resolve; });
  await previous;
  if (res.destroyed) return release();
  res.once('close', release);
  try {
    const s = await settings();
    const extra = needed(req);
    if (extra && s?.maxUsers && (await activeUsers()) + extra > s.maxUsers) {
      return res.status(403).json({ status: 'error', success: false, message: `User limit of ${s.maxUsers} reached` });
    }
    next();
  } catch (error) { next(error); }
};

module.exports = { startTenantSync, seatLimit, isBlocked };
