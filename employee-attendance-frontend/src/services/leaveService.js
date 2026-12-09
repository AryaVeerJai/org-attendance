// services/leaveService.js
// Matches attendanceService.js conventions: `${apiUrl}api/...`, token from
// localStorage "token", x-device-id header. Backend replies { status, data }.

const request = async (path, options = {}) => {
  const apiUrl = import.meta.env.VITE_API_URL;
  const token = localStorage.getItem("token");

  const response = await fetch(`${apiUrl}api/leave${path}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      "x-device-id": "WEB_APP",
      ...(options.headers || {}),
    },
  });

  const text = await response.text();
  const body = text ? JSON.parse(text) : null;

  if (!response.ok) {
    throw new Error(body?.message || `Request failed (${response.status})`);
  }
  return body?.data ?? {};
};

/** -> { leave: { casual, sick, paid }, compOff: { available, pending } } */
export const getLeaveBalance = () => request("/balance");

/** payload: { leaveType, fromDate, toDate, isHalfDay, reason }  (dates "YYYY-MM-DD") */
export const applyLeave = (payload) =>
  request("/apply", { method: "POST", body: JSON.stringify(payload) });

/** payload: { mode: "earn" | "avail", date: "YYYY-MM-DD", reason } */
export const requestCompOff = (payload) =>
  request("/comp-off", { method: "POST", body: JSON.stringify(payload) });

/** -> { requests: [{ id, kind, label, from, to, days, status }] }, newest first */
export const getMyRequests = (limit = 5) => request(`/requests?limit=${limit}`);

export const cancelRequest = (id) =>
  request(`/requests/${id}/cancel`, { method: "PATCH" });

/* Manager / admin */
export const getPendingRequests = () => request("/pending");

/** action: "approve" | "reject" */
export const reviewRequest = (id, action, note = "") =>
  request(`/requests/${id}/review`, {
    method: "PATCH",
    body: JSON.stringify({ action, note }),
  });
