import { useMemo, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  ShieldAlert,
  UserPlus,
} from "lucide-react";
import { Badge, Button, Card } from "../components/design-system";
import { INDIAN_STATES, STATE_DISTRICTS } from "../data/indianRegions";
import { registerUser, type RegisterResponse, type UserRole } from "../services/api";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MOBILE_PATTERN = /^\+?[0-9]{10,15}$/;

interface FieldErrors {
  fullName?: string;
  email?: string;
  mobileNumber?: string;
  state?: string;
  district?: string;
  password?: string;
  confirmPassword?: string;
  termsAccepted?: string;
}

const ROLE_OPTIONS: Array<{
  value: UserRole;
  title: string;
  subtitle: string;
  restricted: boolean;
}> = [
  {
    value: "citizen",
    title: "Citizen",
    subtitle: "Inspect parcel coordinates, boundary history, and land telemetry.",
    restricted: false,
  },
  {
    value: "revenue_officer",
    title: "Revenue Officer",
    subtitle: "Survey & mutation verification (requires Administrator approval).",
    restricted: true,
  },
  {
    value: "administrator",
    title: "Administrator",
    subtitle: "District governance & officer verification (requires authorization).",
    restricted: true,
  },
];

function evaluatePasswordRules(password: string) {
  return [
    { label: "8+ characters", ok: password.length >= 8 },
    { label: "Uppercase letter", ok: /[A-Z]/.test(password) },
    { label: "Lowercase letter", ok: /[a-z]/.test(password) },
    { label: "Number", ok: /[0-9]/.test(password) },
    { label: "Special character", ok: /[^A-Za-z0-9]/.test(password) },
  ];
}

export function RegisterPage() {
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [mobileNumber, setMobileNumber] = useState("");
  const [stateName, setStateName] = useState("Karnataka");
  const [district, setDistrict] = useState(STATE_DISTRICTS["Karnataka"][0]);
  const [accountType, setAccountType] = useState<UserRole>("citizen");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [termsAccepted, setTermsAccepted] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [registeredResult, setRegisteredResult] = useState<RegisterResponse | null>(null);

  const districts = useMemo(
    () => STATE_DISTRICTS[stateName] ?? [],
    [stateName]
  );

  const passwordRules = useMemo(() => evaluatePasswordRules(password), [password]);
  const passwordScore = passwordRules.filter((r) => r.ok).length;

  const handleStateChange = (nextState: string) => {
    setStateName(nextState);
    const nextDistricts = STATE_DISTRICTS[nextState] ?? [];
    setDistrict(nextDistricts[0] ?? "");
  };

  const validate = (): boolean => {
    const errors: FieldErrors = {};
    if (fullName.trim().length < 2) {
      errors.fullName = "Full name must be at least 2 characters.";
    }
    if (!EMAIL_PATTERN.test(email.trim())) {
      errors.email = "Enter a valid email address.";
    }
    const cleanMobile = mobileNumber.replace(/[\s\-()]/g, "");
    if (!MOBILE_PATTERN.test(cleanMobile)) {
      errors.mobileNumber = "Enter a valid 10–15 digit mobile number.";
    }
    if (!stateName) {
      errors.state = "Select a state.";
    }
    if (!district) {
      errors.district = "Select a district.";
    }
    if (passwordScore < 5) {
      errors.password = "Password must satisfy all 5 security requirements.";
    }
    if (confirmPassword !== password) {
      errors.confirmPassword = "Passwords do not match.";
    }
    if (!termsAccepted) {
      errors.termsAccepted = "You must accept the LandTrace AI Terms and Governance Policy.";
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!validate()) return;

    setSubmitting(true);
    try {
      const response = await registerUser({
        full_name: fullName.trim(),
        email: email.trim().toLowerCase(),
        mobile_number: mobileNumber.replace(/[\s\-()]/g, ""),
        password,
        confirm_password: confirmPassword,
        state: stateName,
        district,
        account_type: accountType,
        terms_accepted: termsAccepted,
      });
      setRegisteredResult(response);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Registration failed.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="lt-shell">
      <header className="lt-topbar">
        <div className="lt-topbar-inner">
          <Link to="/" className="lt-btn lt-btn--ghost lt-btn--sm">
            <ArrowLeft size={14} />
            Back to Portal
          </Link>
          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            <Badge variant="gold">ACCOUNT ONBOARDING</Badge>
            <Link to="/login" className="lt-btn lt-btn--secondary lt-btn--sm">
              Sign In
            </Link>
          </div>
        </div>
      </header>

      <main className="lt-container" style={{ maxWidth: "860px" }}>
        <Card
          eyebrow="SOVEREIGN IDENTITY REGISTRATION"
          title="Register for LandTrace AI"
          description="Provision your geospatial account with jurisdiction binding and role verification."
        >
          {registeredResult ? (
            <div style={{ display: "grid", gap: "18px" }}>
              <div className="lt-alert lt-alert--success" role="status">
                <CheckCircle2 size={18} style={{ flexShrink: 0, marginTop: "2px" }} />
                <div>
                  <strong style={{ display: "block", marginBottom: "4px" }}>
                    Registration Complete
                  </strong>
                  <span>{registeredResult.message}</span>
                </div>
              </div>

              <div
                style={{
                  padding: "16px",
                  borderRadius: "10px",
                  background: "var(--lt-bg-canvas)",
                  border: "1px solid var(--lt-border-subtle)",
                  display: "grid",
                  gap: "8px",
                  fontSize: "13.5px",
                }}
              >
                <div>
                  <span style={{ color: "var(--lt-text-muted)" }}>Account Email: </span>
                  <span className="lt-mono">{registeredResult.user.email}</span>
                </div>
                <div>
                  <span style={{ color: "var(--lt-text-muted)" }}>Assigned Active Role: </span>
                  <Badge variant="emerald">{registeredResult.user.role.toUpperCase()}</Badge>
                </div>
                <div>
                  <span style={{ color: "var(--lt-text-muted)" }}>Verification Status: </span>
                  <Badge
                    variant={
                      registeredResult.user.verification_status === "verified" ? "emerald" : "amber"
                    }
                  >
                    {registeredResult.user.verification_status.replace("_", " ").toUpperCase()}
                  </Badge>
                </div>
              </div>

              <div style={{ display: "flex", gap: "12px", flexWrap: "wrap" }}>
                <Link to="/login" className="lt-btn lt-btn--primary">
                  Proceed to Sign In
                </Link>
                <Link to="/" className="lt-btn lt-btn--secondary">
                  Return to Home
                </Link>
              </div>
            </div>
          ) : (
            <form onSubmit={(e) => void handleSubmit(e)} noValidate style={{ display: "grid", gap: "18px" }}>
              {formError ? (
                <div className="lt-alert lt-alert--error" role="alert">
                  <AlertCircle size={16} style={{ flexShrink: 0, marginTop: "2px" }} />
                  <span>{formError}</span>
                </div>
              ) : null}

              <div className="lt-grid-2">
                <div>
                  <label className="lt-label" htmlFor="reg-fullname">
                    Full Name
                  </label>
                  <input
                    id="reg-fullname"
                    type="text"
                    autoComplete="name"
                    className={`lt-input ${fieldErrors.fullName ? "lt-input--error" : ""}`}
                    placeholder="e.g. Ananya Deshmukh"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                  />
                  {fieldErrors.fullName ? (
                    <div className="lt-field-error">{fieldErrors.fullName}</div>
                  ) : null}
                </div>

                <div>
                  <label className="lt-label" htmlFor="reg-email">
                    Email Address
                  </label>
                  <input
                    id="reg-email"
                    type="email"
                    autoComplete="email"
                    className={`lt-input ${fieldErrors.email ? "lt-input--error" : ""}`}
                    placeholder="name@domain.gov.in"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                  {fieldErrors.email ? (
                    <div className="lt-field-error">{fieldErrors.email}</div>
                  ) : null}
                </div>
              </div>

              <div className="lt-grid-3">
                <div>
                  <label className="lt-label" htmlFor="reg-mobile">
                    Mobile Number
                  </label>
                  <input
                    id="reg-mobile"
                    type="tel"
                    autoComplete="tel"
                    className={`lt-input lt-mono ${fieldErrors.mobileNumber ? "lt-input--error" : ""}`}
                    placeholder="+919876543210"
                    value={mobileNumber}
                    onChange={(e) => setMobileNumber(e.target.value)}
                  />
                  {fieldErrors.mobileNumber ? (
                    <div className="lt-field-error">{fieldErrors.mobileNumber}</div>
                  ) : null}
                </div>

                <div>
                  <label className="lt-label" htmlFor="reg-state">
                    State / UT
                  </label>
                  <select
                    id="reg-state"
                    className={`lt-select ${fieldErrors.state ? "lt-input--error" : ""}`}
                    value={stateName}
                    onChange={(e) => handleStateChange(e.target.value)}
                  >
                    {INDIAN_STATES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                  {fieldErrors.state ? (
                    <div className="lt-field-error">{fieldErrors.state}</div>
                  ) : null}
                </div>

                <div>
                  <label className="lt-label" htmlFor="reg-district">
                    District
                  </label>
                  <select
                    id="reg-district"
                    className={`lt-select ${fieldErrors.district ? "lt-input--error" : ""}`}
                    value={district}
                    onChange={(e) => setDistrict(e.target.value)}
                  >
                    {districts.map((dist) => (
                      <option key={dist} value={dist}>
                        {dist}
                      </option>
                    ))}
                  </select>
                  {fieldErrors.district ? (
                    <div className="lt-field-error">{fieldErrors.district}</div>
                  ) : null}
                </div>
              </div>

              {/* Account Type Selection */}
              <div>
                <span className="lt-label">Account Type</span>
                <div className="lt-grid-3" style={{ gap: "12px" }}>
                  {ROLE_OPTIONS.map((option) => {
                    const selected = accountType === option.value;
                    return (
                      <button
                        key={option.value}
                        type="button"
                        className={`lt-role-card ${selected ? "is-selected" : ""}`}
                        onClick={() => setAccountType(option.value)}
                        aria-pressed={selected}
                      >
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px" }}>
                          <strong style={{ fontSize: "14px", color: "var(--lt-text-primary)" }}>
                            {option.title}
                          </strong>
                          {option.restricted ? (
                            <Badge variant="gold">VERIFIED</Badge>
                          ) : (
                            <Badge variant="emerald">INSTANT</Badge>
                          )}
                        </div>
                        <p style={{ fontSize: "12px", color: "var(--lt-text-secondary)", marginTop: "6px" }}>
                          {option.subtitle}
                        </p>
                      </button>
                    );
                  })}
                </div>

                {accountType !== "citizen" ? (
                  <div className="lt-alert lt-alert--gold" style={{ marginTop: "10px" }}>
                    <ShieldAlert size={16} style={{ flexShrink: 0, marginTop: "2px" }} />
                    <span>
                      <strong>Governance Notice:</strong> Public self-registration does not grant
                      Revenue Officer or Administrator permissions automatically. Your account will be
                      created with <strong>Citizen</strong> privileges and placed in{" "}
                      <strong>Pending Verification</strong> until approved by an Administrator.
                    </span>
                  </div>
                ) : null}
              </div>

              <div className="lt-grid-2">
                <div>
                  <label className="lt-label" htmlFor="reg-password">
                    Password
                  </label>
                  <div className="lt-input-group">
                    <input
                      id="reg-password"
                      type={showPassword ? "text" : "password"}
                      autoComplete="new-password"
                      className={`lt-input lt-input-with-icon ${
                        fieldErrors.password ? "lt-input--error" : ""
                      }`}
                      placeholder="Create a strong password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                    />
                    <button
                      type="button"
                      className="lt-input-action"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? "Hide password" : "Show password"}
                    >
                      {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                  {fieldErrors.password ? (
                    <div className="lt-field-error">{fieldErrors.password}</div>
                  ) : null}
                </div>

                <div>
                  <label className="lt-label" htmlFor="reg-confirm-password">
                    Confirm Password
                  </label>
                  <div className="lt-input-group">
                    <input
                      id="reg-confirm-password"
                      type={showConfirmPassword ? "text" : "password"}
                      autoComplete="new-password"
                      className={`lt-input lt-input-with-icon ${
                        fieldErrors.confirmPassword ? "lt-input--error" : ""
                      }`}
                      placeholder="Re-enter password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                    />
                    <button
                      type="button"
                      className="lt-input-action"
                      onClick={() => setShowConfirmPassword((prev) => !prev)}
                      aria-label={showConfirmPassword ? "Hide confirm password" : "Show confirm password"}
                    >
                      {showConfirmPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                  {fieldErrors.confirmPassword ? (
                    <div className="lt-field-error">{fieldErrors.confirmPassword}</div>
                  ) : null}
                </div>
              </div>

              {/* Password rules meter */}
              <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                {passwordRules.map((rule) => (
                  <Badge key={rule.label} variant={rule.ok ? "emerald" : "neutral"}>
                    {rule.ok ? "✓" : "○"} {rule.label}
                  </Badge>
                ))}
              </div>

              <div>
                <label
                  style={{
                    display: "inline-flex",
                    alignItems: "flex-start",
                    gap: "10px",
                    fontSize: "13px",
                    color: "var(--lt-text-secondary)",
                    cursor: "pointer",
                  }}
                >
                  <input
                    id="reg-terms"
                    type="checkbox"
                    checked={termsAccepted}
                    onChange={(e) => setTermsAccepted(e.target.checked)}
                    style={{ marginTop: "3px", accentColor: "var(--lt-emerald-500)" }}
                  />
                  <span>
                    I accept the LandTrace AI Terms of Service, Geospatial Data Custody Charter,
                    and Role Verification Policy.
                  </span>
                </label>
                {fieldErrors.termsAccepted ? (
                  <div className="lt-field-error">{fieldErrors.termsAccepted}</div>
                ) : null}
              </div>

              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: "12px",
                  flexWrap: "wrap",
                  paddingTop: "8px",
                }}
              >
                <Button type="submit" variant="gold" disabled={submitting}>
                  {submitting ? (
                    <>
                      <span className="lt-spinner" aria-hidden="true" />
                      Creating Account...
                    </>
                  ) : (
                    <>
                      <UserPlus size={15} />
                      Register Account
                    </>
                  )}
                </Button>

                <span style={{ fontSize: "13px", color: "var(--lt-text-secondary)" }}>
                  Already registered?{" "}
                  <Link to="/login" style={{ color: "var(--lt-emerald-400)", fontWeight: 600 }}>
                    Sign In
                  </Link>
                </span>
              </div>
            </form>
          )}
        </Card>
      </main>
    </div>
  );
}
