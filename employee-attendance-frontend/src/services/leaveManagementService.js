// services/leaveManagementService.js  (ADMIN DASHBOARD)
// ASSUMPTION: same conventions as the web attendanceService
// (`${VITE_API_URL}api/...`, Bearer token from localStorage "token").
// If employeeService.js in the admin app authenticates differently, change `request` only.

const request = async (path, options = {}) => {
  const apiUrl = import.meta.env.VITE_API_URL;
  const token = localStorage.getItem("token");

  const response = await fetch(`${apiUrl}api/leave${path}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
  });

  const text = await response.text();
  let body = null;
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    /* non-JSON error page */
  }

  if (!response.ok) {
    throw new Error(body?.message || `Request failed (${response.status})`);
  }
  return body?.data ?? {};
};

/**
 * params: { status, kind, search, page, limit }  (all optional)
 * -> { requests, counts: { all, pending, approved, rejected, cancelled }, pagination }
 */
export const getAllLeaveRequests = (params = {}) => {
  const qs = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== "") qs.set(k, v);
  });
  const q = qs.toString();
  return request(`/all${q ? `?${q}` : ""}`);
};

/** action: "approve" | "reject" */
export const reviewLeaveRequest = (id, action, note = "") =>
  request(`/requests/${id}/review`, {
    method: "PATCH",
    body: JSON.stringify({ action, note }),
  });

export const cancelLeaveRequest = (id, note = "") =>
  request(`/admin/requests/${id}/cancel`, {
    method: "PATCH",
    body: JSON.stringify({ note }),
  });
