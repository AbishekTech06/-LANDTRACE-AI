import { useState, type FormEvent } from "react";
import { CheckCircle2, RefreshCw, ShieldCheck, User as UserIcon } from "lucide-react";
import { Badge, Button, Card } from "../components/design-system";
import { ModuleGuideBanner } from "../components/dashboard/ModuleGuideBanner";
import { useAuth } from "../context/AuthContext";
import { INDIAN_STATES, STATE_DISTRICTS } from "../data/indianRegions";
import { DashboardShell } from "../layouts/DashboardShell";

export function ProfileSettingsPage() {
  const { user, saveProfile, refreshUserSession } = useAuth();

  const [fullName, setFullName] = useState(user?.full_name || "");
  const [mobile, setMobile] = useState(user?.mobile_number || "");
  const [stateVal, setStateVal] = useState(user?.state || INDIAN_STATES[0]);
  const [districtVal, setDistrictVal] = useState(
    user?.district || (STATE_DISTRICTS[user?.state || INDIAN_STATES[0]]?.[0] ?? "")
  );

  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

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

  return (
    <DashboardShell
      title="User Profile & Settings"
      subtitle="Manage your personal contact details, regional jurisdiction, and session security"
      breadcrumb="Profile & Settings"
    >
      <ModuleGuideBanner
        whatItDoes="Updates your LandTrace AI profile, jurisdiction defaults, and lets you inspect your verified role and session security."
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
        <div className="lg:col-span-7">
          <Card eyebrow="ACCOUNT DETAILS" title="Profile Information">
            <form onSubmit={handleSave} className="space-y-4 text-xs">
              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="lt-label">Full Name</label>
                  <input
                    required
                    className="lt-input"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                  />
                </div>
                <div>
                  <label className="lt-label">Email Address (Read-only)</label>
                  <input disabled className="lt-input bg-slate-100 text-slate-500" value={user?.email || ""} />
                </div>
                <div>
                  <label className="lt-label">Mobile Number</label>
                  <input
                    required
                    className="lt-input"
                    value={mobile}
                    onChange={(e) => setMobile(e.target.value)}
                  />
                </div>
                <div>
                  <label className="lt-label">Account Role</label>
                  <input
                    disabled
                    className="lt-input bg-slate-100 text-slate-500 uppercase"
                    value={(user?.role || "citizen").replace("_", " ")}
                  />
                </div>
                <div>
                  <label className="lt-label">State</label>
                  <select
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
                  <label className="lt-label">District</label>
                  <select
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
        </div>

        <div className="lg:col-span-5 space-y-4">
          <Card eyebrow="SECURITY & PRIVACY" title="Access & Session Status">
            <div className="space-y-3 text-xs text-slate-700">
              <div className="flex items-center justify-between py-1.5 border-b border-slate-100">
                <span>Role Status</span>
                <Badge variant="emerald">{(user?.verification_status || "verified").replace("_", " ").toUpperCase()}</Badge>
              </div>
              <div className="flex items-center justify-between py-1.5 border-b border-slate-100">
                <span>AI Privacy Protection</span>
                <span className="inline-flex items-center gap-1 font-medium text-emerald-700">
                  <ShieldCheck size={14} /> Local DB Isolation
                </span>
              </div>
              <div className="flex items-center justify-between py-1.5 border-b border-slate-100">
                <span>Member Since</span>
                <span>{user?.created_at ? new Date(user.created_at).toLocaleDateString() : "Active"}</span>
              </div>
              <p className="text-slate-600 leading-relaxed pt-1">
                Sessions use short-lived 15-minute access tokens paired with rotating SHA-256 refresh tokens.
                Private documents and records never leave your authenticated backend session automatically.
              </p>
              <Button variant="secondary" size="sm" onClick={() => void refreshUserSession()}>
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
