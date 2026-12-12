import { useCallback, useEffect, useState } from "react";
import { Bell, CheckCheck, CheckCircle2 } from "lucide-react";
import { Badge, Button, Card } from "../components/design-system";
import { EmptyState } from "../components/dashboard/DashboardStates";
import { ModuleGuideBanner } from "../components/dashboard/ModuleGuideBanner";
import { useAuth } from "../context/AuthContext";
import { DashboardShell } from "../layouts/DashboardShell";
import {
  fetchNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  type NotificationItem,
} from "../services/api";

export function NotificationsPage() {
  const { accessToken } = useAuth();
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadNotifications = useCallback(async () => {
    if (!accessToken) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetchNotifications(accessToken, page);
      setItems(res.items);
      setTotal(res.total);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load notifications.");
    } finally {
      setLoading(false);
    }
  }, [accessToken, page]);

  useEffect(() => {
    void loadNotifications();
  }, [loadNotifications]);

  const handleMarkRead = async (id: number) => {
    if (!accessToken) return;
    await markNotificationRead(accessToken, id);
    setItems((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)));
  };

  const handleMarkAll = async () => {
    if (!accessToken) return;
    await markAllNotificationsRead(accessToken);
    setItems((prev) => prev.map((n) => ({ ...n, is_read: true })));
  };

  const visible = unreadOnly ? items.filter((i) => !i.is_read) : items;

  return (
    <DashboardShell
      title="Notifications"
      subtitle="Full alert history for document OCR, spatial reviews, merges, and account authorizations"
      breadcrumb="Notifications"
      actions={
        <Button variant="secondary" size="sm" onClick={() => void handleMarkAll()}>
          <CheckCheck size={14} />
          Mark All Read
        </Button>
      }
    >
      <ModuleGuideBanner
        whatItDoes="Shows persistent workspace alerts generated when documents finish OCR, verification decisions change, or duplicates are merged."
        whyNeeded="Helps track status updates cleanly without checking every page manually."
        howToUse="Toggle Unread Only or mark alerts read as you review them."
        requiredInputs="None — alerts are created automatically by your verified actions."
        whatHappensNext="Marked alerts synchronize immediately with your top navigation bell."
      />

      {error ? (
        <div className="lt-alert lt-alert--error" role="alert">
          <span>{error}</span>
        </div>
      ) : null}

      <Card
        eyebrow="ALERT LOG"
        title={`Notifications (${total})`}
        actions={
          <label className="inline-flex items-center gap-2 text-xs text-slate-700">
            <input
              type="checkbox"
              checked={unreadOnly}
              onChange={(e) => setUnreadOnly(e.target.checked)}
            />
            <span>Unread only</span>
          </label>
        }
      >
        {loading ? (
          <div className="text-xs text-slate-500 py-4">Loading notifications...</div>
        ) : visible.length === 0 ? (
          <EmptyState
            icon={<Bell size={20} />}
            title={unreadOnly ? "No unread notifications" : "No notifications yet"}
            description="Alerts appear here whenever land records, documents, or reviews change."
          />
        ) : (
          <div className="space-y-2.5">
            {visible.map((item) => (
              <div
                key={item.id}
                className={`rounded-lg border p-3.5 flex flex-wrap items-start justify-between gap-3 ${
                  item.is_read
                    ? "border-slate-200 bg-white text-slate-600"
                    : "border-emerald-200 bg-emerald-50/40 text-slate-900"
                }`}
              >
                <div className="space-y-1 min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-semibold text-slate-900">{item.title}</span>
                    <Badge variant={item.is_read ? "neutral" : "emerald"}>
                      {item.category.toUpperCase()}
                    </Badge>
                  </div>
                  <p className="text-xs leading-relaxed text-slate-600">{item.message}</p>
                  <div className="text-[11px] text-slate-400">
                    {new Date(item.created_at).toLocaleString()}
                  </div>
                </div>
                {!item.is_read ? (
                  <Button variant="secondary" size="sm" onClick={() => void handleMarkRead(item.id)}>
                    <CheckCircle2 size={13} />
                    Mark Read
                  </Button>
                ) : null}
              </div>
            ))}

            <div className="flex items-center justify-between pt-2 text-xs text-slate-600">
              <span>Page {page}</span>
              <div className="flex gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  Previous
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={items.length < 12}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                </Button>
              </div>
            </div>
          </div>
        )}
      </Card>
    </DashboardShell>
  );
}
