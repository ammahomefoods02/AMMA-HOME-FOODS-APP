import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import {
  ArrowLeft,
  Bell,
  Check,
  CheckCheck,
  Clock,
  Package,
  RefreshCw,
  Tag,
  Truck,
  WalletCards,
} from "lucide-react";

import { useAuth } from "@/context/AuthContext";
import BottomNav from "@/components/BottomNav";
import { apiJson } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";
import { formatISTDateTime } from "@/lib/dateTime";

interface CustomerNotification {
  _id: string;
  order_id?: string;
  order_number?: string;
  status: string;
  title: string;
  message: string;
  created_at: string;
  read_at?: string | null;
  type?: string;
  campaign_id?: string;
  image_url?: string;
  cta_link?: string;
  cta_text?: string;
}

interface NotificationResponse {
  notifications?: CustomerNotification[];
  unread_count?: number;
}

function statusLabel(status: string): string {
  return status
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}
function statusIcon(status: string) {
  const value = status.toLowerCase();
  if (value.includes("marketing")) return Tag;
  if (value.includes("payment")) return WalletCards;
  if (["shipped", "in_transit", "out_for_delivery"].includes(value)) return Truck;
  if (value === "delivered" || value === "payment_collected") return Check;
  if (value === "pending" || value === "payment_pending") return Clock;
  return Package;
}

function formatDate(value: string): string {
  return formatISTDateTime(value, "Recently");
}

export default function Notifications() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { toast } = useToast();

  const [notifications, setNotifications] = useState<CustomerNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadNotifications = useCallback(async (silent = false) => {
    if (!silent) {
      setLoading(true);
      setError(null);
    }
    try {
      const data = await apiJson<NotificationResponse>("/notifications/mine");
      setNotifications(Array.isArray(data.notifications) ? data.notifications : []);
      setUnreadCount(Math.max(0, Number(data.unread_count || 0)));
    } catch (loadError) {
      if (!silent) {
        setError(loadError instanceof Error ? loadError.message : "Unable to load notifications.");
      }
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!user) {
      navigate("/login", { replace: true });
      return;
    }
    void loadNotifications();
  }, [user, navigate, loadNotifications]);

  useEffect(() => {
    if (!user) return;
    const refreshVisibleNotifications = () => {
      if (document.visibilityState === "visible") {
        void loadNotifications(true);
      }
    };
    window.addEventListener("ahf:notifications-updated", refreshVisibleNotifications);
    document.addEventListener("visibilitychange", refreshVisibleNotifications);
    const interval = window.setInterval(refreshVisibleNotifications, 20000);
    return () => {
      window.removeEventListener("ahf:notifications-updated", refreshVisibleNotifications);
      document.removeEventListener("visibilitychange", refreshVisibleNotifications);
      window.clearInterval(interval);
    };
  }, [user, loadNotifications]);

  const markRead = async (notification: CustomerNotification) => {
    if (notification.read_at) return;
    try {
      await apiJson(`/notifications/${encodeURIComponent(notification._id)}/read`, {
        method: "POST",
      });
      setNotifications((current) =>
        current.map((item) =>
          item._id === notification._id
            ? { ...item, read_at: new Date().toISOString() }
            : item,
        ),
      );
      setUnreadCount((current) => Math.max(0, current - 1));
    } catch (markError) {
      toast({
        title: markError instanceof Error ? markError.message : "Unable to update notification.",
        variant: "destructive",
      });
    }
  };

  const markAllRead = async () => {
    if (saving || unreadCount === 0) return;
    setSaving(true);
    try {
      await apiJson("/notifications/read-all", { method: "POST" });
      setNotifications((current) =>
        current.map((item) => ({ ...item, read_at: item.read_at || new Date().toISOString() })),
      );
      setUnreadCount(0);
      toast({ title: "All notifications marked as read." });
    } catch (markError) {
      toast({
        title: markError instanceof Error ? markError.message : "Unable to update notifications.",
        variant: "destructive",
      });
    } finally {
      setSaving(false);
    }
  };

  if (!user) return null;

  return (
    <div className="min-h-screen bg-[#f8f7f1] pb-28">
      <header className="gradient-brand safe-top relative overflow-hidden rounded-b-[2rem] px-4 pb-6 pt-3">
        <div className="pointer-events-none absolute -right-10 -top-12 h-36 w-36 rounded-full bg-[#e3c36f]/15 blur-2xl" />
        <div className="relative z-10 flex items-center gap-3">
          <motion.button
            whileTap={{ scale: 0.9 }}
            type="button"
            onClick={() => navigate(-1)}
            aria-label="Go back"
            className="flex h-10 w-10 items-center justify-center rounded-2xl border border-white/15 bg-white/10 text-white"
          >
            <ArrowLeft className="h-5 w-5" />
          </motion.button>
          <div className="min-w-0 flex-1">
            <p className="text-[9px] font-semibold uppercase tracking-[0.16em] text-[#e5c877]">
              Account updates
            </p>
            <h1 className="font-display text-2xl font-bold text-white">Notifications</h1>
          </div>
          <div className="rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-[10px] font-semibold text-white/85">
            {unreadCount} unread
          </div>
        </div>
      </header>

      <main className="px-4 pt-5">
        <div className="mb-4 flex items-center justify-between gap-3">
          <p className="text-xs text-[#7b857d]">
            Order, payment, delivery and promotional updates
          </p>
          <div className="flex shrink-0 items-center gap-2">
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={() => void markAllRead()}
                disabled={saving}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#dfe5de] bg-white px-3 text-[10px] font-semibold text-[#39764d] disabled:opacity-50"
              >
                <CheckCheck className="h-3.5 w-3.5" />
                {saving ? "Saving…" : "Read all"}
              </button>
            )}
            <button
              type="button"
              onClick={() => void loadNotifications()}
              disabled={loading}
              aria-label="Refresh notifications"
              className="flex h-[38px] w-[38px] items-center justify-center rounded-xl border border-[#dfe5de] bg-white text-[#39764d] disabled:opacity-50"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            </button>
          </div>
        </div>

        {loading && notifications.length === 0 ? (
          <div className="flex min-h-[45vh] items-center justify-center rounded-[1.6rem] border border-[#e2e8e0] bg-white/75 p-8 text-center text-sm text-[#68766d]">
            Loading your notifications…
          </div>
        ) : error ? (
          <div className="rounded-[1.6rem] border border-[#e2e8e0] bg-white/85 p-7 text-center">
            <p className="font-semibold text-[#31453a]">Unable to load notifications</p>
            <p className="mt-2 break-words text-xs text-[#7b857d]">{error}</p>
            <button
              type="button"
              onClick={() => void loadNotifications()}
              className="mt-4 min-h-[44px] rounded-xl bg-[#1f5b3a] px-5 text-xs font-semibold text-white"
            >
              Try Again
            </button>
          </div>
        ) : notifications.length === 0 ? (
          <div className="flex min-h-[45vh] flex-col items-center justify-center rounded-[1.6rem] border border-dashed border-[#d9e1d8] bg-white/65 p-8 text-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[#edf4ec] text-[#39764d]">
              <Bell className="h-8 w-8" />
            </div>
            <h2 className="mt-4 font-display text-xl font-bold text-[#293a30]">No notifications yet</h2>
            <p className="mt-2 max-w-xs text-sm leading-6 text-[#7b857d]">
              Order updates and promotional offers from Amma Home Foods will appear here.
            </p>
            <button
              type="button"
              onClick={() => navigate("/orders")}
              className="mt-5 min-h-[44px] rounded-xl bg-[#1f5b3a] px-5 text-xs font-semibold text-white"
            >
              View My Orders
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            {notifications.map((notification, index) => {
              const Icon = statusIcon(notification.status);
              const isUnread = !notification.read_at;
              return (
                <motion.article
                  key={notification._id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: Math.min(index * 0.025, 0.2) }}
                  className={`rounded-[1.5rem] border p-4 shadow-[0_10px_28px_rgba(38,72,50,0.05)] ${isUnread ? "border-[#cbdcc9] bg-white" : "border-white bg-white/65"}`}
                >
                  <div className="flex items-start gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#edf4ec] text-[#39764d]">
                      <Icon className="h-5 w-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <h2 className="text-sm font-bold text-[#293a30]">{notification.title}</h2>
                        {isUnread && <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-[#39764d]" aria-label="Unread" />}
                      </div>
                      <p className="mt-1 text-xs leading-5 text-[#657268]">{notification.message}</p>
                      {notification.image_url && /^https:\/\//i.test(notification.image_url) && (
                        <img src={notification.image_url} alt="Amma Home Foods offer" className="mt-3 aspect-[16/9] w-full rounded-xl object-cover" />
                      )}
                      <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] text-[#89938b]">
                        <span>{statusLabel(notification.status)}</span>
                        {notification.order_number && <span>Order {notification.order_number}</span>}
                        <span>{formatDate(notification.created_at)}</span>
                      </div>
                      <div className="mt-3 flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            void markRead(notification);
                            const isMarketing = notification.type === "marketing_campaign" || notification.type === "custom_marketing" || notification.status === "marketing_campaign";
                            if (!isMarketing) {
                              navigate("/orders");
                            } else if (notification.campaign_id) {
                              navigate(`/campaign/${encodeURIComponent(notification.campaign_id)}`);
                            } else {
                              const params = new URLSearchParams({
                                title: notification.title,
                                body: notification.message,
                                image: notification.image_url || "",
                                cta: notification.cta_text || "Shop Amma Home Foods",
                                url: notification.cta_link || "/home",
                              });
                              navigate(`/message?${params.toString()}`);
                            }
                          }}
                          className="min-h-[38px] rounded-xl bg-[#1f5b3a] px-4 text-[10px] font-semibold text-white"
                        >
                          {notification.type === "marketing_campaign" || notification.type === "custom_marketing" || notification.status === "marketing_campaign" ? "View offer" : "View Orders"}
                        </button>
                        {isUnread && (
                          <button
                            type="button"
                            onClick={() => void markRead(notification)}
                            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#dfe5de] px-3 text-[10px] font-semibold text-[#536159]"
                          >
                            <Check className="h-3.5 w-3.5" />
                            Mark read
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </motion.article>
              );
            })}
          </div>
        )}
      </main>

      <BottomNav />
    </div>
  );
}
