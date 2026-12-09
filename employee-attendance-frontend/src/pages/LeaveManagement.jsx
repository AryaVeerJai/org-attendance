import { useCallback, useEffect, useState } from "react";
import moment from "moment";
// import {
//   getAllLeaveRequests,
//   reviewLeaveRequest,
// } from "../services/leaveManagementService";
import {
  getAllLeaveRequests,
  reviewLeaveRequest,
  cancelLeaveRequest,
} from "../services/leaveManagementService";
import "../styles/employee.css";
import "../styles/leaveManagement.css";

const STATUS_TABS = [
  { value: "pending", label: "Pending" },
  { value: "approved", label: "Approved" },
  { value: "rejected", label: "Rejected" },
  { value: "cancelled", label: "Cancelled" },
  { value: "", label: "All" },
];

const KIND_OPTIONS = [
  { value: "", label: "All types" },
  { value: "leave", label: "Leave" },
  { value: "co_earn", label: "C/O Earned" },
  { value: "co_avail", label: "C/O Day Off" },
];

const PAGE_SIZE = 15;

const formatRange = (from, to) => {
  const f = moment(from);
  const t = moment(to);
  if (f.isSame(t, "day")) return f.format("DD MMM YYYY");
  return `${f.format("DD MMM")} – ${t.format("DD MMM YYYY")}`;
};

// Keep in sync with CONFIG.hoursPerDay in leave.controller.js
const HOURS_PER_DAY = 8;

// C/O earned by hours shows "2 hrs" / "Full day"; everything else shows days.
const formatDuration = (r) => {
  if (r.kind === "co_earn" && r.hours) {
    return r.hours >= HOURS_PER_DAY
      ? "Full day"
      : `${r.hours} hr${r.hours === 1 ? "" : "s"}`;
  }
  return `${r.days} day${r.days === 1 ? "" : "s"}`;
};

const LeaveManagement = () => {
  const [status, setStatus] = useState("pending");
  const [kind, setKind] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  const [requests, setRequests] = useState([]);
  const [counts, setCounts] = useState({});
  const [pagination, setPagination] = useState({ total: 0, pages: 1 });

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // review dialog: { request, action } | null
  const [review, setReview] = useState(null);
  const [note, setNote] = useState("");
  const [reviewing, setReviewing] = useState(false);
  const [reviewError, setReviewError] = useState("");

  /* debounce the search box */
  useEffect(() => {
    const t = setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 350);
    return () => clearTimeout(t);
  }, [searchInput]);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await getAllLeaveRequests({
        status,
        kind,
        search,
        page,
        limit: PAGE_SIZE,
      });
      setRequests(data.requests || []);
      setCounts(data.counts || {});
      setPagination(data.pagination || { total: 0, pages: 1 });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [status, kind, search, page]);

  useEffect(() => {
    load();
  }, [load]);

  /* ---------- review ---------- */

  const openReview = (request, action) => {
    setReview({ request, action });
    setNote("");
    setReviewError("");
  };

  const closeReview = () => {
    if (!reviewing) setReview(null);
  };

  const ACTION_LABELS = {
    approve: { title: "Approve", done: "approved", confirm: "Confirm approve" },
    reject: { title: "Reject", done: "rejected", confirm: "Confirm reject" },
    cancel: { title: "Cancel", done: "cancelled", confirm: "Confirm cancel" },
  };

  const submitReview = async () => {
    const { request, action } = review;

    if ((action === "reject" || action === "cancel") && !note.trim()) {
      setReviewError(
        `Please add a note explaining the ${action === "cancel" ? "cancellation" : "rejection"}.`
      );
      return;
    }
    setReviewing(true);
    setReviewError("");
    try {
      if (action === "cancel") {
        await cancelLeaveRequest(request.id, note.trim());
      } else {
        await reviewLeaveRequest(request.id, action, note.trim());
      }
      setReview(null);
      setSuccess(
        `Request ${ACTION_LABELS[action].done} for ${request.employee?.name || "employee"}.`
      );
      setTimeout(() => setSuccess(""), 4000);
      await load();
    } catch (err) {
      setReviewError(err.message);
    } finally {
      setReviewing(false);
    }
  };

  // const submitReview = async () => {
  //   if (review.action === "reject" && !note.trim()) {
  //     setReviewError("Please add a note explaining the rejection.");
  //     return;
  //   }
  //   setReviewing(true);
  //   setReviewError("");
  //   try {
  //     await reviewLeaveRequest(review.request.id, review.action, note.trim());
  //     setReview(null);
  //     setSuccess(
  //       `Request ${review.action === "approve" ? "approved" : "rejected"} for ${
  //         review.request.employee?.name || "employee"
  //       }.`
  //     );
  //     setTimeout(() => setSuccess(""), 4000);
  //     await load();
  //   } catch (err) {
  //     setReviewError(err.message);
  //   } finally {
  //     setReviewing(false);
  //   }
  // };

  /* ---------- UI ---------- */

  const changeStatus = (v) => {
    setStatus(v);
    setPage(1);
  };

  return (
    <div className="employee-page lm-page">
      <h1 style={{ marginTop: 0 }}>Leave Management</h1>

      {error && <p className="error">{error}</p>}
      {success && <p className="success">{success}</p>}

      <div className="lm-tabs">
        {STATUS_TABS.map((t) => {
          const key = t.value || "all";
          return (
            <button
              key={key}
              type="button"
              className={`lm-tab ${status === t.value ? "active" : ""}`}
              onClick={() => changeStatus(t.value)}
            >
              {t.label}
              <span className="lm-count">{counts[key] ?? 0}</span>
            </button>
          );
        })}
      </div>

      <div className="lm-filters">
        <input
          type="search"
          placeholder="Search by employee name or ID..."
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
        />
        <select
          value={kind}
          onChange={(e) => {
            setKind(e.target.value);
            setPage(1);
          }}
        >
          {KIND_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        <button type="button" className="lm-btn" onClick={load} disabled={loading}>
          {loading ? "Loading..." : "Refresh"}
        </button>
      </div>

      <div className="lm-table-wrap">
        <table className="lm-table">
          <thead>
            <tr>
              <th>Employee</th>
              <th>Request</th>
              <th>Dates</th>
              <th>Duration</th>
              <th>Reason</th>
              <th>Applied</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {requests.length === 0 && (
              <tr>
                <td colSpan={8} className="lm-empty">
                  {loading ? "Loading requests..." : "No requests found."}
                </td>
              </tr>
            )}

            {requests.map((r) => (
              <tr key={r.id}>
                <td>
                  <div className="lm-emp-name">{r.employee?.name || "—"}</div>
                  <div className="lm-sub">
                    {r.employee?.employeeId}
                    {r.employee?.department ? ` · ${r.employee.department}` : ""}
                  </div>
                </td>
                <td>{r.label}</td>
                <td>{formatRange(r.from, r.to)}</td>
                <td>{formatDuration(r)}</td>
                <td className="lm-reason" title={r.reason}>
                  {r.reason}
                </td>
                <td>{moment(r.createdAt).format("DD MMM, hh:mm A")}</td>
                <td>
                  <span className={`lm-badge lm-badge-${r.status}`}>{r.status}</span>
                  {/* {r.status !== "pending" && r.reviewedBy && (
                    <div className="lm-sub">by {r.reviewedBy}</div>
                  )}
                  {r.reviewNote && (
                    <div className="lm-sub" title={r.reviewNote}>
                      “{r.reviewNote}”
                    </div>
                  )} */}
                </td>
                <td>
                  {r.status === "pending" ? (
                    <div className="lm-actions">
                      <button
                        type="button"
                        className="lm-btn lm-approve"
                        onClick={() => openReview(r, "approve")}
                      >
                        Approve
                      </button>
                      <button
                        type="button"
                        className="lm-btn lm-reject"
                        onClick={() => openReview(r, "reject")}
                      >
                        Reject
                      </button>
                    </div>
                  ) : r.status === "approved" ? (
                    <div className="lm-actions">
                      <button type="button" className="lm-btn lm-reject" onClick={() => openReview(r, "cancel")}>
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <span className="lm-sub">—</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {pagination.pages > 1 && (
        <div className="lm-pagination">
          <button
            type="button"
            className="lm-btn"
            disabled={page <= 1 || loading}
            onClick={() => setPage((p) => p - 1)}
          >
            ← Prev
          </button>
          <span>
            Page {page} of {pagination.pages} · {pagination.total} requests
          </span>
          <button
            type="button"
            className="lm-btn"
            disabled={page >= pagination.pages || loading}
            onClick={() => setPage((p) => p + 1)}
          >
            Next →
          </button>
        </div>
      )}

      {review && (
        <div className="lm-overlay" onClick={closeReview}>
          <div className="lm-modal" onClick={(e) => e.stopPropagation()}>
            <h3 style={{ marginTop: 0 }}>{ACTION_LABELS[review.action].title} request</h3>
            {/* <h3 style={{ marginTop: 0 }}>
              {review.action === "approve" ? "Approve" : "Reject"} request
            </h3> */}
            <p className="lm-summary">
              <strong>{review.request.employee?.name}</strong> — {review.request.label}
              <br />
              {formatRange(review.request.from, review.request.to)} (
              {formatDuration(review.request)})
              <br />
              <em>“{review.request.reason}”</em>
            </p>

            <label>Note {review.action === "approve" ? "(optional)" : "(required)"}</label>
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={
                review.action === "reject"
                  ? "Reason for rejection..."
                  : review.action === "cancel"
                    ? "Reason for cancelling this approved request..."
                    : "Add a note for the employee..."
              }
              maxLength={500}
            />
            {/* <label>
              Note {review.action === "reject" ? "(required)" : "(optional)"}
            </label> */}
            {/* <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={
                review.action === "reject" ? "Reason for rejection..." : "Add a note for the employee..."
              }
              maxLength={500}
            /> */}

            {reviewError && <p className="error">{reviewError}</p>}

            <div className="lm-modal-footer">
              <button type="button" className="lm-btn" onClick={closeReview} disabled={reviewing}>
                Cancel
              </button>
              <button
                type="button"
                className={`lm-btn ${review.action === "approve" ? "lm-approve" : "lm-reject"}`}
                onClick={submitReview}
                disabled={reviewing}
              >
                {reviewing ? "Saving..." : ACTION_LABELS[review.action].confirm}
              </button>
              {/* <button
                type="button"
                className={`lm-btn ${review.action === "approve" ? "lm-approve" : "lm-reject"}`}
                onClick={submitReview}
                disabled={reviewing}
              >
                {reviewing
                  ? "Saving..."
                  : review.action === "approve"
                  ? "Confirm approve"
                  : "Confirm reject"}
              </button> */}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default LeaveManagement;