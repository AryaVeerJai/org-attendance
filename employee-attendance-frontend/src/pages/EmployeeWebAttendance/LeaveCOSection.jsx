import { useCallback, useEffect, useState } from "react";
import moment from "moment";
import "../../styles/leaveCO.css";
import {
  getLeaveBalance,
  applyLeave,
  requestCompOff,
  getMyRequests,
  cancelRequest,
} from "../../services/leaveService";

const FMT = "YYYY-MM-DD";
const today = () => moment().format(FMT);

const LEAVE_TYPES = [
  { value: "casual", label: "Casual" },
  { value: "sick", label: "Sick" },
  { value: "paid", label: "Paid" },
];

// hours: "1".."7" or "full" (full day). Only used when mode === "earn".
const HOUR_OPTIONS = ["1", "2", "3", "4", "5", "6", "7", "full"];

const emptyLeave = () => ({
  leaveType: "casual",
  fromDate: today(),
  toDate: today(),
  isHalfDay: false,
  reason: "",
});
const emptyCO = () => ({ mode: "earn", date: today(), hours: "full", reason: "" });

// Working days only (Sundays excluded) — must match backend CONFIG.weeklyOffDays
const countWorkingDays = (from, to) => {
  let n = 0;
  const d = moment(from, FMT);
  const end = moment(to, FMT);
  while (d.isSameOrBefore(end, "day")) {
    if (d.day() !== 0) n += 1;
    d.add(1, "day");
  }
  return n;
};

// Convert decimal C/O days into days and hours (8 hours = 1 day)
const formatCompOff = (available) => {
  if (available == null || !Number.isFinite(Number(available))) {
    return "";
  }

  const totalHours = Math.round(Number(available) * 8);
  const days = Math.floor(totalHours / 8);
  const hours = totalHours % 8;

  if (days === 0 && hours === 0) return "0 Days";
  if (days === 0) return `${hours} ${hours === 1 ? "Hour" : "Hours"}`;
  if (hours === 0) return `${days} ${days === 1 ? "Day" : "Days"}`;

  return `${days} ${days === 1 ? "Day" : "Days"} ${hours} ${
    hours === 1 ? "Hour" : "Hours"
  }`;
};

const Segmented = ({ options, value, onChange }) => (
  <div className="lc-segment">
    {options.map((o) => (
      <button
        key={o.value}
        type="button"
        className={`lc-segment-btn ${value === o.value ? "active" : ""}`}
        onClick={() => onChange(o.value)}
      >
        {o.label}
      </button>
    ))}
  </div>
);

const LeaveCOSection = ({ onSubmitted }) => {
  const [balance, setBalance] = useState(null);
  const [requests, setRequests] = useState([]);
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState("leave"); // "leave" | "co"
  const [leaveForm, setLeaveForm] = useState(emptyLeave());
  const [coForm, setCoForm] = useState(emptyCO());
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState("");

  const load = useCallback(async () => {
    try {
      const [b, r] = await Promise.all([getLeaveBalance(), getMyRequests(5)]);
      setBalance(b);
      setRequests(r?.requests || []);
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
    setLeaveForm(emptyLeave());
    setCoForm(emptyCO());
    setOpen(true);
  };

  const closeModal = () => {
    if (!submitting) setOpen(false);
  };

  const leaveDays = leaveForm.isHalfDay
    ? 0.5
    : countWorkingDays(leaveForm.fromDate, leaveForm.toDate);
  const coAvailable = balance?.compOff?.available ?? 0;

  /* ---------- validation (backend re-checks everything) ---------- */

  const validateLeave = () => {
    if (!leaveForm.reason.trim()) return "Please enter a reason.";
    if (moment(leaveForm.toDate, FMT).isBefore(moment(leaveForm.fromDate, FMT)))
      return "'To' date cannot be before 'From' date.";
    if (leaveForm.isHalfDay && leaveForm.fromDate !== leaveForm.toDate)
      return "Half day leave must be for a single date.";
    if (leaveDays <= 0) return "Selected dates fall entirely on weekly offs.";
    const available = balance?.leave?.[leaveForm.leaveType];
    if (available != null && leaveDays > available)
      return `Insufficient balance. You have ${available} day(s) of ${leaveForm.leaveType} leave.`;
    return "";
  };

  const validateCO = () => {
    if (!coForm.reason.trim()) return "Please enter a reason.";
    if (coForm.mode === "earn" && moment(coForm.date, FMT).isAfter(today(), "day"))
      return "Worked date cannot be in the future.";
    if (coForm.mode === "avail") {
      if (moment(coForm.date, FMT).isBefore(today(), "day"))
        return "C/O day off must be today or a future date.";
      if (coAvailable < 1) return "You have no C/O balance available.";
    }
    return "";
  };

  /* ---------- submit ---------- */

  const handleSubmit = async (e) => {
    e?.preventDefault();
    const err = tab === "leave" ? validateLeave() : validateCO();
    if (err) {
      setFormError(err);
      return;
    }
    setFormError("");
    setSubmitting(true);
    try {
      if (tab === "leave") {
        await applyLeave({ ...leaveForm, reason: leaveForm.reason.trim() });
      } else {
        const payload = {
          mode: coForm.mode,
          date: coForm.date,
          reason: coForm.reason.trim(),
        };
        if (coForm.mode === "earn") {
          if (coForm.hours === "full") payload.isFullDay = true;
          else payload.hours = Number(coForm.hours);
        }
        await requestCompOff(payload);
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

  const confirmCancel = async (item) => {
    if (!window.confirm(`Cancel this ${item.label} request?`)) return;
    try {
      await cancelRequest(item.id);
      await load();
      onSubmitted?.();
    } catch (error) {
      alert(error.message || "Could not cancel request");
    }
  };

  /* ---------- UI ---------- */
  console.log("balance", balance)

  const balanceItems = [
    { key: "casual", label: "Casual", value: balance?.leave?.casual },
    { key: "sick", label: "Sick", value: balance?.leave?.sick },
    { key: "paid", label: "Paid", value: balance?.leave?.paid },
    { key: "co", label: "C/O", value: balance?.compOff?.available, accent: true },
  ];

  return (
    <div style={{ marginInline: "10px"}} className="lc-wrap">
      <h5 className="lc-section-title">Leave &amp; C/O</h5>

      {/* <div className="lc-balance-row">
        {balanceItems.map((b) => (
          <div key={b.key} className={`lc-balance-item ${b.accent ? "accent" : ""}`}>
            <span className="lc-balance-value">{b.value ?? "--"}</span>
            <span className="lc-balance-label">{b.label}</span>
          </div>
        ))}
      </div> */}

      {/* <div className="lc-action-row">
        <button type="button" className="lc-action-btn" onClick={() => openModal("leave")}>
          <span className="lc-action-icon">🌴</span>
          Apply Leave
        </button>
        <button type="button" className="lc-action-btn" onClick={() => openModal("co")}>
          <span className="lc-action-icon">🔁</span>
          C/O {balance?.compOff?.available != null ? `(${balance.compOff.available})` : ""}
        </button>
      </div> */}

      <div className="lc-action-row">
        <button
          type="button"
          className="lc-action-btn"
          onClick={() => openModal("leave")}
        >
          <span className="lc-action-icon">🌴</span>
          Apply Leave
        </button>

        <button
          type="button"
          className="lc-action-btn"
          onClick={() => openModal("co")}
        >
          <span className="lc-action-icon">🔁</span>
          C/O{" "}
          {balance?.compOff?.available != null
          ? `(${formatCompOff(balance.compOff.available)})`
          : ""}
        </button>
      </div>

      {requests.length > 0 && (
        <div className="lc-card lc-recent">
          <h6 className="lc-recent-title">Recent Requests</h6>
          {requests.map((r) => (
            <div key={r.id} className="lc-recent-row">
              <div className="lc-recent-main">
                <p className="lc-recent-label">{r.label}</p>
                <p className="lc-recent-date">
                  {moment(r.from).format("DD MMM")}
                  {r.to && !moment(r.to).isSame(r.from, "day")
                    ? ` – ${moment(r.to).format("DD MMM")}`
                    : ""}
                </p>
              </div>
              <span className={`lc-badge lc-badge-${r.status}`}>{r.status}</span>
              {r.status === "pending" && (
                <button
                  type="button"
                  className="lc-cancel-x"
                  title="Cancel request"
                  aria-label="Cancel request"
                  onClick={() => confirmCancel(r)}
                >
                  ✕
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {open && (
        <div className="lc-overlay" onClick={closeModal}>
          <form className="lc-sheet" onClick={(e) => e.stopPropagation()} onSubmit={handleSubmit}>
            <div className="lc-sheet-header">
              <h5>{tab === "leave" ? "Apply Leave" : "Compensatory Off"}</h5>
              <button
                type="button"
                className="lc-close"
                aria-label="Close"
                onClick={closeModal}
              >
                ✕
              </button>
            </div>

            <Segmented
              options={[
                { value: "leave", label: "Leave" },
                { value: "co", label: `C/O ${balance?.compOff?.available != null ? ` (${formatCompOff(balance.compOff.available)})` : ""}` },
              ]}
              value={tab}
              onChange={(v) => {
                setTab(v);
                setFormError("");
              }}
            />

            <div className="lc-sheet-body">
              {tab === "leave" ? (
                <>
                  <label className="lc-label">Leave type</label>
                  <Segmented
                    options={LEAVE_TYPES.map((t) => ({
                      ...t,
                      label:
                        balance?.leave?.[t.value] != null
                          ? `${t.label} (${balance.leave[t.value]})`
                          : t.label,
                    }))}
                    value={leaveForm.leaveType}
                    onChange={(v) => setLeaveForm({ ...leaveForm, leaveType: v })}
                  />

                  <div className="lc-switch-row">
                    <span>Half day</span>
                    <label className="lc-switch">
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
                      <span className="lc-switch-track" />
                    </label>
                  </div>

                  <div className="lc-date-row">
                    <div>
                      <label className="lc-label">From</label>
                      <input
                        className="lc-input"
                        type="date"
                        min={today()}
                        value={leaveForm.fromDate}
                        onChange={(e) =>
                          setLeaveForm({
                            ...leaveForm,
                            fromDate: e.target.value,
                            toDate:
                              leaveForm.isHalfDay ||
                              moment(leaveForm.toDate, FMT).isBefore(moment(e.target.value, FMT))
                                ? e.target.value
                                : leaveForm.toDate,
                          })
                        }
                      />
                    </div>
                    <div>
                      <label className="lc-label">To</label>
                      <input
                        className="lc-input"
                        type="date"
                        min={leaveForm.fromDate}
                        disabled={leaveForm.isHalfDay}
                        value={leaveForm.toDate}
                        onChange={(e) => setLeaveForm({ ...leaveForm, toDate: e.target.value })}
                      />
                    </div>
                  </div>
                  <p className="lc-hint">
                    Total: {Math.max(leaveDays, 0)} working day{leaveDays === 1 ? "" : "s"} (Sundays
                    excluded)
                  </p>

                  <label className="lc-label">Reason</label>
                  <textarea
                    className="lc-input lc-textarea"
                    placeholder="Reason for leave..."
                    value={leaveForm.reason}
                    onChange={(e) => setLeaveForm({ ...leaveForm, reason: e.target.value })}
                    maxLength={500}
                  />
                </>
              ) : (
                <>
                  <label className="lc-label">Request type</label>
                  <Segmented
                    options={[
                      { value: "earn", label: "Earn C/O" },
                      { value: "avail", label: "Avail C/O" },
                    ]}
                    value={coForm.mode}
                    onChange={(v) => setCoForm({ ...coForm, mode: v, date: today() })}
                  />
                  <p className="lc-hint">
                    {coForm.mode === "earn"
                      ? "Worked extra? Pick the date and how many hours (or a full day)."
                      // : `Take a day off using your C/O balance (${coAvailable} day(s) available).`}
                      : `Take a day off using your C/O balance (${formatCompOff(coAvailable)} available).`}
                  </p>

                  <div className="lc-date-row single">
                    <div>
                      <label className="lc-label">
                        {coForm.mode === "earn" ? "Date worked" : "Date to take off"}
                      </label>
                      <input
                        className="lc-input"
                        type="date"
                        {...(coForm.mode === "earn" ? { max: today() } : { min: today() })}
                        value={coForm.date}
                        onChange={(e) => setCoForm({ ...coForm, date: e.target.value })}
                      />
                    </div>
                  </div>

                  {coForm.mode === "earn" && (
                    <>
                      <label className="lc-label">Hours worked</label>
                      <div className="lc-chips">
                        {HOUR_OPTIONS.map((h) => (
                          <button
                            key={h}
                            type="button"
                            className={`lc-chip ${coForm.hours === h ? "active" : ""}`}
                            onClick={() => setCoForm({ ...coForm, hours: h })}
                          >
                            {h === "full" ? "Full day" : `${h}h`}
                          </button>
                        ))}
                      </div>
                    </>
                  )}

                  <label className="lc-label">Reason</label>
                  <textarea
                    className="lc-input lc-textarea"
                    placeholder={
                      coForm.mode === "earn" ? "What did you work on?" : "Reason for taking C/O..."
                    }
                    value={coForm.reason}
                    onChange={(e) => setCoForm({ ...coForm, reason: e.target.value })}
                    maxLength={500}
                  />
                </>
              )}

              {formError && <p className="lc-error">{formError}</p>}

              <div className="lc-footer">
                <button
                  type="button"
                  className="lc-footer-btn lc-cancel-btn"
                  onClick={closeModal}
                  disabled={submitting}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="lc-footer-btn lc-submit-btn"
                  disabled={submitting}
                >
                  {submitting ? "Submitting..." : "Submit"}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

export default LeaveCOSection;