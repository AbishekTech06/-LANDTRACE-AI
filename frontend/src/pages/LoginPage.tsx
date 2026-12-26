import { useState, type FormEvent } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowLeft, Eye, EyeOff, Lock, ShieldCheck } from "lucide-react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { BackendWarmupBanner } from "../components/auth/BackendWarmupBanner";
import { Button } from "../components/design-system";
import { CadastralShowcase3D } from "../components/geospatial/CadastralShowcase3D";
import { useAuth } from "../context/AuthContext";
import { useBackendWarmup } from "../hooks/useBackendWarmup";

interface LocationState {
  from?: string;
}

export function LoginPage() {
  const { isAuthenticated, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const prefersReduced = useReducedMotion();
  const state = (location.state as LocationState | null) || null;

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const [emailError, setEmailError] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const warmup = useBackendWarmup();

  if (isAuthenticated) {
    return <Navigate to={state?.from || "/dashboard"} replace />;
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const trimmedEmail = email.trim();
    let hasError = false;

    if (!trimmedEmail) {
      setEmailError("Email address is required.");
      hasError = true;
    } else {
      setEmailError(null);
    }

    if (!password) {
      setPasswordError("Password is required.");
      hasError = true;
    } else {
      setPasswordError(null);
    }

    if (hasError) return;

    setSubmitting(true);
    try {
      const serverReady = await warmup.ensureReady();
      if (!serverReady) {
        return;
      }
      await login({
        email: trimmedEmail,
        password,
        remember_me: rememberMe,
      });
      navigate(state?.from || "/dashboard", { replace: true });
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Unable to sign in right now.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen grid grid-cols-1 grid-rows-[auto_1fr] lg:grid-rows-1 lg:grid-cols-[48%_52%] bg-[#071D16] text-[#F8FAF5]">
      {/* Left Forest & Gold 3D Cadastral Showcase (compact header strip below lg) */}
      <aside className="lg:bg-[#071D16] lg:border-r lg:border-[#D4AF37]/22">
        <div className="lg:sticky lg:top-0 lg:h-screen">
          <CadastralShowcase3D variant="login" />
        </div>
      </aside>

      {/* Rich Forest Glass Auth Workspace */}
      <main className="flex flex-col justify-center px-5 sm:px-10 lg:px-14 py-7 sm:py-10 bg-[#08221A]">
        <div className="w-full max-w-[440px] mx-auto space-y-6">
          <div className="flex items-center justify-between text-xs font-medium text-[#A7B8AC]">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 text-[#A7B8AC] hover:text-[#F5D77A] no-underline"
            >
              <ArrowLeft size={14} /> Back to Home
            </Link>
            <Link to="/how-it-works" className="text-[#10B981] hover:text-[#F5D77A] hover:underline no-underline font-semibold">
              How It Works
            </Link>
          </div>

          <motion.div
            initial={prefersReduced ? false : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
            className="rounded-2xl border border-[#D4AF37]/24 bg-[#0B2B20]/85 backdrop-blur-md p-6 sm:p-7 shadow-[0_20px_50px_-15px_rgba(2,10,7,0.75)] space-y-6"
          >
            <div className="space-y-2.5">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#D4AF37]/15 border border-[#D4AF37]/38 text-[#F5D77A] text-[11px] font-semibold tracking-wide">
                <Lock size={12} /> AUTHENTICATED ACCESS
              </div>
              <h1 className="text-[28px] leading-tight font-bold tracking-tight text-[#F8FAF5]">
                Sign In to LandTrace AI
              </h1>
              <p className="text-sm text-[#A7B8AC] leading-relaxed">
                Enter your registered credentials to access your citizen portfolio, OCR pipeline, and GIS workspace.
              </p>
            </div>

            <BackendWarmupBanner
              status={warmup.status}
              errorMessage={warmup.errorMessage}
              onRetry={warmup.retryWarmup}
            />

            {formError && (
              <div
                role="alert"
                className="rounded-xl border border-rose-500/45 bg-rose-950/45 px-3.5 py-2.5 text-xs font-medium text-rose-200"
              >
                {formError}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              <div>
                <label htmlFor="login-email" className="lt-label">
                  Email Address
                </label>
                <input
                  id="login-email"
                  type="email"
                  autoComplete="email"
                  className="lt-input lt-input--auth"
                  placeholder="name@example.com"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (emailError) setEmailError(null);
                  }}
                />
                {emailError && <div className="lt-field-error">{emailError}</div>}
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label htmlFor="login-password" className="lt-label !mb-0">
                    Password
                  </label>
                  <Link
                    to="/forgot-password"
                    className="text-xs font-semibold text-[#F5D77A] hover:text-[#10B981] no-underline"
                  >
                    Forgot password?
                  </Link>
                </div>
                <div className="relative">
                  <input
                    id="login-password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    className="lt-input lt-input--auth pr-11"
                    placeholder="Enter your password"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (passwordError) setPasswordError(null);
                    }}
                  />
                  <button
                    type="button"
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 rounded-md text-[#A7B8AC] hover:text-[#F5D77A] hover:bg-[#071D16] border-0 bg-transparent cursor-pointer"
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
                {passwordError && <div className="lt-field-error">{passwordError}</div>}
              </div>

              <label className="inline-flex items-center gap-2 text-xs text-[#A7B8AC] cursor-pointer select-none pt-0.5">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="rounded border-[#D4AF37]/40 bg-[#071D16] text-[#10B981] focus:ring-[#D4AF37]"
                />
                <span>Remember me (30-day session)</span>
              </label>

              <Button
                type="submit"
                variant="primary"
                size="md"
                className="w-full justify-center min-h-[46px] text-sm"
                isLoading={submitting}
                disabled={warmup.isBlocked}
              >
                Sign In to Registry
              </Button>
            </form>

            <div className="pt-4 border-t border-[#D4AF37]/18 flex items-center justify-between text-xs text-[#A7B8AC]">
              <span>New to LandTrace AI?</span>
              <Link
                to="/register"
                className="font-semibold text-[#F5D77A] hover:text-[#10B981] no-underline"
              >
                Register Account
              </Link>
            </div>
          </motion.div>

          <div className="flex items-center gap-2 text-xs text-[#A7B8AC] pt-1">
            <ShieldCheck size={14} className="text-[#10B981] shrink-0" />
            <span>Protected with Argon2id hashing and isolated PostgreSQL sessions.</span>
          </div>
        </div>
      </main>
    </div>
  );
}
