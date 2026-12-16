import { useState, type FormEvent } from "react";
import { ArrowLeft, Eye, EyeOff, Lock, ShieldCheck } from "lucide-react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { Button } from "../components/design-system";
import { CadastralMapIllustration } from "../components/geospatial/CadastralMapIllustration";
import { useAuth } from "../context/AuthContext";

interface LocationState {
  from?: string;
}

export function LoginPage() {
  const { isAuthenticated, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const state = (location.state as LocationState | null) || null;

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const [emailError, setEmailError] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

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
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-12 bg-[#f8fbff] text-slate-900">
      {/* Bright Geospatial Brand Panel */}
      <aside className="lg:col-span-5 xl:col-span-5 bg-gradient-to-br from-blue-50 via-[#f4f9ff] to-emerald-50 text-slate-900 border-b lg:border-b-0 lg:border-r border-blue-200/70 p-6 sm:p-8 lg:p-10 flex flex-col justify-between">
        <CadastralMapIllustration />
      </aside>

      {/* Elevated Sign-In Form Workspace */}
      <main className="lg:col-span-7 xl:col-span-7 flex flex-col justify-center px-4 sm:px-8 lg:px-14 py-10 bg-white">
        <div className="w-full max-w-md mx-auto space-y-6">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 text-slate-600 hover:text-slate-900 no-underline"
            >
              <ArrowLeft size={14} /> Back to Home
            </Link>
            <Link to="/how-it-works" className="text-emerald-700 hover:underline no-underline">
              How It Works
            </Link>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl shadow-card p-6 sm:p-8 space-y-6">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-semibold tracking-wide">
                <Lock size={12} /> AUTHENTICATED ACCESS
              </div>
              <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                Sign In to LandTrace AI
              </h1>
              <p className="text-sm text-slate-600">
                Enter your registered credentials to access your citizen portfolio, OCR pipeline, and GIS workspace.
              </p>
            </div>

            {formError && (
              <div
                role="alert"
                className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800"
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
                  className="lt-input"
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
                    className="text-xs font-semibold text-emerald-700 hover:text-emerald-800 no-underline"
                  >
                    Forgot password?
                  </Link>
                </div>
                <div className="relative">
                  <input
                    id="login-password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    className="lt-input pr-11"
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
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 rounded-md text-slate-500 hover:text-slate-900 hover:bg-slate-100 border-0 bg-transparent cursor-pointer"
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
                {passwordError && <div className="lt-field-error">{passwordError}</div>}
              </div>

              <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-600"
                />
                <span>Remember me (30-day session)</span>
              </label>

              <Button
                type="submit"
                variant="primary"
                size="md"
                className="w-full justify-center py-2.5 text-sm"
                isLoading={submitting}
              >
                Sign In to Registry
              </Button>
            </form>

            <div className="pt-4 border-t border-slate-200 flex items-center justify-between text-xs text-slate-600">
              <span>New to LandTrace AI?</span>
              <Link
                to="/register"
                className="font-semibold text-emerald-700 hover:text-emerald-800 no-underline"
              >
                Register Account
              </Link>
            </div>
          </div>

          <div className="flex items-center justify-center gap-2 text-xs text-slate-500">
            <ShieldCheck size={14} className="text-emerald-700" />
            <span>Protected with Argon2id hashing and isolated PostgreSQL sessions.</span>
          </div>
        </div>
      </main>
    </div>
  );
}
