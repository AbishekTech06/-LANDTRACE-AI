import { useState, type FormEvent } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowLeft, CheckCircle2, Eye, EyeOff, KeyRound, MailCheck } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "../components/design-system";
import { CadastralShowcase3D } from "../components/geospatial/CadastralShowcase3D";
import { requestPasswordReset, resetPassword } from "../services/api";

export function ForgotPasswordPage() {
  const prefersReduced = useReducedMotion();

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

  const stepActive = stepNotice ? 2 : 1;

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
    <div className="min-h-screen grid grid-cols-1 grid-rows-[auto_1fr] lg:grid-rows-1 lg:grid-cols-[48%_52%] bg-[#071D16] text-[#F8FAF5]">
      <aside className="lg:bg-[#071D16] lg:border-r lg:border-[#D4AF37]/22">
        <div className="lg:sticky lg:top-0 lg:h-screen">
          <CadastralShowcase3D variant="recovery" stepActive={stepActive} />
        </div>
      </aside>

      <main className="flex flex-col justify-center px-5 sm:px-10 lg:px-14 py-7 sm:py-10 bg-[#08221A]">
        <div className="w-full max-w-[440px] mx-auto space-y-5">
          <div className="flex items-center justify-between text-xs font-medium text-[#A7B8AC]">
            <Link to="/login" className="inline-flex items-center gap-1.5 text-[#A7B8AC] hover:text-[#F5D77A] no-underline">
              <ArrowLeft size={14} /> Back to Sign In
            </Link>
            <Link to="/register" className="text-[#10B981] hover:text-[#F5D77A] hover:underline no-underline font-semibold">
              Create Account
            </Link>
          </div>

          <motion.div
            initial={prefersReduced ? false : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
            className="rounded-2xl border border-[#D4AF37]/24 bg-[#0B2B20]/85 backdrop-blur-md p-6 sm:p-7 shadow-[0_20px_50px_-15px_rgba(2,10,7,0.75)] space-y-5"
          >
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#10B981]/15 border border-[#10B981]/35 text-[#10B981] text-[11px] font-semibold">
                  <KeyRound size={12} /> ACCOUNT RECOVERY
                </div>
                <span className="text-[11px] font-mono font-semibold text-[#F5D77A] bg-[#D4AF37]/15 border border-[#D4AF37]/35 px-2.5 py-0.5 rounded-full">
                  Step {stepActive} of 2
                </span>
              </div>
              <h1 className="text-[28px] leading-tight font-bold tracking-tight text-[#F8FAF5]">
                Reset Your Password
              </h1>
              <p className="text-sm text-[#A7B8AC] leading-relaxed">
                Request a time-limited reset token for your registered email address, then set a strong new password.
              </p>
            </div>

            {errorMsg && (
              <div
                role="alert"
                className="rounded-xl border border-rose-500/45 bg-rose-950/45 px-3.5 py-2.5 text-xs font-medium text-rose-200"
              >
                {errorMsg}
              </div>
            )}

            {stepNotice && (
              <motion.div
                initial={prefersReduced ? false : { opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                className="rounded-xl border border-[#10B981]/40 bg-[#10B981]/15 px-3.5 py-2.5 text-xs text-emerald-100 space-y-1"
              >
                <div className="font-semibold flex items-center gap-1.5 text-[#10B981]">
                  <MailCheck size={14} /> {stepNotice}
                </div>
                {devPreviewToken && (
                  <div className="font-mono text-[11px] break-all text-[#F5D77A]">
                    Development token preview auto-filled below.
                  </div>
                )}
              </motion.div>
            )}

            {resetSuccess && (
              <motion.div
                initial={prefersReduced ? false : { opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                className="rounded-xl border border-[#10B981]/45 bg-[#10B981]/18 p-4 text-xs text-emerald-100 space-y-3"
              >
                <div className="flex items-center gap-2 font-semibold text-[#6EE7B7]">
                  <CheckCircle2 size={16} className="text-[#10B981] shrink-0" />
                  <span>{resetSuccess}</span>
                </div>
                <Link to="/login" className="no-underline block">
                  <Button variant="primary" size="md" className="w-full justify-center min-h-[46px] text-sm">
                    Sign In with New Password
                  </Button>
                </Link>
              </motion.div>
            )}

            {/* Step 1 Card: Request Reset Token */}
            <form
              onSubmit={handleRequestToken}
              className={`space-y-3 p-4 rounded-xl border transition-all ${
                stepActive === 1
                  ? "bg-[#071D16]/75 border-[#D4AF37]/38 shadow-sm"
                  : "bg-[#071D16]/45 border-[#D4AF37]/18"
              }`}
            >
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#F5D77A]">
                1 · Issue Reset Token
              </div>
              <div>
                <label htmlFor="forgot-email" className="lt-label">
                  Registered Email Address
                </label>
                <input
                  id="forgot-email"
                  type="email"
                  autoComplete="email"
                  className="lt-input lt-input--auth"
                  placeholder="name@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
              <Button
                type="submit"
                variant="secondary"
                size="md"
                className="w-full justify-center min-h-[42px]"
                isLoading={requesting}
              >
                Request Reset Token
              </Button>
            </form>

            {/* Step 2 Card: Confirm Reset */}
            <form
              onSubmit={handleConfirmReset}
              className={`space-y-3.5 p-4 rounded-xl border transition-all ${
                stepActive === 2
                  ? "bg-[#071D16]/80 border-[#10B981]/50 shadow-sm"
                  : "bg-[#071D16]/55 border-[#D4AF37]/20"
              }`}
            >
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#10B981]">
                2 · Confirm New Credentials
              </div>
              <div>
                <label htmlFor="reset-token" className="lt-label">
                  Reset Token
                </label>
                <input
                  id="reset-token"
                  type="text"
                  className="lt-input lt-input--auth font-mono text-xs"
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
                    autoComplete="new-password"
                    className="lt-input lt-input--auth pr-10"
                    placeholder="Minimum 10 characters"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                  />
                  <button
                    type="button"
                    aria-label={showNewPassword ? "Hide new password" : "Show new password"}
                    onClick={() => setShowNewPassword((prev) => !prev)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded text-[#A7B8AC] hover:text-[#F5D77A] border-0 bg-transparent cursor-pointer"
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
                    autoComplete="new-password"
                    className="lt-input lt-input--auth pr-10"
                    placeholder="Re-enter new password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                  />
                  <button
                    type="button"
                    aria-label={showConfirmPassword ? "Hide confirm new password" : "Show confirm new password"}
                    onClick={() => setShowConfirmPassword((prev) => !prev)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded text-[#A7B8AC] hover:text-[#F5D77A] border-0 bg-transparent cursor-pointer"
                  >
                    {showConfirmPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
              </div>

              <Button
                type="submit"
                variant="primary"
                size="md"
                className="w-full justify-center min-h-[46px] text-sm"
                isLoading={resetting}
              >
                Confirm Password Reset
              </Button>
            </form>
          </motion.div>
        </div>
      </main>
    </div>
  );
}
