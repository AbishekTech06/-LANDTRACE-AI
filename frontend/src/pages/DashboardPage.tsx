import { useEffect, useState, type FormEvent } from "react";
import { Link, Navigate } from "react-router-dom";
import {
  CheckCircle2,
  Compass,
  LogOut,
  RefreshCw,
  ShieldCheck,
  UserCheck,
} from "lucide-react";
import { Badge, Button, Card, KpiTile } from "../components/design-system";
import { useAuth } from "../context/AuthContext";
import { INDIAN_STATES, STATE_DISTRICTS } from "../data/indianRegions";

export function DashboardPage() {
  const {
    user,
    isAuthenticated,
    isBootstrapping,
    logout,
    refreshUserSession,
    saveProfile,
  } = useAuth();

  const [fullName, setFullName] = useState("");
  const [mobileNumber, setMobileNumber] = useState("");
  const [stateName, setStateName] = useState("Karnataka");
  const [district, setDistrict] = useState("Bengaluru Urban");
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (user) {
      setFullName(user.full_name);
      setMobileNumber(user.mobile_number);
      setStateName(user.state);
      setDistrict(user.district);
    }
  }, [user]);

  if (isBootstrapping) {
    return (
      <div className="lt-shell" style={{ display: "grid", placeItems: "center", minHeight: "100vh" }}>
        <Badge variant="gold" pulse>
          VERIFYING SESSION TELEMETRY...
        </Badge>
      </div>
    );
  }

  if (!isAuthenticated || !user) {
    return <Navigate to="/login" replace />;
  }

  const districtChoices = STATE_DISTRICTS[stateName] ?? [district];

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setStatusMsg(null);
    setErrorMsg(null);
    try {
      await saveProfile({
        full_name: fullName.trim(),
        mobile_number: mobileNumber.trim(),
        state: stateName,
        district,
      });
      setStatusMsg("Profile jurisdiction metadata updated.");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to update profile.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="lt-shell">
      <header className="lt-topbar">
        <div className="lt-topbar-inner">
          <Link to="/" className="lt-brand">
            <div className="lt-brand-mark" aria-hidden="true">
              <Compass size={19} color="var(--lt-gold-400)" />
            </div>
            <div>
              <div className="lt-brand-title">
                <span>LandTrace AI</span>
                <Badge variant="emerald">AUTHENTICATED</Badge>
              </div>
              <div className="lt-brand-subtitle">Identity & Jurisdiction Console</div>
            </div>
          </Link>

          <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
            <Link to="/workbench" className="lt-btn lt-btn--secondary lt-btn--sm">
              Spatial Workbench
            </Link>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => void refreshUserSession()}
            >
              <RefreshCw size={14} />
              Rotate Token
            </Button>
            <Button variant="secondary" size="sm" onClick={() => void logout()}>
              <LogOut size={14} />
              Sign Out
            </Button>
          </div>
        </div>
      </header>

      <main className="lt-container" style={{ display: "grid", gap: "22px" }}>
        <section className="lt-kpi-grid">
          <KpiTile
            label="Active Role"
            value={user.role.replace("_", " ").toUpperCase()}
            meta={`Requested: ${user.requested_role.replace("_", " ")}`}
            accent={user.role === "citizen" ? "emerald" : "gold"}
            badge={<UserCheck size={14} color="var(--lt-gold-400)" />}
          />
          <KpiTile
            label="Verification Status"
            value={user.verification_status === "verified" ? "VERIFIED" : "PENDING"}
            meta={
              user.verification_status === "pending_verification"
                ? "Awaiting Administrator clearance"
                : "Standard registry clearance active"
            }
            accent={user.verification_status === "verified" ? "emerald" : "amber"}
            badge={<ShieldCheck size={14} color="var(--lt-emerald-400)" />}
          />
          <KpiTile
            label="Jurisdiction"
            value={user.district}
            meta={user.state}
            accent="cyan"
          />
        </section>

        <Card
          eyebrow="USER PROFILE"
          title={user.full_name}
          description={user.email}
        >
          <form onSubmit={(e) => void handleSave(e)} style={{ display: "grid", gap: "16px" }}>
            {statusMsg ? (
              <div className="lt-alert lt-alert--success">
                <CheckCircle2 size={16} />
                <span>{statusMsg}</span>
              </div>
            ) : null}
            {errorMsg ? (
              <div className="lt-alert lt-alert--error">
                <span>{errorMsg}</span>
              </div>
            ) : null}

            <div className="lt-grid-2">
              <div>
                <label className="lt-label" htmlFor="dash-name">Full Name</label>
                <input
                  id="dash-name"
                  className="lt-input"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  required
                />
              </div>
              <div>
                <label className="lt-label" htmlFor="dash-mobile">Mobile Number</label>
                <input
                  id="dash-mobile"
                  className="lt-input lt-mono"
                  value={mobileNumber}
                  onChange={(e) => setMobileNumber(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="lt-grid-2">
              <div>
                <label className="lt-label" htmlFor="dash-state">State</label>
                <select
                  id="dash-state"
                  className="lt-select"
                  value={stateName}
                  onChange={(e) => {
                    const nextState = e.target.value;
                    setStateName(nextState);
                    const nextList = STATE_DISTRICTS[nextState] ?? [];
                    if (nextList.length > 0) setDistrict(nextList[0]);
                  }}
                >
                  {INDIAN_STATES.map((st) => (
                    <option key={st} value={st}>{st}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="lt-label" htmlFor="dash-district">District</label>
                <select
                  id="dash-district"
                  className="lt-select"
                  value={district}
                  onChange={(e) => setDistrict(e.target.value)}
                >
                  {districtChoices.map((d) => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <Button type="submit" variant="primary" disabled={saving}>
                {saving ? "Saving..." : "Save Profile Changes"}
              </Button>
            </div>
          </form>
        </Card>
      </main>
    </div>
  );
}
