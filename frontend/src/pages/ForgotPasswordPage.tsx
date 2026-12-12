import { useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  MailCheck,
} from "lucide-react";
import { Badge, Button, Card } from "../components/design-system";
import { requestPasswordReset, resetPassword } from "../services/api";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function ForgotPasswordPage() {
  const [searchParams] = useSearchParams();
  const initialToken = searchParams.get("token") || "";

  const [step, setStep] = useState<"request" | "reset">(initialToken ? "reset" : "request");
  const [email, setEmail] = useState("");
  const [token, setToken] = useState(initialToken);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showNewPassword, setShowNewPassword] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [requestNotice, setRequestNotice] = useState<string | null>(null);
  const [devPreviewToken, setDevPreviewToken] = useState<string | null>(null);
  const [resetDoneMessage, setResetDoneMessage] = useState<string | null>(null);

  const handleRequestReset = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setRequestNotice(null);
    setDevPreviewToken(null);

    if (!EMAIL_PATTERN.test(email.trim())) {
      setError("Please enter a valid registered email address.");
      return;
    }

    setLoading(true);
    try {
      const res = await requestPasswordReset(email.trim().toLowerCase());
      setRequestNotice(res.message);
      if (res.dev_reset_token) {
        setDevPreviewToken(res.dev_reset_token);
        setToken(res.dev_reset_token);
      }
      setStep("reset");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to initiate password reset.");
    } finally {
      setLoading(false);
    }
  };

  const handleConfirmReset = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (token.trim().length < 16) {
      setError("Please enter a valid password reset token.");
      return;
    }
    if (
      newPassword.length < 8 ||
      !/[A-Z]/.test(newPassword) ||
      !/[a-z]/.test(newPassword) ||
      !/[0-9]/.test(newPassword) ||
      !/[^A-Za-z0-9]/.test(newPassword)
    ) {
      setError(
        "New password must be 8+ characters with uppercase, lowercase, number, and special character."
      );
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setLoading(true);
    try {
      const res = await resetPassword({
        token: token.trim(),
        new_password: newPassword,
        confirm_password: confirmPassword,
      });
      setResetDoneMessage(res.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Password reset failed.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="lt-shell">
      <header className="lt-topbar">
        <div className="lt-topbar-inner">
          <Link to="/login" className="lt-btn lt-btn--ghost lt-btn--sm">
            <ArrowLeft size={14} />
            Back to Sign In
          </Link>
          <Badge variant="gold">CREDENTIAL RECOVERY</Badge>
        </div>
      </header>

      <main className="lt-container" style={{ maxWidth: "560px", paddingTop: "48px" }}>
        <Card
          eyebrow="SECURE RECOVERY WORKFLOW"
          title="Reset Your Password"
          description="Single-use time-limited tokens invalidate all prior active sessions upon reset."
        >
          {resetDoneMessage ? (
            <div style={{ display: "grid", gap: "18px" }}>
              <div className="lt-alert lt-alert--success" role="status">
                <CheckCircle2 size={18} style={{ flexShrink: 0, marginTop: "2px" }} />
                <span>{resetDoneMessage}</span>
              </div>
              <Link to="/login" className="lt-btn lt-btn--primary" style={{ width: "100%" }}>
                Return to Sign In
              </Link>
            </div>
          ) : (
            <div style={{ display: "grid", gap: "18px" }}>
              <div className="lt-nav-tabs" role="tablist" aria-label="Reset workflow step">
                <button
                  type="button"
                  role="tab"
                  aria-selected={step === "request"}
                  className={`lt-nav-tab ${step === "request" ? "is-active" : ""}`}
                  onClick={() => {
                    setError(null);
                    setStep("request");
                  }}
                >
                  1. Request Token
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={step === "reset"}
                  className={`lt-nav-tab ${step === "reset" ? "is-active" : ""}`}
                  onClick={() => {
                    setError(null);
                    setStep("reset");
                  }}
                >
                  2. Apply New Password
                </button>
              </div>

              {error ? (
                <div className="lt-alert lt-alert--error" role="alert">
                  <AlertCircle size={16} style={{ flexShrink: 0, marginTop: "2px" }} />
                  <span>{error}</span>
                </div>
              ) : null}

              {requestNotice ? (
                <div className="lt-alert lt-alert--success" role="status">
                  <MailCheck size={16} style={{ flexShrink: 0, marginTop: "2px" }} />
                  <div>
                    <div>{requestNotice}</div>
                    {devPreviewToken ? (
                      <div className="lt-mono" style={{ fontSize: "11.5px", marginTop: "6px" }}>
                        Development Token Preview: {devPreviewToken}
                      </div>
                    ) : null}
                  </div>
                </div>
              ) : null}

              {step === "request" ? (
                <form onSubmit={(e) => void handleRequestReset(e)} noValidate style={{ display: "grid", gap: "14px" }}>
                  <div>
                    <label className="lt-label" htmlFor="forgot-email">
                      Registered Email Address
                    </label>
                    <input
                      id="forgot-email"
                      type="email"
                      autoComplete="email"
                      className="lt-input"
                      placeholder="name@domain.gov.in"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                    />
                  </div>
                  <Button type="submit" variant="gold" disabled={loading}>
                    {loading ? (
                      <>
                        <span className="lt-spinner" aria-hidden="true" />
                        Issuing Reset Token...
                      </>
                    ) : (
                      <>
                        <KeyRound size={15} />
                        Request Reset Token
                      </>
                    )}
                  </Button>
                </form>
              ) : (
                <form onSubmit={(e) => void handleConfirmReset(e)} noValidate style={{ display: "grid", gap: "14px" }}>
                  <div>
                    <label className="lt-label" htmlFor="reset-token">
                      Reset Token
                    </label>
                    <input
                      id="reset-token"
                      type="text"
                      className="lt-input lt-mono"
                      placeholder="Paste single-use reset token"
                      value={token}
                      onChange={(e) => setToken(e.target.value)}
                    />
                  </div>

                  <div>
                    <label className="lt-label" htmlFor="reset-new-password">
                      New Password
                    </label>
                    <div className="lt-input-group">
                      <input
                        id="reset-new-password"
                        type={showNewPassword ? "text" : "password"}
                        autoComplete="new-password"
                        className="lt-input lt-input-with-icon"
                        placeholder="8+ chars, upper, lower, digit, symbol"
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                      />
                      <button
                        type="button"
                        className="lt-input-action"
                        onClick={() => setShowNewPassword((prev) => !prev)}
                        aria-label={showNewPassword ? "Hide password" : "Show password"}
                      >
                        {showNewPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="lt-label" htmlFor="reset-confirm-password">
                      Confirm New Password
                    </label>
                    <input
                      id="reset-confirm-password"
                      type={showNewPassword ? "text" : "password"}
                      autoComplete="new-password"
                      className="lt-input"
                      placeholder="Re-enter new password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                    />
                  </div>

                  <Button type="submit" variant="primary" disabled={loading}>
                    {loading ? (
                      <>
                        <span className="lt-spinner" aria-hidden="true" />
                        Updating Password...
                      </>
                    ) : (
                      "Confirm Password Reset"
                    )}
                  </Button>
                </form>
              )}
            </div>
          )}
        </Card>
      </main>
    </div>
  );
}
