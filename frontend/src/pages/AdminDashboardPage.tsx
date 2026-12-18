import { useCallback, useEffect, useState } from "react";
import {
  Activity,
  CheckCircle2,
  Database,
  FileText,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  Users,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Badge, Button, Card, ConfirmModal, KpiTile } from "../components/design-system";
import { SkeletonGrid } from "../components/dashboard/DashboardStates";
import { useAuth } from "../context/AuthContext";
import { DashboardShell } from "../layouts/DashboardShell";
import {
  authorizeUserByAdmin,
  fetchAdminAuditLogs,
  fetchAdminDashboard,
  fetchAdminUsers,
  type AdminDashboardStats,
  type AuditLogItem,
  type UserProfile,
  type UserRole,
  type VerificationStatus,
} from "../services/api";

export function AdminDashboardPage() {
  const { accessToken } = useAuth();

  const [stats, setStats] = useState<AdminDashboardStats | null>(null);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogItem[]>([]);
  const [userSearch, setUserSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [auditSearch, setAuditSearch] = useState("");

  const [loading, setLoading] = useState(true);
  const [updatingUserId, setUpdatingUserId] = useState<number | null>(null);
  const [confirmToggleUser, setConfirmToggleUser] = useState<UserProfile | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const loadAdminData = useCallback(async () => {
    if (!accessToken) return;
    setLoading(true);
    setError(null);
    try {
      const [dash, userDir, logs] = await Promise.all([
        fetchAdminDashboard(accessToken),
        fetchAdminUsers(accessToken, { q: userSearch, role: roleFilter }),
        fetchAdminAuditLogs(accessToken, { q: auditSearch }),
      ]);
      setStats(dash);
      setUsers(userDir.items);
      setAuditLogs(logs.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load admin control center.");
    } finally {
      setLoading(false);
    }
  }, [accessToken, auditSearch, roleFilter, userSearch]);

  useEffect(() => {
    void loadAdminData();
  }, [loadAdminData]);

  const handleAuthorize = async (
    target: UserProfile,
    role: UserRole,
    verificationStatus: VerificationStatus,
    isActive: boolean
  ) => {
    if (!accessToken) return;
    setUpdatingUserId(target.id);
    setError(null);
    try {
      await authorizeUserByAdmin(accessToken, target.id, {
        role,
        verification_status: verificationStatus,
        is_active: isActive,
      });
      setToast(
        `Updated ${target.email} → ${role.replace("_", " ").toUpperCase()} (${verificationStatus}).`
      );
      setTimeout(() => setToast(null), 4000);
      await loadAdminData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to update authorization.");
    } finally {
      setUpdatingUserId(null);
    }
  };

  const pendingAccounts = users.filter(
    (u) => u.verification_status === "pending_verification"
  );

  return (
    <DashboardShell
      title="Government Land Intelligence Control Center"
      subtitle="Sovereign user authorization, district spatial telemetry, and immutable system audit"
      accentVariant="gold"
    >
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

      {loading && !stats ? (
        <SkeletonGrid count={5} />
      ) : (
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          <KpiTile
            label="Platform Users"
            value={stats?.total_users ?? 0}
            meta="Registered identities"
            accent="blue"
            icon={<Users size={15} />}
          />
          <KpiTile
            label="Registry Land Records"
            value={stats?.total_land_records ?? 0}
            meta={`${stats?.total_demo_records ?? 0} demo flagged`}
            accent="emerald"
            icon={<Database size={15} />}
          />
          <KpiTile
            label="Uploaded Documents"
            value={stats?.total_uploaded_documents ?? 0}
            meta="SHA-256 verified files"
            accent="cyan"
            icon={<FileText size={15} />}
          />
          <KpiTile
            label="Pending Officer Approvals"
            value={stats?.pending_officer_approvals ?? 0}
            meta="Awaiting role clearance"
            accent="violet"
            icon={<UserCheck size={15} />}
          />
          <KpiTile
            label="Suspicious Indicators"
            value={stats?.suspicious_records ?? 0}
            meta="Flagged / High risk parcels"
            accent="rose"
            icon={<ShieldAlert size={15} />}
          />
        </section>
      )}

      {/* Pending Officer Authorizations + District Chart */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-5">
          <Card
            eyebrow="OFFICER AUTHORIZATION DESK"
            title="Pending Privileged Requests"
            description="Only Administrators may promote verified applicants to Revenue Officer or Administrator."
          >
            {pendingAccounts.length === 0 ? (
              <div className="text-sm font-medium text-[#10B981] flex items-center gap-2">
                <ShieldCheck size={16} />
                All privileged account requests have been processed.
              </div>
            ) : (
              <div className="space-y-3">
                {pendingAccounts.map((u) => (
                  <div
                    key={u.id}
                    className="rounded-xl border border-[#10B981]/38 bg-[#071D16]/75 p-3.5 space-y-2.5"
                  >
                    <div className="flex justify-between items-start gap-2">
                      <div>
                        <div className="text-sm font-semibold text-[#F8FAF5]">{u.full_name}</div>
                        <div className="font-mono text-xs text-[#F5D77A]">{u.email}</div>
                        <div className="text-xs text-[#A7B8AC] mt-0.5">
                          {u.district}, {u.state}
                        </div>
                      </div>
                      <Badge variant="amber">
                        REQ: {u.requested_role.replace("_", " ").toUpperCase()}
                      </Badge>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Button
                        variant="primary"
                        size="sm"
                        disabled={updatingUserId === u.id}
                        onClick={() =>
                          void handleAuthorize(u, u.requested_role, "verified", true)
                        }
                      >
                        Approve {u.requested_role.replace("_", " ")}
                      </Button>
                      <Button
                        variant="secondary"
                        size="sm"
                        disabled={updatingUserId === u.id}
                        onClick={() => void handleAuthorize(u, "citizen", "rejected", true)}
                      >
                        Deny & Keep Citizen
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>

        <div className="xl:col-span-7">
          <Card
            eyebrow="DISTRICT LAND ANALYTICS"
            title="District Verification & Risk Telemetry"
            description="Real-time aggregation across registered and synthetic demonstration parcels."
          >
            <div style={{ width: "100%", height: "280px" }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={stats?.district_analytics ?? []}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(167, 184, 172, 0.18)" />
                  <XAxis dataKey="district" stroke="#A7B8AC" fontSize={12} />
                  <YAxis stroke="#A7B8AC" fontSize={12} allowDecimals={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#0B2B20",
                      border: "1px solid rgba(212, 175, 55, 0.4)",
                      borderRadius: "10px",
                      color: "#F8FAF5",
                      fontSize: "12px",
                    }}
                  />
                  <Legend />
                  <Bar dataKey="verified_count" name="Verified" fill="#10B981" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="pending_count" name="Pending" fill="#D4AF37" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="flagged_count" name="Flagged" fill="#ef4444" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </div>
      </div>

      {/* User Management & Audit Logs */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-7">
          <Card
            eyebrow="USER MANAGEMENT"
            title="Platform Identity Directory"
            description="Search accounts, adjust roles, or deactivate compromised credentials."
          >
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row gap-3">
                <input
                  aria-label="Search platform users"
                  className="lt-input flex-1"
                  placeholder="Search by name, email, or district..."
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                />
                <select
                  aria-label="Filter users by role"
                  className="lt-select sm:w-48"
                  value={roleFilter}
                  onChange={(e) => setRoleFilter(e.target.value)}
                >
                  <option value="">All Roles</option>
                  <option value="citizen">Citizen</option>
                  <option value="revenue_officer">Revenue Officer</option>
                  <option value="administrator">Administrator</option>
                </select>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-[#D4AF37]/25 font-mono text-[#F5D77A] uppercase">
                      <th className="py-2.5 pr-3">User</th>
                      <th className="py-2.5 pr-3">Role</th>
                      <th className="py-2.5 pr-3">Status</th>
                      <th className="py-2.5">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#A7B8AC]/15">
                    {users.map((u) => (
                      <tr key={u.id}>
                        <td className="py-3 pr-3">
                          <div className="font-semibold text-[#F8FAF5]">{u.full_name}</div>
                          <div className="font-mono text-[#A7B8AC]">{u.email}</div>
                        </td>
                        <td className="py-3 pr-3">
                          <Badge variant={u.role === "administrator" ? "gold" : u.role === "revenue_officer" ? "cyan" : "emerald"}>
                            {u.role.replace("_", " ").toUpperCase()}
                          </Badge>
                        </td>
                        <td className="py-3 pr-3">
                          <Badge variant={u.is_active ? "emerald" : "rose"}>
                            {u.is_active ? "ACTIVE" : "DISABLED"}
                          </Badge>
                        </td>
                        <td className="py-3">
                          <div className="flex gap-1.5 flex-wrap">
                            {u.role !== "revenue_officer" ? (
                              <Button
                                variant="ghost"
                                size="sm"
                                disabled={updatingUserId === u.id}
                                onClick={() =>
                                  void handleAuthorize(u, "revenue_officer", "verified", u.is_active)
                                }
                              >
                                Set Officer
                              </Button>
                            ) : null}
                            <Button
                              variant={u.is_active ? "danger" : "secondary"}
                              size="sm"
                              disabled={updatingUserId === u.id}
                              onClick={() => {
                                if (u.is_active) {
                                  setConfirmToggleUser(u);
                                } else {
                                  void handleAuthorize(u, u.role, u.verification_status, true);
                                }
                              }}
                            >
                              {u.is_active ? "Suspend" : "Activate"}
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </Card>
        </div>

        <div className="xl:col-span-5">
          <Card
            eyebrow="SYSTEM AUDIT MONITORING"
            title="Immutable Audit Log Stream"
            description="Every verification decision, document upload, and role mutation."
          >
            <div className="space-y-3">
              <input
                aria-label="Filter audit logs"
                className="lt-input"
                placeholder="Filter audit logs by action, actor, or target..."
                value={auditSearch}
                onChange={(e) => setAuditSearch(e.target.value)}
              />
              <div className="space-y-2 max-h-[440px] overflow-y-auto pr-1">
                {auditLogs.map((log) => (
                  <div
                    key={log.id}
                    className="rounded-xl border border-[#D4AF37]/20 bg-[#071D16]/75 p-3 text-xs space-y-1"
                  >
                    <div className="flex justify-between items-center gap-2">
                      <span className="font-mono text-[#10B981] flex items-center gap-1.5">
                        <Activity size={12} /> {log.action}
                      </span>
                      <span className="font-mono text-[11px] text-[#A7B8AC]">
                        {new Date(log.created_at).toLocaleString()}
                      </span>
                    </div>
                    <div className="text-[#A7B8AC]">
                      {log.actor_email} ({log.actor_role}) →{" "}
                      <span className="font-mono text-[#F5D77A]">{log.target_id}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </Card>
        </div>
      </div>
      <ConfirmModal
        open={Boolean(confirmToggleUser)}
        title="Suspend Platform Account"
        description={
          confirmToggleUser
            ? `Suspend ${confirmToggleUser.email}? This immediately blocks new logins for this identity without deleting any parcels or audit history.`
            : ""
        }
        confirmLabel="Suspend User"
        variant="danger"
        busy={confirmToggleUser ? updatingUserId === confirmToggleUser.id : false}
        onCancel={() => setConfirmToggleUser(null)}
        onConfirm={() => {
          if (!confirmToggleUser) return;
          const target = confirmToggleUser;
          setConfirmToggleUser(null);
          void handleAuthorize(target, target.role, target.verification_status, false);
        }}
      />
    </DashboardShell>
  );
}
