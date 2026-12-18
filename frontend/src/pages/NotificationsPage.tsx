import { useCallback, useEffect, useState } from "react";
import { motion } from "framer-motion";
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

const CATEGORIES = [
  { id: "all", label: "All Categories" },
  { id: "document", label: "Document OCR" },
  { id: "verification", label: "Verification" },
  { id: "spatial", label: "Spatial" },
  { id: "system", label: "System" },
];

export function NotificationsPage() {
  const { accessToken } = useAuth();
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [markingAll, setMarkingAll] = useState(false);
  const [markingId, setMarkingId] = useState<number | null>(null);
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
    setMarkingId(id);
    setError(null);
    try {
      await markNotificationRead(accessToken, id);
      setItems((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to mark alert as read.");
    } finally {
      setMarkingId(null);
    }
  };

  const handleMarkAll = async () => {
    if (!accessToken) return;
    setMarkingAll(true);
    setError(null);
    try {
      await markAllNotificationsRead(accessToken);
      setItems((prev) => prev.map((n) => ({ ...n, is_read: true })));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to mark all alerts as read.");
    } finally {
      setMarkingAll(false);
    }
  };

  const visible = items.filter((item) => {
    if (unreadOnly && item.is_read) return false;
    if (categoryFilter !== "all" && item.category.toLowerCase() !== categoryFilter) return false;
    return true;
  });

  const unreadCount = items.filter((i) => !i.is_read).length;

  return (
    <DashboardShell
      title="Notifications"
      subtitle="Full alert history for document OCR, spatial reviews, merges, and account authorizations"
      breadcrumb="Notifications"
      actions={
        <Button
          variant="secondary"
          size="sm"
          isLoading={markingAll}
          disabled={unreadCount === 0}
          onClick={() => void handleMarkAll()}
        >
          <CheckCheck size={14} />
          Mark All Read
        </Button>
      }
    >
      <ModuleGuideBanner
        whatItDoes="Shows persistent workspace alerts generated when documents finish OCR, verification decisions change, or duplicates are merged."
        whyNeeded="Helps track status updates cleanly without checking every page manually."
        howToUse="Filter by category or Unread Only, then mark alerts read as you review them."
        requiredInputs="None — alerts are created automatically by your verified actions."
        whatHappensNext="Marked alerts synchronize immediately with your top navigation bell."
      />

      {error ? (
        <div className="lt-alert lt-alert--error" role="alert">
          <span>{error}</span>
        </div>
      ) : null}

      <Card
        elevated3d
        eyebrow="ALERT LOG"
        title={`Notifications (${total})`}
        description={`${unreadCount} unread in current view`}
        actions={
          <label className="inline-flex items-center gap-2 text-xs font-medium text-[#F8FAF5] cursor-pointer">
            <input
              type="checkbox"
              checked={unreadOnly}
              onChange={(e) => setUnreadOnly(e.target.checked)}
              className="accent-[#10B981]"
            />
            <span>Unread only</span>
          </label>
        }
      >
        <div className="flex flex-wrap gap-1.5 mb-4">
          {CATEGORIES.map((cat) => {
            const active = categoryFilter === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategoryFilter(cat.id)}
                className={`relative px-3 py-1.5 rounded-full text-xs font-medium border transition-colors cursor-pointer ${
                  active
                    ? "text-[#042419] font-semibold border-transparent"
                    : "bg-[#071D16]/75 text-[#A7B8AC] border-[#D4AF37]/25 hover:border-[#D4AF37] hover:text-[#F5D77A]"
                }`}
              >
                {active ? (
                  <motion.span
                    layoutId="notif-cat-pill"
                    transition={{ type: "spring", stiffness: 450, damping: 32 }}
                    aria-hidden="true"
                    className="absolute inset-0 rounded-full bg-[#10B981] lt-3d-pill -z-0"
                  />
                ) : null}
                <span className="relative z-10">{cat.label}</span>
              </button>
            );
          })}
        </div>

        {loading ? (
          <div className="text-xs text-[#A7B8AC] py-4">Loading notifications...</div>
        ) : visible.length === 0 ? (
          <EmptyState
            icon={<Bell size={20} />}
            title={unreadOnly || categoryFilter !== "all" ? "No matching notifications" : "No notifications yet"}
            description="Alerts appear here whenever land records, documents, or spatial reviews change."
          />
        ) : (
          <div className="space-y-2.5">
            {visible.map((item) => (
              <div
                key={item.id}
                className={`rounded-xl border p-4 flex flex-wrap items-start justify-between gap-3 transition-colors ${
                  item.is_read
                    ? "border-[#D4AF37]/20 bg-[#071D16]/65 text-[#A7B8AC]"
                    : "border-[#10B981]/45 bg-[#10382A] text-[#F8FAF5] shadow-xs"
                }`}
              >
                <div className="space-y-1 min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-semibold text-[#F8FAF5]">{item.title}</span>
                    <Badge variant={item.is_read ? "neutral" : "emerald"}>
                      {item.category.toUpperCase()}
                    </Badge>
                    {!item.is_read ? <Badge variant="gold">UNREAD</Badge> : null}
                  </div>
                  <p className="text-xs leading-relaxed text-[#A7B8AC]">{item.message}</p>
                  <div className="text-[11px] font-mono text-[#F5D77A]">
                    {new Date(item.created_at).toLocaleString()}
                  </div>
                </div>
                {!item.is_read ? (
                  <Button
                    variant="secondary"
                    size="sm"
                    isLoading={markingId === item.id}
                    onClick={() => void handleMarkRead(item.id)}
                  >
                    <CheckCircle2 size={13} />
                    Mark Read
                  </Button>
                ) : null}
              </div>
            ))}

            <div className="flex items-center justify-between pt-3 border-t border-[#D4AF37]/18 text-xs text-[#A7B8AC]">
              <span className="font-mono">Page {page}</span>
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
