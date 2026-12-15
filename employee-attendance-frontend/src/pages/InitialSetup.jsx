
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

import {
  getSetupStatus,
  initializeOrganisation,
} from "../services/setupService";

import "../styles/initialSetup.css";

const InitialSetup = () => {
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [logoPreview, setLogoPreview] = useState(null);

  const [form, setForm] = useState({
    organisationName: "",
    organisationEmail: "",
    organisationPhone: "",
    website: "",

    street: "",
    city: "",
    state: "",
    country: "India",
    postalCode: "",
    timezone: "Asia/Kolkata",

    // Optional employee ID prefix
    employeeIdPrefix: "",

    // Super Admin details
    name: "",
    email: "",
    password: "",
    confirmPassword: "",
    phone: "",
    department: "Administration",
    position: "System Administrator",
  });

  const [logo, setLogo] = useState(null);

  // Generate Employee ID preview
  const employeeIdPrefix = form.employeeIdPrefix.trim();

  const employeeIdPreview = [
    `${employeeIdPrefix}1`,
    `${employeeIdPrefix}2`,
    `${employeeIdPrefix}3`,
  ];

  // Check initial setup status
  useEffect(() => {
    let mounted = true;

    const checkSetup = async () => {
      try {
        const response = await getSetupStatus();
        const status = response.data;

        if (!mounted) return;

        if (status.inconsistent) {
          setError(
            "Installation data is inconsistent. Please contact your system administrator for recovery."
          );

          setLoading(false);
          return;
        }

        if (!status.setupRequired) {
          navigate("/", { replace: true });
          return;
        }

        setLoading(false);
      } catch (err) {
        if (mounted) {
          setError(
            err.message || "Unable to check installation status."
          );

          setLoading(false);
        }
      }
    };

    checkSetup();

    return () => {
      mounted = false;
    };
  }, [navigate]);

  // Handle form inputs
  const handleChange = (e) => {
    const { name, value } = e.target;

    setForm((prev) => ({
      ...prev,
      [name]: value,
    }));

    if (error) {
      setError("");
    }
  };

  // Handle logo selection
  const handleLogoChange = (e) => {
    const file = e.target.files?.[0];

    if (!file) return;

    if (
      !["image/png", "image/jpeg", "image/webp"].includes(file.type)
    ) {
      setError("Please select a PNG, JPG or WebP logo.");
      e.target.value = "";
      return;
    }

    if (file.size > 2 * 1024 * 1024) {
      setError("Logo size must not exceed 2 MB.");
      e.target.value = "";
      return;
    }

    setError("");
    setLogo(file);

    const previewUrl = URL.createObjectURL(file);
    setLogoPreview(previewUrl);
  };

  // Remove logo preview URL when changed or component unmounts
  useEffect(() => {
    return () => {
      if (logoPreview) {
        URL.revokeObjectURL(logoPreview);
      }
    };
  }, [logoPreview]);

  // Remove selected logo
  const handleRemoveLogo = () => {
    setLogo(null);
    setLogoPreview(null);

    const input = document.getElementById("organisation-logo");

    if (input) {
      input.value = "";
    }
  };

  // Submit initial setup
  const handleSubmit = async (e) => {
    e.preventDefault();

    if (submitting) return;

    setError("");

    // Validate passwords
    if (form.password !== form.confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    if (form.password.length < 8) {
      setError("Password must contain at least 8 characters.");
      return;
    }

    // Validate prefix length
    if (form.employeeIdPrefix.trim().length > 20) {
      setError("Employee ID prefix cannot exceed 20 characters.");
      return;
    }

    setSubmitting(true);

    try {
      const formData = new FormData();

      Object.entries(form).forEach(([key, value]) => {
        if (key !== "confirmPassword") {
          formData.append(
            key,
            typeof value === "string" ? value.trim() : value
          );
        }
      });

      // Attach organisation logo
      if (logo) {
        formData.append("logo", logo);
      }

      // Initialize organisation
      const response = await initializeOrganisation(formData);

      // Store authentication details
      localStorage.setItem("token", response.token);

      localStorage.setItem(
        "userData",
        JSON.stringify(response.data.user)
      );

      // Navigate to dashboard
      navigate("/dashboard", { replace: true });

    } catch (err) {
      setError(
        err.message || "Unable to complete initial setup."
      );
    } finally {
      setSubmitting(false);
    }
  };

  // Loading screen
  if (loading) {
    return (
      <div className="setup-loading">
        Checking installation...
      </div>
    );
  }

  return (
    <div className="initial-setup-container">

      {/* SIDEBAR */}

      <div className="setup-sidebar">

        <div className="setup-brand">
          <div className="setup-brand-icon">A</div>
          <span>Attendance Management</span>
        </div>

        <div className="setup-welcome">

          <span className="setup-tag">
            FIRST TIME SETUP
          </span>

          <h1>Welcome aboard!</h1>

          <p>
            Let's configure your organisation and create
            your administrator account to get started.
          </p>

        </div>

        <div className="setup-sidebar-footer">
          Secure Organisation Configuration
        </div>

      </div>

      {/* MAIN CONTENT */}

      <div className="setup-content">

        <div className="setup-form-wrapper">

          <div className="setup-heading">

            <h2>Configure Your Organisation</h2>

            <p>
              Complete the information below to initialize
              your attendance management system.
            </p>

          </div>

          {/* ERROR MESSAGE */}

          {error && (
            <div className="setup-error">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit}>

            {/* ORGANISATION DETAILS */}

            <div className="setup-section">

              <div className="setup-section-heading">

                <span>01</span>

                <div>
                  <h3>Organisation Details</h3>

                  <p>
                    Basic information about your organisation.
                  </p>
                </div>

              </div>

              {/* LOGO UPLOAD */}

              <div className="setup-logo-upload">

                <div className="setup-logo-preview">

                  {logoPreview ? (
                    <img
                      src={logoPreview}
                      alt="Organisation logo"
                    />
                  ) : (
                    <span>LOGO</span>
                  )}

                </div>

                <div>

                  <label htmlFor="organisation-logo">
                    Upload Organisation Logo
                  </label>

                  <p>
                    PNG, JPG or WebP. Maximum 2 MB.
                  </p>

                  <input
                    id="organisation-logo"
                    type="file"
                    accept=".png,.jpg,.jpeg,.webp"
                    onChange={handleLogoChange}
                  />

                  {logo && (
                    <button
                      type="button"
                      className="remove-logo"
                      onClick={handleRemoveLogo}
                    >
                      Remove logo
                    </button>
                  )}

                </div>

              </div>

              <div className="setup-grid">

                {/* ORGANISATION NAME */}

                <div className="setup-field full-width">

                  <label>Organisation Name *</label>

                  <input
                    name="organisationName"
                    value={form.organisationName}
                    onChange={handleChange}
                    placeholder="Enter organisation name"
                    required
                  />

                </div>

                {/* OFFICIAL EMAIL */}

                <div className="setup-field">

                  <label>Official Email *</label>

                  <input
                    type="email"
                    name="organisationEmail"
                    value={form.organisationEmail}
                    onChange={handleChange}
                    placeholder="info@company.com"
                    required
                  />

                </div>

                {/* ORGANISATION PHONE */}

                <div className="setup-field">

                  <label>Phone Number</label>

                  <input
                    name="organisationPhone"
                    value={form.organisationPhone}
                    onChange={handleChange}
                    placeholder="Enter phone number"
                  />

                </div>

                {/* WEBSITE */}

                <div className="setup-field full-width">

                  <label>Website</label>

                  <input
                    name="website"
                    value={form.website}
                    onChange={handleChange}
                    placeholder="https://www.example.com"
                  />

                </div>

                {/* STREET */}

                <div className="setup-field full-width">

                  <label>Street Address</label>

                  <input
                    name="street"
                    value={form.street}
                    onChange={handleChange}
                    placeholder="Office address"
                  />

                </div>

                {/* CITY */}

                <div className="setup-field">

                  <label>City</label>

                  <input
                    name="city"
                    value={form.city}
                    onChange={handleChange}
                  />

                </div>

                {/* STATE */}

                <div className="setup-field">

                  <label>State</label>

                  <input
                    name="state"
                    value={form.state}
                    onChange={handleChange}
                  />

                </div>

                {/* COUNTRY */}

                <div className="setup-field">

                  <label>Country</label>

                  <input
                    name="country"
                    value={form.country}
                    onChange={handleChange}
                  />

                </div>

                {/* POSTAL CODE */}

                <div className="setup-field">

                  <label>Postal Code</label>

                  <input
                    name="postalCode"
                    value={form.postalCode}
                    onChange={handleChange}
                  />

                </div>

                {/* TIMEZONE */}

                <div className="setup-field full-width">

                  <label>Timezone</label>

                  <select
                    name="timezone"
                    value={form.timezone}
                    onChange={handleChange}
                  >

                    <option value="Asia/Kolkata">
                      India Standard Time (Asia/Kolkata)
                    </option>

                    <option value="Asia/Dubai">
                      Gulf Standard Time (Asia/Dubai)
                    </option>

                    <option value="Europe/London">
                      London (Europe/London)
                    </option>

                    <option value="America/New_York">
                      Eastern Time (America/New_York)
                    </option>

                    <option value="UTC">
                      UTC
                    </option>

                  </select>

                </div>

              </div>

            </div>

            {/* ADMINISTRATOR ACCOUNT */}

            <div className="setup-section">

              <div className="setup-section-heading">

                <span>02</span>

                <div>

                  <h3>Administrator Account</h3>

                  <p>
                    Create the first Super Administrator.
                  </p>

                </div>

              </div>

              <div className="setup-grid">

                {/* EMPLOYEE ID PREFIX */}

                <div className="setup-field full-width">

                  <label>Employee ID Prefix (Optional)</label>

                  <input
                    type="text"
                    name="employeeIdPrefix"
                    value={form.employeeIdPrefix}
                    onChange={handleChange}
                    placeholder="e.g. ADMIN, EMP, WATTN-"
                    maxLength={20}
                  />

                  <small className="setup-field-hint">
                    Leave blank to generate numeric Employee IDs.
                    This prefix will be used for all employees.
                  </small>

                  {/* EMPLOYEE ID PREVIEW */}

                  <div className="employee-id-preview">

                    <strong>Employee ID Preview:</strong>

                    {employeeIdPreview.map((id) => (
                      <span key={id}>
                        {id}
                      </span>
                    ))}

                  </div>

                </div>

                {/* FULL NAME */}

                <div className="setup-field">

                  <label>Full Name *</label>

                  <input
                    name="name"
                    value={form.name}
                    onChange={handleChange}
                    placeholder="Administrator name"
                    required
                  />

                </div>

                {/* EMAIL */}

                <div className="setup-field">

                  <label>Email Address *</label>

                  <input
                    type="email"
                    name="email"
                    value={form.email}
                    onChange={handleChange}
                    placeholder="admin@company.com"
                    required
                  />

                </div>

                {/* MOBILE */}

                <div className="setup-field">

                  <label>Mobile Number</label>

                  <input
                    name="phone"
                    value={form.phone}
                    onChange={handleChange}
                  />

                </div>

                {/* DEPARTMENT */}

                <div className="setup-field">

                  <label>Department *</label>

                  <input
                    name="department"
                    value={form.department}
                    onChange={handleChange}
                    required
                  />

                </div>

                {/* DESIGNATION */}

                <div className="setup-field">

                  <label>Designation *</label>

                  <input
                    name="position"
                    value={form.position}
                    onChange={handleChange}
                    required
                  />

                </div>

                {/* PASSWORD */}

                <div className="setup-field">

                  <label>Password *</label>

                  <input
                    type="password"
                    name="password"
                    value={form.password}
                    onChange={handleChange}
                    minLength={8}
                    autoComplete="new-password"
                    required
                  />

                </div>

                {/* CONFIRM PASSWORD */}

                <div className="setup-field">

                  <label>Confirm Password *</label>

                  <input
                    type="password"
                    name="confirmPassword"
                    value={form.confirmPassword}
                    onChange={handleChange}
                    minLength={8}
                    autoComplete="new-password"
                    required
                  />

                </div>

              </div>

              {/* ADMIN NOTICE */}

              <div className="setup-admin-notice">

                <strong>Super Administrator</strong>

                <p>
                  This account will receive full access to
                  organisation settings, employees and attendance
                  management.
                </p>

              </div>

            </div>

            {/* SUBMIT */}

            <button
              type="submit"
              className="setup-submit"
              disabled={submitting}
            >

              {submitting
                ? "Initializing Organisation..."
                : "Complete Initial Setup"}

            </button>

            <p className="setup-bottom-note">
              Your organisation and administrator account
              will be securely initialized.
            </p>

          </form>

        </div>

      </div>

    </div>
  );
};

export default InitialSetup;
