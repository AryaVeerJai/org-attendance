import { useEffect, useState, useCallback } from "react";
import moment from "moment";
import "../../styles/leaveCO.css";
import {
  getLeaveBalance,
  applyLeave,
  requestCompOff,
  getMyRequests,
} from "../../services/leaveService";

const TODAY = moment().format("YYYY-MM-DD");

const LEAVE_TYPES = [
  { value: "casual", label: "Casual Leave" },
  { value: "sick", label: "Sick Leave" },
  { value: "paid", label: "Paid Leave" },
];

const emptyLeave = {
  leaveType: "casual",
  fromDate: TODAY,
  toDate: TODAY,
  isHalfDay: false,
  reason: "",
};

const emptyCO = { mode: "earn", date: TODAY, reason: "" };

const LeaveCOSection = ({ onSubmitted }) => {
  const [balance, setBalance] = useState(null);
  const [requests, setRequests] = useState([]);
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState("leave"); // "leave" | "co"
  const [leaveForm, setLeaveForm] = useState(emptyLeave);
  const [coForm, setCoForm] = useState(emptyCO);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState("");

  const load = useCallback(async () => {
    try {
      const [b, r] = await Promise.all([getLeaveBalance(), getMyRequests(5)]);
      setBalance(b);
      setRequests(r?.requests || r || []);
    } catch (err) {
      console.error("Leave data fetch error:", err);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const openModal = (which) => {
    setTab(which);
    setFormError("");
    setLeaveForm(emptyLeave);
    setCoForm(emptyCO);
    setOpen(true);
  };

  const closeModal = () => {
    if (!submitting) setOpen(false);
  };

  /* ---------- derived ---------- */

  const leaveDays = leaveForm.isHalfDay
    ? 0.5
    : moment(leaveForm.toDate).diff(moment(leaveForm.fromDate), "days") + 1;

  const coAvailable = balance?.compOff?.available ?? 0;

  /* ---------- validation ---------- */

  const validateLeave = () => {
    if (!leaveForm.reason.trim()) return "Please enter a reason.";
    if (moment(leaveForm.toDate).isBefore(leaveForm.fromDate))
      return "'To' date cannot be before 'From' date.";
    if (leaveForm.isHalfDay && leaveForm.fromDate !== leaveForm.toDate)
      return "Half day leave must be for a single date.";
    const available = balance?.leave?.[leaveForm.leaveType];
    if (available != null && leaveDays > available)
      return `Insufficient balance. You have ${available} day(s) of ${leaveForm.leaveType} leave.`;
    return "";
  };

  const validateCO = () => {
    if (!coForm.reason.trim()) return "Please enter a reason.";
    if (coForm.mode === "earn" && moment(coForm.date).isAfter(TODAY))
      return "Worked date cannot be in the future.";
    if (coForm.mode === "avail") {
      if (moment(coForm.date).isBefore(TODAY))
        return "C/O to avail must be today or a future date.";
      if (coAvailable < 1) return "You have no C/O balance available.";
    }
    return "";
  };

  /* ---------- submit ---------- */

  const handleSubmit = async (e) => {
    e.preventDefault();
    const err = tab === "leave" ? validateLeave() : validateCO();
    if (err) {
      setFormError(err);
      return;
    }
    setFormError("");
    setSubmitting(true);
    try {
      if (tab === "leave") {
        await applyLeave({ ...leaveForm, reason: leaveForm.reason.trim(), days: leaveDays });
      } else {
        await requestCompOff({ ...coForm, reason: coForm.reason.trim() });
      }
      setOpen(false);
      alert(tab === "leave" ? "Leave request submitted!" : "C/O request submitted!");
      await load();
      onSubmitted?.();
    } catch (error) {
      setFormError(error.message || "Something went wrong. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  /* ---------- UI ---------- */

  return (
    <div className="lc-wrap">
      {/* <div className="lc-balance">
        <div className="lc-balance-item">
          <span>{balance?.leave?.casual ?? "--"}</span>
          <small>Casual</small>
        </div>
        <div className="lc-balance-item">
          <span>{balance?.leave?.sick ?? "--"}</span>
          <small>Sick</small>
        </div>
        <div className="lc-balance-item">
          <span>{balance?.leave?.paid ?? "--"}</span>
          <small>Paid</small>
        </div>
        <div className="lc-balance-item lc-balance-co">
          <span>{balance?.compOff?.available ?? "--"}</span>
          <small>C/O</small>
        </div>
      </div> */}

      <div style={{paddingInline: "10px"}} className="lc-actions">
        <button className="wa-link-btn" onClick={() => openModal("leave")}>
          🌴 Apply Leave
        </button>
        <button className="wa-link-btn" onClick={() => openModal("co")}>
          🔁 Compensatory Off (C/O)
        </button>
      </div>

      {requests.length > 0 && (
        <div className="wa-card lc-recent">
          <h5>Recent Requests</h5>
          {requests.map((r) => (
            <div key={r.id} className="lc-recent-row">
              <div>
                <p className="lc-recent-title">{r.label}</p>
                <p className="lc-recent-date">
                  {moment(r.from).format("DD MMM")}
                  {r.to && r.to !== r.from ? ` – ${moment(r.to).format("DD MMM")}` : ""}
                </p>
              </div>
              <span className={`lc-badge lc-badge-${(r.status || "pending").toLowerCase()}`}>
                {r.status || "Pending"}
              </span>
            </div>
          ))}
        </div>
      )}

      {open && (
        <div className="lc-overlay" onClick={closeModal}>
          <div className="lc-modal" onClick={(e) => e.stopPropagation()}>
            <div className="lc-tabs">
              <button
                type="button"
                className={tab === "leave" ? "active" : ""}
                onClick={() => { setTab("leave"); setFormError(""); }}
              >
                Leave
              </button>
              <button
                type="button"
                className={tab === "co" ? "active" : ""}
                onClick={() => { setTab("co"); setFormError(""); }}
              >
                C/O
              </button>
            </div>

            <form onSubmit={handleSubmit}>
              {tab === "leave" ? (
                <>
                  <label>Leave type</label>
                  <select
                    value={leaveForm.leaveType}
                    onChange={(e) => setLeaveForm({ ...leaveForm, leaveType: e.target.value })}
                  >
                    {LEAVE_TYPES.map((t) => (
                      <option key={t.value} value={t.value}>
                        {t.label}
                        {balance?.leave?.[t.value] != null ? ` (${balance.leave[t.value]} left)` : ""}
                      </option>
                    ))}
                  </select>

                  <label className="lc-check">
                    <input
                      type="checkbox"
                      checked={leaveForm.isHalfDay}
                      onChange={(e) =>
                        setLeaveForm({
                          ...leaveForm,
                          isHalfDay: e.target.checked,
                          toDate: e.target.checked ? leaveForm.fromDate : leaveForm.toDate,
                        })
                      }
                    />
                    Half day
                  </label>

                  <div className="lc-row">
                    <div>
                      <label>From</label>
                      <input
                        type="date"
                        min={TODAY}
                        value={leaveForm.fromDate}
                        onChange={(e) =>
                          setLeaveForm({
                            ...leaveForm,
                            fromDate: e.target.value,
                            toDate:
                              leaveForm.isHalfDay || moment(leaveForm.toDate).isBefore(e.target.value)
                                ? e.target.value
                                : leaveForm.toDate,
                          })
                        }
                      />
                    </div>
                    <div>
                      <label>To</label>
                      <input
                        type="date"
                        min={leaveForm.fromDate}
                        disabled={leaveForm.isHalfDay}
                        value={leaveForm.toDate}
                        onChange={(e) => setLeaveForm({ ...leaveForm, toDate: e.target.value })}
                      />
                    </div>
                  </div>
                  <p className="lc-hint">
                    Total: {leaveDays > 0 ? leaveDays : 0} day{leaveDays === 1 ? "" : "s"}
                  </p>

                  <label>Reason</label>
                  <textarea
                    value={leaveForm.reason}
                    onChange={(e) => setLeaveForm({ ...leaveForm, reason: e.target.value })}
                    placeholder="Reason for leave..."
                  />
                </>
              ) : (
                <>
                  <label>Request type</label>
                  <select
                    value={coForm.mode}
                    onChange={(e) => setCoForm({ ...coForm, mode: e.target.value, date: TODAY })}
                  >
                    <option value="earn">Earn C/O (I worked on a holiday / weekly off)</option>
                    <option value="avail">Avail C/O (take a day off)</option>
                  </select>

                  <label>{coForm.mode === "earn" ? "Date worked" : "Date to take off"}</label>
                  <input
                    type="date"
                    {...(coForm.mode === "earn" ? { max: TODAY } : { min: TODAY })}
                    value={coForm.date}
                    onChange={(e) => setCoForm({ ...coForm, date: e.target.value })}
                  />
                  {coForm.mode === "avail" && (
                    <p className="lc-hint">C/O balance available: {coAvailable}</p>
                  )}

                  <label>Reason</label>
                  <textarea
                    value={coForm.reason}
                    onChange={(e) => setCoForm({ ...coForm, reason: e.target.value })}
                    placeholder={
                      coForm.mode === "earn"
                        ? "What did you work on?"
                        : "Reason for taking C/O..."
                    }
                  />
                </>
              )}

              {formError && <p className="lc-error">{formError}</p>}

              <div className="lc-footer">
                <button type="button" className="wa-btn" onClick={closeModal} disabled={submitting}>
                  Cancel
                </button>
                <button type="submit" className="wa-btn wa-btn-success" disabled={submitting}>
                  {submitting ? "Submitting..." : "Submit"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default LeaveCOSection;
