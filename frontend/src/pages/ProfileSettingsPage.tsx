import { useEffect, useState, type FormEvent } from "react";
import { motion } from "framer-motion";
import { CheckCircle2, Globe2, RefreshCw, ShieldCheck, Sparkles, User as UserIcon } from "lucide-react";
import { Badge, Button, Card } from "../components/design-system";
import { ModuleGuideBanner } from "../components/dashboard/ModuleGuideBanner";
import { useAuth } from "../context/AuthContext";
import { INDIAN_STATES, STATE_DISTRICTS } from "../data/indianRegions";
import { DashboardShell } from "../layouts/DashboardShell";

const LANG_PREF_KEY = "landtrace_pref_lang_v1";

export function ProfileSettingsPage() {
  const { user, saveProfile, refreshUserSession } = useAuth();

  const [fullName, setFullName] = useState(user?.full_name || "");
  const [mobile, setMobile] = useState(user?.mobile_number || "");
  const [stateVal, setStateVal] = useState(user?.state || INDIAN_STATES[0]);
  const [districtVal, setDistrictVal] = useState(
    user?.district || (STATE_DISTRICTS[user?.state || INDIAN_STATES[0]]?.[0] ?? "")
  );

  const [preferredLang, setPreferredLang] = useState<"auto" | "en" | "ta">(() => {
    try {
      const saved = window.localStorage.getItem(LANG_PREF_KEY);
      if (saved === "en" || saved === "ta" || saved === "auto") return saved;
    } catch {
      // Ignore storage fallback
    }
    return "auto";
  });

  const [saving, setSaving] = useState(false);
  const [rotating, setRotating] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    setFullName(user.full_name || "");
    setMobile(user.mobile_number || "");
    setStateVal(user.state || INDIAN_STATES[0]);
    setDistrictVal(user.district || (STATE_DISTRICTS[user.state || INDIAN_STATES[0]]?.[0] ?? ""));
  }, [user]);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await saveProfile({
        full_name: fullName.trim(),
        mobile_number: mobile.trim(),
        state: stateVal,
        district: districtVal,
      });
      setToast("Profile & jurisdiction preferences updated.");
      setTimeout(() => setToast(null), 3500);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save profile.");
    } finally {
      setSaving(false);
    }
  };

  const handleLanguageChange = (next: "auto" | "en" | "ta") => {
    setPreferredLang(next);
    try {
      window.localStorage.setItem(LANG_PREF_KEY, next);
    } catch {
      // Ignore storage error
    }
    setToast(`Preferred assistant language saved (${next === "ta" ? "தமிழ்" : next === "en" ? "English" : "Auto-Detect"}).`);
    setTimeout(() => setToast(null), 3000);
  };

  const handleRotateSession = async () => {
    setRotating(true);
    setError(null);
    try {
      const ok = await refreshUserSession();
      if (ok) {
        setToast("Session token rotated securely.");
        setTimeout(() => setToast(null), 3500);
      } else {
        setError("Session refresh failed.");
      }
    } finally {
      setRotating(false);
    }
  };

  return (
    <DashboardShell
      title="User Profile & Settings"
      subtitle="Manage your personal contact details, regional jurisdiction, language preferences, and session security"
      breadcrumb="Profile & Settings"
    >
      <ModuleGuideBanner
        whatItDoes="Updates your LandTrace AI profile, jurisdiction defaults, language preference, and lets you inspect your verified role and session security."
        whyNeeded="Works identically for Citizens, Revenue Officers, and Administrators in one dedicated account settings screen."
        howToUse="Edit your details below and click Save Changes."
        requiredInputs="Full Name, mobile number, State, and District."
        whatHappensNext="Updated region and contact preferences take effect across Land Records and Citizen Portfolio filters immediately."
      />

      {toast ? (
        <div className="lt-alert lt-alert--success" role="status">
          <CheckCircle2 size={16} />
          <span>{toast}</span>
        </div>
      ) : null}
      {error ? (
        <div className="lt-alert lt-alert--error" role="alert">
          <span>{error}</span>
        </div>
      ) : null}

      <div className="grid lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 space-y-5">
          <Card eyebrow="ACCOUNT DETAILS" title="Profile Information" icon={<UserIcon size={16} />}>
            <form onSubmit={handleSave} className="space-y-4 text-xs">
              <div className="grid sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="lt-label" htmlFor="prof-fullname">Full Name</label>
                  <input
                    id="prof-fullname"
                    required
                    className="lt-input"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                  />
                </div>
                <div>
                  <label className="lt-label" htmlFor="prof-email">Email Address (Read-only)</label>
                  <input
                    id="prof-email"
                    disabled
                    className="lt-input bg-[#071D16]/60 text-[#A7B8AC]"
                    value={user?.email || ""}
                  />
                </div>
                <div>
                  <label className="lt-label" htmlFor="prof-mobile">Mobile Number</label>
                  <input
                    id="prof-mobile"
                    required
                    className="lt-input lt-mono"
                    value={mobile}
                    onChange={(e) => setMobile(e.target.value)}
                  />
                </div>
                <div>
                  <label className="lt-label" htmlFor="prof-role">Account Role</label>
                  <input
                    id="prof-role"
                    disabled
                    className="lt-input bg-[#071D16]/60 text-[#F5D77A] uppercase"
                    value={(user?.role || "citizen").replace("_", " ")}
                  />
                </div>
                <div>
                  <label className="lt-label" htmlFor="prof-state">State</label>
                  <select
                    id="prof-state"
                    aria-label="Profile State"
                    className="lt-select"
                    value={stateVal}
                    onChange={(e) => {
                      setStateVal(e.target.value);
                      setDistrictVal(STATE_DISTRICTS[e.target.value]?.[0] ?? "");
                    }}
                  >
                    {INDIAN_STATES.map((st) => (
                      <option key={st} value={st}>{st}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="lt-label" htmlFor="prof-district">District</label>
                  <select
                    id="prof-district"
                    aria-label="Profile District"
                    className="lt-select"
                    value={districtVal}
                    onChange={(e) => setDistrictVal(e.target.value)}
                  >
                    {(STATE_DISTRICTS[stateVal] ?? []).map((dist) => (
                      <option key={dist} value={dist}>{dist}</option>
                    ))}
                  </select>
                </div>
              </div>

              <Button type="submit" variant="primary" isLoading={saving}>
                <UserIcon size={14} />
                Save Changes
              </Button>
            </form>
          </Card>

          <Card
            elevated3d
            eyebrow="WORKSPACE PREFERENCES"
            title="Language & Onboarding Controls"
            description="Configure default AI Assistant language and reopen first-time orientation anytime."
            icon={<Globe2 size={16} />}
          >
            <div className="space-y-4 text-xs">
              <div>
                <div className="lt-label mb-2">Default AI Land Assistant Language</div>
                <div className="flex flex-wrap gap-2">
                  {[
                    { id: "auto" as const, label: "Auto-Detect (EN / தமிழ்)" },
                    { id: "en" as const, label: "English" },
                    { id: "ta" as const, label: "தமிழ் (Tamil)" },
                  ].map((opt) => {
                    const active = preferredLang === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => handleLanguageChange(opt.id)}
                        className={`relative px-3 py-1.5 rounded-lg border text-xs font-medium cursor-pointer transition-colors ${
                          active
                            ? "text-[#042419] font-semibold border-transparent"
                            : "bg-[#071D16]/75 text-[#A7B8AC] border-[#D4AF37]/25 hover:border-[#D4AF37] hover:text-[#F5D77A]"
                        }`}
                      >
                        {active ? (
                          <motion.span
                            layoutId="pref-lang-pill"
                            transition={{ type: "spring", stiffness: 440, damping: 32 }}
                            aria-hidden="true"
                            className="absolute inset-0 rounded-lg bg-[#10B981] lt-3d-pill -z-0"
                          />
                        ) : null}
                        <span className="relative z-10">{opt.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="pt-3 border-t border-[#D4AF37]/18 flex flex-wrap items-center justify-between gap-3">
                <div className="text-[#A7B8AC]">
                  Want to revisit the welcome walkthrough popup on your next dashboard load?
                </div>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    if (user?.id) {
                      window.localStorage.removeItem(`landtrace_onboarding_seen_v1_${user.id}`);
                    }
                    setToast("Onboarding tour reset for next dashboard visit.");
                    setTimeout(() => setToast(null), 3000);
                  }}
                >
                  <Sparkles size={13} /> Reset Onboarding Guide
                </Button>
              </div>
            </div>
          </Card>
        </div>

        <div className="lg:col-span-5 space-y-4">
          <Card elevated3d eyebrow="SECURITY & PRIVACY" title="Access & Session Status" icon={<ShieldCheck size={16} />}>
            <div className="space-y-3 text-xs text-[#A7B8AC]">
              <div className="flex items-center justify-between py-2 border-b border-[#D4AF37]/18">
                <span>Role Status</span>
                <Badge variant="emerald">{(user?.verification_status || "verified").replace("_", " ").toUpperCase()}</Badge>
              </div>
              <div className="flex items-center justify-between py-2 border-b border-[#D4AF37]/18">
                <span>AI Privacy Protection</span>
                <span className="inline-flex items-center gap-1 font-semibold text-[#10B981]">
                  <ShieldCheck size={14} /> Local DB Isolation
                </span>
              </div>
              <div className="flex items-center justify-between py-2 border-b border-[#D4AF37]/18">
                <span>Member Since</span>
                <span className="font-mono text-[#F5D77A]">
                  {user?.created_at ? new Date(user.created_at).toLocaleDateString() : "Active"}
                </span>
              </div>
              <p className="text-[#A7B8AC] leading-relaxed pt-1">
                Sessions use short-lived 15-minute access tokens paired with rotating SHA-256 refresh tokens.
                Private documents and records never leave your authenticated backend session automatically.
              </p>
              <Button variant="secondary" size="sm" isLoading={rotating} onClick={() => void handleRotateSession()}>
                <RefreshCw size={13} />
                Rotate Session Token Now
              </Button>
            </div>
          </Card>
        </div>
      </div>
    </DashboardShell>
  );
}
