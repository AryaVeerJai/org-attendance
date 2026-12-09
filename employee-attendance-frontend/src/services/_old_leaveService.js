// services/leaveService.js
// NOTE: endpoints and auth header are assumptions — adjust to match your backend
// and to how attendanceService.js already authenticates.

const apiUrl = import.meta.env.VITE_API_URL;

const authHeaders = () => {
  const user = JSON.parse(localStorage.getItem("userDataWattn") || "{}");
  return {
    "Content-Type": "application/json",
    ...(user?.token ? { Authorization: `Bearer ${user.token}` } : {}),
  };
};

const request = async (path, options = {}) => {
  const res = await fetch(`${apiUrl}${path}`, {
    ...options,
    headers: { ...authHeaders(), ...(options.headers || {}) },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.message || `Request failed (${res.status})`);
  }
  return data;
};

/** { leave: { casual, sick, paid }, compOff: { available, pending } } */
export const getLeaveBalance = () => request("/leave/balance");

/** payload: { leaveType, fromDate, toDate, isHalfDay, reason } */
export const applyLeave = (payload) =>
  request("/leave/apply", { method: "POST", body: JSON.stringify(payload) });

/**
 * payload:
 *  mode: "earn"  -> { mode, date (worked day), reason }
 *  mode: "avail" -> { mode, date (day off wanted), reason }
 */
export const requestCompOff = (payload) =>
  request("/comp-off/request", { method: "POST", body: JSON.stringify(payload) });

/** Recent leave + C/O requests, newest first. Each: { id, kind, label, from, to, status } */
export const getMyRequests = (limit = 5) =>
  request(`/leave/requests?limit=${limit}`);
