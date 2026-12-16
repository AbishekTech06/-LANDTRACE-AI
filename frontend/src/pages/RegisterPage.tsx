import { useMemo, useState, type FormEvent } from "react";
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
import { Badge, Button } from "../components/design-system";
import { CadastralMapIllustration } from "../components/geospatial/CadastralMapIllustration";
import { useAuth } from "../context/AuthContext";
import { INDIAN_STATES, STATE_DISTRICTS } from "../data/indianRegions";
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

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-12 bg-[#f8fbff] text-slate-900">
      {/* Bright Left Brand Panel */}
      <aside className="lg:col-span-5 bg-gradient-to-br from-blue-50 via-[#f4f9ff] to-emerald-50 text-slate-900 border-b lg:border-b-0 lg:border-r border-blue-200/70 p-6 sm:p-8 lg:p-10 flex flex-col justify-between">
        <CadastralMapIllustration />
      </aside>

      {/* Registration Form Panel */}
      <main className="lg:col-span-7 flex flex-col justify-center px-4 sm:px-8 lg:px-12 py-10 bg-white">
        <div className="w-full max-w-xl mx-auto space-y-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <Link to="/" className="inline-flex items-center gap-1.5 text-slate-600 hover:text-slate-900 no-underline">
              <ArrowLeft size={14} /> Back to Home
            </Link>
            <Link to="/login" className="text-emerald-700 hover:underline no-underline">
              Already registered? Sign In
            </Link>
          </div>

          {createdResult ? (
            <div className="bg-white border border-slate-200 rounded-2xl shadow-card p-6 sm:p-8 space-y-5">
              <div className="flex items-start justify-between gap-3 flex-wrap">
                <div className="flex items-center gap-3">
                  <span className="w-11 h-11 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 grid place-items-center shrink-0">
                    <CheckCircle2 size={22} />
                  </span>
                  <div>
                    <h1 className="text-xl font-bold text-slate-900">Registration Complete</h1>
                    <p className="text-xs text-slate-500">Account provisioned for {createdResult.user.email}</p>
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

              <p className="text-sm text-slate-700 leading-relaxed bg-slate-50 border border-slate-200 rounded-lg p-3.5">
                {createdResult.message}
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="p-3 rounded-lg border border-slate-200">
                  <div className="text-slate-500">Assigned Base Role</div>
                  <div className="font-semibold text-slate-900 mt-0.5 uppercase">
                    {createdResult.user.role.replace("_", " ")}
                  </div>
                </div>
                <div className="p-3 rounded-lg border border-slate-200">
                  <div className="text-slate-500">Jurisdiction</div>
                  <div className="font-semibold text-slate-900 mt-0.5">
                    {createdResult.user.district}, {createdResult.user.state}
                  </div>
                </div>
              </div>

              <div className="pt-2 flex flex-wrap gap-3">
                <Link to="/login" className="no-underline flex-1">
                  <Button variant="primary" size="md" className="w-full justify-center py-2.5 text-sm">
                    Proceed to Sign In
                  </Button>
                </Link>
              </div>
            </div>
          ) : (
            <div className="bg-white border border-slate-200 rounded-2xl shadow-card p-6 sm:p-8 space-y-6">
              <div>
                <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                  Create LandTrace AI Account
                </h1>
                <p className="text-sm text-slate-600 mt-1">
                  Select your workspace role and jurisdiction to register securely.
                </p>
              </div>

              {/* Account Type Cards */}
              <div className="space-y-2">
                <div className="lt-label">Workspace Role</div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {ROLE_OPTIONS.map((opt) => {
                    const Icon = opt.icon;
                    const active = accountType === opt.role;
                    return (
                      <button
                        key={opt.role}
                        type="button"
                        onClick={() => setAccountType(opt.role)}
                        className={`lt-role-card ${active ? "is-selected" : ""}`}
                      >
                        <div className="flex items-center gap-2 font-semibold text-xs text-slate-900 mb-1">
                          <Icon size={14} className={active ? "text-emerald-700" : "text-slate-500"} />
                          <span>{opt.label}</span>
                        </div>
                        <p className="text-[11px] text-slate-500 leading-snug">{opt.description}</p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {(accountType === "revenue_officer" || accountType === "administrator") && (
                <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950 flex items-start gap-2.5">
                  <ShieldAlert size={16} className="text-amber-700 shrink-0 mt-0.5" />
                  <div>
                    <strong>Governance Notice:</strong> Elevated{" "}
                    {accountType === "revenue_officer" ? "Revenue Officer" : "Administrator"} privileges require
                    administrative review. Your account activates immediately with Citizen access while your request
                    remains in pending verification status.
                  </div>
                </div>
              )}

              {errorMsg && (
                <div
                  role="alert"
                  className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800"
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
                      className="lt-input"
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
                      className="lt-input"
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
                    className="lt-input"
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
                      className="lt-select"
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
                      className="lt-select"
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
                        className="lt-input pr-10"
                        placeholder="Min 10 characters"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                      />
                      <button
                        type="button"
                        aria-label={showPassword ? "Hide password" : "Show password"}
                        onClick={() => setShowPassword((prev) => !prev)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded text-slate-500 hover:text-slate-900 border-0 bg-transparent cursor-pointer"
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
                        className="lt-input pr-10"
                        placeholder="Re-enter password"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                      />
                      <button
                        type="button"
                        aria-label={showConfirmPassword ? "Hide confirmation password" : "Show confirmation password"}
                        onClick={() => setShowConfirmPassword((prev) => !prev)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded text-slate-500 hover:text-slate-900 border-0 bg-transparent cursor-pointer"
                      >
                        {showConfirmPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                      </button>
                    </div>
                  </div>
                </div>

                <label className="flex items-start gap-2.5 text-xs text-slate-700 cursor-pointer pt-1">
                  <input
                    type="checkbox"
                    checked={termsAccepted}
                    onChange={(e) => setTermsAccepted(e.target.checked)}
                    className="mt-0.5 rounded border-slate-300 text-emerald-600 focus:ring-emerald-600"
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
                  className="w-full justify-center py-2.5 text-sm"
                  isLoading={submitting}
                >
                  Register Account
                </Button>
              </form>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
