import { useState, type FormEvent } from "react";
import { ArrowLeft, CheckCircle2, Eye, EyeOff, KeyRound, MailCheck } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "../components/design-system";
import { CadastralMapIllustration } from "../components/geospatial/CadastralMapIllustration";
import { requestPasswordReset, resetPassword } from "../services/api";

export function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [token, setToken] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [requesting, setRequesting] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [stepNotice, setStepNotice] = useState<string | null>(null);
  const [devPreviewToken, setDevPreviewToken] = useState<string | null>(null);
  const [resetSuccess, setResetSuccess] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleRequestToken = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setResetSuccess(null);

    if (!email.trim()) {
      setErrorMsg("Please enter your registered email address.");
      return;
    }

    setRequesting(true);
    try {
      const res = await requestPasswordReset(email.trim());
      setStepNotice(res.message);
      if (res.dev_reset_token) {
        setToken(res.dev_reset_token);
        setDevPreviewToken(res.dev_reset_token);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Unable to issue reset token.");
    } finally {
      setRequesting(false);
    }
  };

  const handleConfirmReset = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setResetSuccess(null);

    if (!token.trim() || !newPassword || !confirmPassword) {
      setErrorMsg("Reset token and both password fields are required.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMsg("New password and confirmation password must match.");
      return;
    }

    setResetting(true);
    try {
      const res = await resetPassword({
        token: token.trim(),
        new_password: newPassword,
        confirm_password: confirmPassword,
      });
      setResetSuccess(res.message || "Password updated successfully. You may now sign in.");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Unable to update password.");
    } finally {
      setResetting(false);
    }
  };

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-12 bg-[#f8fbff] text-slate-900">
      <aside className="lg:col-span-5 bg-gradient-to-br from-blue-50 via-[#f4f9ff] to-emerald-50 text-slate-900 border-b lg:border-b-0 lg:border-r border-blue-200/70 p-6 sm:p-8 lg:p-10 flex flex-col justify-between">
        <CadastralMapIllustration />
      </aside>

      <main className="lg:col-span-7 flex flex-col justify-center px-4 sm:px-8 lg:px-14 py-10 bg-white">
        <div className="w-full max-w-md mx-auto space-y-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <Link to="/login" className="inline-flex items-center gap-1.5 text-slate-600 hover:text-slate-900 no-underline">
              <ArrowLeft size={14} /> Back to Sign In
            </Link>
            <Link to="/register" className="text-emerald-700 hover:underline no-underline">
              Create Account
            </Link>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl shadow-card p-6 sm:p-8 space-y-6">
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-teal-50 border border-teal-200 text-teal-800 text-[11px] font-semibold">
                <KeyRound size={12} /> ACCOUNT RECOVERY
              </div>
              <h1 className="text-2xl font-bold tracking-tight text-slate-900">Reset Your Password</h1>
              <p className="text-sm text-slate-600">
                Request a time-limited reset token for your registered email address, then set a strong new password.
              </p>
            </div>

            {errorMsg && (
              <div
                role="alert"
                className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800"
              >
                {errorMsg}
              </div>
            )}

            {stepNotice && (
              <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-900 space-y-1">
                <div className="font-semibold flex items-center gap-1.5">
                  <MailCheck size={14} /> {stepNotice}
                </div>
                {devPreviewToken && (
                  <div className="font-mono text-[11px] break-all text-emerald-800">
                    Development token preview auto-filled below.
                  </div>
                )}
              </div>
            )}

            {resetSuccess && (
              <div className="rounded-lg border border-emerald-300 bg-emerald-50 p-3.5 text-xs text-emerald-950 space-y-2.5">
                <div className="flex items-center gap-2 font-semibold">
                  <CheckCircle2 size={16} className="text-emerald-700 shrink-0" />
                  <span>{resetSuccess}</span>
                </div>
                <Link to="/login" className="no-underline block">
                  <Button variant="primary" size="md" className="w-full justify-center py-2.5 text-sm">
                    Sign In with New Password
                  </Button>
                </Link>
              </div>
            )}

            {/* Step 1: Request Reset Token */}
            <form onSubmit={handleRequestToken} className="space-y-3 pb-4 border-b border-slate-200">
              <div>
                <label htmlFor="forgot-email" className="lt-label">
                  Registered Email Address
                </label>
                <input
                  id="forgot-email"
                  type="email"
                  className="lt-input"
                  placeholder="name@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
              <Button
                type="submit"
                variant="secondary"
                size="md"
                className="w-full justify-center"
                isLoading={requesting}
              >
                Request Reset Token
              </Button>
            </form>

            {/* Step 2: Confirm Reset */}
            <form onSubmit={handleConfirmReset} className="space-y-4">
              <div>
                <label htmlFor="reset-token" className="lt-label">
                  Reset Token
                </label>
                <input
                  id="reset-token"
                  type="text"
                  className="lt-input font-mono text-xs"
                  placeholder="Paste reset token"
                  value={token}
                  onChange={(e) => setToken(e.target.value)}
                />
              </div>

              <div>
                <label htmlFor="reset-new-password" className="lt-label">
                  New Password
                </label>
                <div className="relative">
                  <input
                    id="reset-new-password"
                    type={showNewPassword ? "text" : "password"}
                    className="lt-input pr-10"
                    placeholder="Minimum 10 characters"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                  />
                  <button
                    type="button"
                    aria-label={showNewPassword ? "Hide new password" : "Show new password"}
                    onClick={() => setShowNewPassword((prev) => !prev)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded text-slate-500 hover:text-slate-900 border-0 bg-transparent cursor-pointer"
                  >
                    {showNewPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
              </div>

              <div>
                <label htmlFor="reset-confirm-password" className="lt-label">
                  Confirm New Password
                </label>
                <div className="relative">
                  <input
                    id="reset-confirm-password"
                    type={showConfirmPassword ? "text" : "password"}
                    className="lt-input pr-10"
                    placeholder="Re-enter new password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                  />
                  <button
                    type="button"
                    aria-label={showConfirmPassword ? "Hide confirm new password" : "Show confirm new password"}
                    onClick={() => setShowConfirmPassword((prev) => !prev)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded text-slate-500 hover:text-slate-900 border-0 bg-transparent cursor-pointer"
                  >
                    {showConfirmPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
              </div>

              <Button
                type="submit"
                variant="primary"
                size="md"
                className="w-full justify-center py-2.5 text-sm"
                isLoading={resetting}
              >
                Confirm Password Reset
              </Button>
            </form>
          </div>
        </div>
      </main>
    </div>
  );
}
