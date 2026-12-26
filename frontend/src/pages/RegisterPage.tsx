import { useMemo, useState, type FormEvent } from "react";
import { motion, useReducedMotion } from "framer-motion";
import {
  ArrowLeft,
  Building2,
  CheckCircle2,
  Eye,
  EyeOff,
  Landmark,
  ShieldAlert,
  UserCheck,
} from "lucide-react";
import { Link, Navigate } from "react-router-dom";
import { BackendWarmupBanner } from "../components/auth/BackendWarmupBanner";
import { Badge, Button } from "../components/design-system";
import { CadastralShowcase3D } from "../components/geospatial/CadastralShowcase3D";
import { useAuth } from "../context/AuthContext";
import { INDIAN_STATES, STATE_DISTRICTS } from "../data/indianRegions";
import { useBackendWarmup } from "../hooks/useBackendWarmup";
import { registerUser, type RegisterResponse, type UserRole } from "../services/api";

const ROLE_OPTIONS: Array<{
  role: UserRole;
  label: string;
  description: string;
  icon: typeof UserCheck;
}> = [
  {
    role: "citizen",
    label: "Citizen",
    description: "Manage land portfolio, upload documents, inspect GIS maps, and ask AI Land Assistant.",
    icon: UserCheck,
  },
  {
    role: "revenue_officer",
    label: "Revenue Officer",
    description: "Verify citizen holdings, resolve spatial disputes, and review flagged OCR submissions.",
    icon: Landmark,
  },
  {
    role: "administrator",
    label: "Administrator",
    description: "Oversee platform audit logs, user role authorizations, and health telemetry.",
    icon: Building2,
  },
];

export function RegisterPage() {
  const { isAuthenticated } = useAuth();
  const prefersReduced = useReducedMotion();

  const [accountType, setAccountType] = useState<UserRole>("citizen");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [mobileNumber, setMobileNumber] = useState("");
  const [stateName, setStateName] = useState(INDIAN_STATES[0]);
  const [district, setDistrict] = useState(STATE_DISTRICTS[INDIAN_STATES[0]][0]);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [termsAccepted, setTermsAccepted] = useState(false);

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [createdResult, setCreatedResult] = useState<RegisterResponse | null>(null);

  const warmup = useBackendWarmup();

  const districts = useMemo(() => STATE_DISTRICTS[stateName] || [], [stateName]);

  if (isAuthenticated) {
    return <Navigate to="/dashboard" replace />;
  }

  const handleStateChange = (nextState: string) => {
    setStateName(nextState);
    const list = STATE_DISTRICTS[nextState] || [];
    setDistrict(list[0] || "");
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!fullName.trim() || !email.trim() || !mobileNumber.trim() || !password || !confirmPassword) {
      setErrorMsg("Please fill out all required account details.");
      return;
    }
    if (password.length < 10) {
      setErrorMsg("Password must be at least 10 characters long.");
      return;
    }
    if (password !== confirmPassword) {
      setErrorMsg("Password and confirmation password do not match.");
      return;
    }
    if (!termsAccepted) {
      setErrorMsg("Please accept the platform governance terms to continue.");
      return;
    }

    setSubmitting(true);
    try {
      const serverReady = await warmup.ensureReady();
      if (!serverReady) {
        return;
      }
      const response = await registerUser({
        full_name: fullName.trim(),
        email: email.trim(),
        mobile_number: mobileNumber.trim(),
        password,
        confirm_password: confirmPassword,
        state: stateName,
        district,
        account_type: accountType,
        terms_accepted: termsAccepted,
      });
      setCreatedResult(response);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Registration failed. Please check your details.");
    } finally {
      setSubmitting(false);
    }
  };

  const selectedRoleOption =
    ROLE_OPTIONS.find((opt) => opt.role === accountType) || ROLE_OPTIONS[0];

  return (
    <div className="min-h-screen grid grid-cols-1 grid-rows-[auto_1fr] lg:grid-rows-1 lg:grid-cols-[48%_52%] bg-[#071D16] text-[#F8FAF5]">
      {/* Left Forest & Gold 3D Showcase (collapses to compact header on mobile) */}
      <aside className="lg:bg-[#071D16] lg:border-r lg:border-[#D4AF37]/22">
        <div className="lg:sticky lg:top-0 lg:h-screen">
          <CadastralShowcase3D variant="register" activeRole={accountType} />
        </div>
      </aside>

      {/* Rich Forest Glass Registration Workspace */}
      <main className="flex flex-col justify-center px-5 sm:px-10 lg:px-12 py-7 sm:py-10 bg-[#08221A]">
        <div className="w-full max-w-[540px] mx-auto space-y-5">
          <div className="flex items-center justify-between text-xs font-medium text-[#A7B8AC]">
            <Link to="/" className="inline-flex items-center gap-1.5 text-[#A7B8AC] hover:text-[#F5D77A] no-underline">
              <ArrowLeft size={14} /> Back to Home
            </Link>
            <Link to="/login" className="text-[#10B981] hover:text-[#F5D77A] hover:underline no-underline font-semibold">
              Already registered? Sign In
            </Link>
          </div>

          {createdResult ? (
            <motion.div
              initial={prefersReduced ? false : { opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.25 }}
              className="rounded-2xl border border-[#D4AF37]/26 bg-[#0B2B20]/90 backdrop-blur-md p-6 sm:p-8 shadow-[0_20px_50px_-15px_rgba(2,10,7,0.75)] space-y-5"
            >
              <div className="flex items-start justify-between gap-3 flex-wrap">
                <div className="flex items-center gap-3">
                  <span className="w-11 h-11 rounded-xl bg-[#10B981]/15 border border-[#10B981]/35 text-[#10B981] grid place-items-center shrink-0">
                    <CheckCircle2 size={22} />
                  </span>
                  <div>
                    <h1 className="text-xl font-bold text-[#F8FAF5]">Registration Complete</h1>
                    <p className="text-xs text-[#A7B8AC]">Account provisioned for {createdResult.user.email}</p>
                  </div>
                </div>
                <Badge
                  variant={
                    createdResult.user.verification_status === "pending_verification" ? "amber" : "emerald"
                  }
                >
                  {createdResult.user.verification_status === "pending_verification"
                    ? "PENDING VERIFICATION"
                    : "VERIFIED"}
                </Badge>
              </div>

              <p className="text-sm text-[#F8FAF5] leading-relaxed bg-[#071D16]/85 border border-[#D4AF37]/22 rounded-lg p-3.5">
                {createdResult.message}
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="p-3 rounded-lg border border-[#D4AF37]/22 bg-[#071D16]/80">
                  <div className="text-[#A7B8AC]">Assigned Base Role</div>
                  <div className="font-semibold text-[#F5D77A] mt-0.5 uppercase">
                    {createdResult.user.role.replace("_", " ")}
                  </div>
                </div>
                <div className="p-3 rounded-lg border border-[#D4AF37]/22 bg-[#071D16]/80">
                  <div className="text-[#A7B8AC]">Jurisdiction</div>
                  <div className="font-semibold text-[#F8FAF5] mt-0.5">
                    {createdResult.user.district}, {createdResult.user.state}
                  </div>
                </div>
              </div>

              <div className="pt-2 flex flex-wrap gap-3">
                <Link to="/login" className="no-underline flex-1">
                  <Button variant="primary" size="md" className="w-full justify-center min-h-[46px] text-sm">
                    Proceed to Sign In
                  </Button>
                </Link>
              </div>
            </motion.div>
          ) : (
            <motion.div
              initial={prefersReduced ? false : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
              className="rounded-2xl border border-[#D4AF37]/24 bg-[#0B2B20]/85 backdrop-blur-md p-6 sm:p-7 shadow-[0_20px_50px_-15px_rgba(2,10,7,0.75)] space-y-5"
            >
              <div>
                <h1 className="text-[28px] leading-tight font-bold tracking-tight text-[#F8FAF5]">
                  Create LandTrace AI Account
                </h1>
                <p className="text-sm text-[#A7B8AC] mt-1">
                  Select your workspace role and jurisdiction to register securely.
                </p>
              </div>

              {/* Clean Segmented Role Switcher */}
              <div className="space-y-2.5">
                <div className="lt-label">Workspace Role</div>
                <div
                  className="grid grid-cols-1 sm:grid-cols-3 gap-1 p-1 rounded-xl bg-[#071D16] border border-[#D4AF37]/25"
                  role="group"
                  aria-label="Workspace role selector"
                >
                  {ROLE_OPTIONS.map((opt) => {
                    const Icon = opt.icon;
                    const active = accountType === opt.role;
                    return (
                      <button
                        key={opt.role}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setAccountType(opt.role)}
                        className={`relative flex items-center justify-center gap-1.5 rounded-lg px-3 py-2.5 text-xs font-semibold transition-colors border-0 bg-transparent cursor-pointer ${
                          active ? "text-[#042419]" : "text-[#A7B8AC] hover:text-[#F5D77A]"
                        }`}
                      >
                        {active ? (
                          <motion.span
                            layoutId="active-role-pill"
                            transition={{ type: "spring", stiffness: 450, damping: 34 }}
                            aria-hidden="true"
                            className="absolute inset-0 rounded-lg bg-[#10B981] shadow-sm border border-[#F5D77A]/40"
                          />
                        ) : null}
                        <Icon
                          size={14}
                          className={`relative z-10 shrink-0 ${active ? "text-[#042419]" : "text-[#A7B8AC]"}`}
                        />
                        <span className="relative z-10 truncate">{opt.label}</span>
                      </button>
                    );
                  })}
                </div>
                <p className="text-xs text-[#A7B8AC] bg-[#071D16]/85 border border-[#D4AF37]/20 rounded-lg px-3 py-2 leading-snug">
                  <span className="font-semibold text-[#F5D77A]">{selectedRoleOption.label}:</span>{" "}
                  {selectedRoleOption.description}
                </p>
              </div>

              {(accountType === "revenue_officer" || accountType === "administrator") && (
                <div className="rounded-xl border border-amber-500/45 bg-amber-950/45 p-3 text-xs text-amber-100 flex items-start gap-2.5">
                  <ShieldAlert size={16} className="text-amber-400 shrink-0 mt-0.5" />
                  <div>
                    <strong className="text-amber-200">Governance Notice:</strong> Elevated{" "}
                    {accountType === "revenue_officer" ? "Revenue Officer" : "Administrator"} privileges require
                    administrative review. Your account activates immediately with Citizen access while your request
                    remains in pending verification status.
                  </div>
                </div>
              )}

              <BackendWarmupBanner
                status={warmup.status}
                errorMessage={warmup.errorMessage}
                onRetry={warmup.retryWarmup}
              />

              {errorMsg && (
                <div
                  role="alert"
                  className="rounded-xl border border-rose-500/45 bg-rose-950/45 px-3.5 py-2.5 text-xs font-medium text-rose-200"
                >
                  {errorMsg}
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4" noValidate>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="reg-fullname" className="lt-label">
                      Full Name
                    </label>
                    <input
                      id="reg-fullname"
                      type="text"
                      className="lt-input lt-input--auth"
                      placeholder="e.g. Vikram Rao"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                    />
                  </div>
                  <div>
                    <label htmlFor="reg-mobile" className="lt-label">
                      Mobile Number
                    </label>
                    <input
                      id="reg-mobile"
                      type="tel"
                      className="lt-input lt-input--auth"
                      placeholder="+919876543210"
                      value={mobileNumber}
                      onChange={(e) => setMobileNumber(e.target.value)}
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="reg-email" className="lt-label">
                    Email Address
                  </label>
                  <input
                    id="reg-email"
                    type="email"
                    autoComplete="email"
                    className="lt-input lt-input--auth"
                    placeholder="name@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="reg-state" className="lt-label">
                      State / UT
                    </label>
                    <select
                      id="reg-state"
                      className="lt-select lt-input--auth"
                      value={stateName}
                      onChange={(e) => handleStateChange(e.target.value)}
                    >
                      {INDIAN_STATES.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="reg-district" className="lt-label">
                      District
                    </label>
                    <select
                      id="reg-district"
                      className="lt-select lt-input--auth"
                      value={district}
                      onChange={(e) => setDistrict(e.target.value)}
                    >
                      {districts.map((dist) => (
                        <option key={dist} value={dist}>
                          {dist}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="reg-password" className="lt-label">
                      Password
                    </label>
                    <div className="relative">
                      <input
                        id="reg-password"
                        type={showPassword ? "text" : "password"}
                        autoComplete="new-password"
                        className="lt-input lt-input--auth pr-10"
                        placeholder="Min 10 characters"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                      />
                      <button
                        type="button"
                        aria-label={showPassword ? "Hide password" : "Show password"}
                        onClick={() => setShowPassword((prev) => !prev)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded text-[#A7B8AC] hover:text-[#F5D77A] border-0 bg-transparent cursor-pointer"
                      >
                        {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                      </button>
                    </div>
                  </div>
                  <div>
                    <label htmlFor="reg-confirm-password" className="lt-label">
                      Confirm Password
                    </label>
                    <div className="relative">
                      <input
                        id="reg-confirm-password"
                        type={showConfirmPassword ? "text" : "password"}
                        autoComplete="new-password"
                        className="lt-input lt-input--auth pr-10"
                        placeholder="Re-enter password"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                      />
                      <button
                        type="button"
                        aria-label={showConfirmPassword ? "Hide confirmation password" : "Show confirmation password"}
                        onClick={() => setShowConfirmPassword((prev) => !prev)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded text-[#A7B8AC] hover:text-[#F5D77A] border-0 bg-transparent cursor-pointer"
                      >
                        {showConfirmPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                      </button>
                    </div>
                  </div>
                </div>

                <label className="flex items-start gap-2.5 text-xs text-[#A7B8AC] cursor-pointer pt-1">
                  <input
                    type="checkbox"
                    checked={termsAccepted}
                    onChange={(e) => setTermsAccepted(e.target.checked)}
                    className="mt-0.5 rounded border-[#D4AF37]/40 bg-[#071D16] text-[#10B981] focus:ring-[#D4AF37]"
                  />
                  <span>
                    I acknowledge that AI OCR extraction assists manual review and does not substitute for statutory
                    government title registration.
                  </span>
                </label>

                <Button
                  type="submit"
                  variant="primary"
                  size="md"
                  className="w-full justify-center min-h-[46px] text-sm"
                  isLoading={submitting}
                  disabled={warmup.isBlocked}
                >
                  Register Account
                </Button>
              </form>
            </motion.div>
          )}
        </div>
      </main>
    </div>
  );
}
