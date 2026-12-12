import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { AlertCircle, ArrowLeft, Eye, EyeOff, Lock, Mail } from "lucide-react";
import { Badge, Button, Card } from "../components/design-system";
import { CadastralMapIllustration } from "../components/geospatial/CadastralMapIllustration";
import { useAuth } from "../context/AuthContext";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function LoginPage() {
  const navigate = useNavigate();
  const { login } = useAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; password?: string }>({});

  const validate = (): boolean => {
    const errors: { email?: string; password?: string } = {};
    if (!email.trim()) {
      errors.email = "Email address is required.";
    } else if (!EMAIL_PATTERN.test(email.trim())) {
      errors.email = "Enter a valid official or personal email address.";
    }

    if (!password) {
      errors.password = "Password is required.";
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
      await login({
        email: email.trim().toLowerCase(),
        password,
        remember_me: rememberMe,
      });
      navigate("/dashboard");
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : "Authentication failed. Please check your credentials."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="lt-auth-split">
      <aside className="lt-auth-visual">
        <CadastralMapIllustration />
      </aside>

      <main className="lt-auth-panel">
        <div className="lt-auth-card">
          <div style={{ marginBottom: "18px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <Link
              to="/"
              className="lt-btn lt-btn--ghost lt-btn--sm"
              style={{ paddingLeft: "4px" }}
            >
              <ArrowLeft size={14} />
              Back to LandTrace Portal
            </Link>
            <Badge variant="emerald">JWT + RBAC</Badge>
          </div>

          <Card
            eyebrow="AUTHENTICATED ACCESS"
            title="Sign In to LandTrace AI"
            description="Enter your registered credentials to access your spatial workspace."
          >
            <form onSubmit={(e) => void handleSubmit(e)} noValidate style={{ display: "grid", gap: "16px" }}>
              {formError ? (
                <div className="lt-alert lt-alert--error" role="alert">
                  <AlertCircle size={16} style={{ flexShrink: 0, marginTop: "2px" }} />
                  <span>{formError}</span>
                </div>
              ) : null}

              <div>
                <label className="lt-label" htmlFor="login-email">
                  Email Address
                </label>
                <div className="lt-input-group">
                  <input
                    id="login-email"
                    type="email"
                    autoComplete="email"
                    className={`lt-input ${fieldErrors.email ? "lt-input--error" : ""}`}
                    placeholder="officer@revenue.gov.in"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    aria-invalid={Boolean(fieldErrors.email)}
                  />
                </div>
                {fieldErrors.email ? (
                  <div className="lt-field-error">{fieldErrors.email}</div>
                ) : null}
              </div>

              <div>
                <label className="lt-label" htmlFor="login-password">
                  Password
                </label>
                <div className="lt-input-group">
                  <input
                    id="login-password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    className={`lt-input lt-input-with-icon ${
                      fieldErrors.password ? "lt-input--error" : ""
                    }`}
                    placeholder="Enter your password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    aria-invalid={Boolean(fieldErrors.password)}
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

              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: "12px",
                  flexWrap: "wrap",
                }}
              >
                <label
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "8px",
                    fontSize: "13px",
                    color: "var(--lt-text-secondary)",
                    cursor: "pointer",
                  }}
                >
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    style={{ accentColor: "var(--lt-emerald-500)" }}
                  />
                  Remember me (30-day session)
                </label>

                <Link
                  to="/forgot-password"
                  style={{ fontSize: "13px", color: "var(--lt-gold-400)", fontWeight: 500 }}
                >
                  Forgot password?
                </Link>
              </div>

              <Button
                type="submit"
                variant="primary"
                disabled={submitting}
                style={{ width: "100%", marginTop: "4px" }}
              >
                {submitting ? (
                  <>
                    <span className="lt-spinner" aria-hidden="true" />
                    Verifying Credentials...
                  </>
                ) : (
                  <>
                    <Lock size={15} />
                    Sign In to Registry
                  </>
                )}
              </Button>

              <div
                style={{
                  paddingTop: "14px",
                  borderTop: "1px solid var(--lt-border-subtle)",
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  fontSize: "13px",
                  color: "var(--lt-text-secondary)",
                  flexWrap: "wrap",
                  gap: "8px",
                }}
              >
                <span style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
                  <Mail size={14} color="var(--lt-emerald-400)" />
                  New to LandTrace AI?
                </span>
                <Link to="/register" style={{ color: "var(--lt-gold-400)", fontWeight: 600 }}>
                  Register Account →
                </Link>
              </div>
            </form>
          </Card>
        </div>
      </main>
    </div>
  );
}
