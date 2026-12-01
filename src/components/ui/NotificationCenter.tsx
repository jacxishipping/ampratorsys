"use client";

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { Bell, X, Check, AlertCircle, RefreshCw } from 'lucide-react';
import Drawer from '@/components/design-system/Drawer';
import { IconButton } from '@/components/design-system';
import { JacxiButton } from '@/components/design-system/JacxiButton';
import Tooltip from '@/components/design-system/Tooltip';
import { toast } from '@/components/design-system';

interface Notification {
  id: string;
  title: string;
  description: string;
  type: "INFO" | "SUCCESS" | "WARNING" | "ERROR";
  origin: "system" | "direct";
  createdAt: string;
  read: boolean;
  link?: string;
  sender?: {
    id: string;
    name: string | null;
    email: string;
    role: string;
  } | null;
}

interface NotificationsResponse {
  data: Notification[];
  unreadCount: number;
}

export function NotificationCenter() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const fetchNotifications = useCallback(() =>
    fetch('/api/notifications')
      .then(async (response) => {
        if (!response.ok) throw new Error('Unable to load notifications');
        const data = (await response.json()) as NotificationsResponse;
        if (!Array.isArray(data.data)) throw new Error('Invalid notification response');
        return data;
      })
      .then((data) => {
        setNotifications(data.data);
        setUnreadCount(
          typeof data.unreadCount === 'number'
            ? data.unreadCount
            : data.data.filter((notification) => !notification.read).length,
        );
        setLoadError(null);
      })
      .catch(() => setLoadError('Unable to load notifications. Please try again.'))
      .finally(() => setLoading(false)),
  []);

  const refreshNotifications = () => {
    setLoading(true);
    void fetchNotifications();
  };

  useEffect(() => {
    fetchNotifications();

    const stream = new EventSource("/api/notifications/stream");
    const refreshFromStream = () => {
      fetchNotifications();
    };

    stream.addEventListener("notification", refreshFromStream);
    stream.addEventListener("connected", refreshFromStream);
    stream.onerror = () => {
      fetchNotifications();
    };

    // Keep a slower polling fallback for environments where SSE is interrupted.
    const interval = setInterval(fetchNotifications, 60000);

    return () => {
      clearInterval(interval);
      stream.removeEventListener("notification", refreshFromStream);
      stream.removeEventListener("connected", refreshFromStream);
      stream.close();
    };
  }, [fetchNotifications]);

  const markAsRead = async (id: string) => {
    // Optimistic update
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, read: true } : n)),
    );
    setUnreadCount((prev) => Math.max(0, prev - 1));

    try {
      const response = await fetch("/api/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
      });
      if (!response.ok) throw new Error('Unable to mark notification as read');
    } catch {
      toast.error('Unable to mark notification as read. Please try again.');
      void fetchNotifications();
    }
  };

  const markAllAsRead = async () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    setUnreadCount(0);

    try {
      const response = await fetch("/api/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ markAll: true }),
      });
      if (!response.ok) throw new Error('Unable to mark notifications as read');
      toast.success("All notifications marked as read");
    } catch {
      toast.error("Failed to mark all as read");
      void fetchNotifications();
    }
  };

  const deleteNotification = async (id: string) => {
    setNotifications((prev) => prev.filter((n) => n.id !== id));
    if (notifications.find((n) => n.id === id && !n.read)) {
      setUnreadCount((prev) => Math.max(0, prev - 1));
    }

    try {
      const response = await fetch(`/api/notifications?id=${id}`, {
        method: "DELETE",
      });
      if (!response.ok) throw new Error('Unable to delete notification');
    } catch {
      toast.error("Failed to delete notification");
      void fetchNotifications();
    }
  };

  const getNotificationIcon = (type: string) => {
    switch (type) {
      case "SUCCESS":
        return <Check className="w-4 h-4 text-[var(--success-dark)]" aria-hidden="true" />;
      case "WARNING":
        return <AlertCircle className="w-4 h-4 text-[var(--warning-dark)]" aria-hidden="true" />;
      case "ERROR":
        return <AlertCircle className="w-4 h-4 text-[var(--error-dark)]" aria-hidden="true" />;
      default:
        return <Bell className="w-4 h-4 text-[var(--accent-gold-text)]" aria-hidden="true" />;
    }
  };

  const formatTimestamp = (dateStr: string) => {
    const date = new Date(dateStr);
    const now = new Date();
    const diff = now.getTime() - date.getTime();
    const minutes = Math.floor(diff / 60000);
    const hours = Math.floor(diff / 3600000);
    const days = Math.floor(diff / 86400000);

    if (minutes < 1) return "Just now";
    if (minutes < 60) return `${minutes}m ago`;
    if (hours < 24) return `${hours}h ago`;
    return `${days}d ago`;
  };

  const getSenderLabel = (notification: Notification) => {
    if (!notification.sender) {
      return null;
    }

    return notification.sender.name || notification.sender.email;
  };

  const getOriginLabel = (notification: Notification) =>
    notification.origin === "system" ? "System update" : "Direct message";

  const getOriginStyles = (notification: Notification) => {
    if (notification.origin === "system") {
      return {
        color: "var(--info-dark)",
        backgroundColor: "rgba(var(--info-rgb), 0.10)",
        borderColor: "rgba(var(--info-rgb), 0.18)",
      };
    }

    return {
      color: "var(--accent-gold-text)",
      backgroundColor: "rgba(var(--accent-gold-rgb), 0.12)",
      borderColor: "rgba(var(--accent-gold-rgb), 0.2)",
    };
  };

  return (
    <>
      <Tooltip title="Notifications">
        <span className="relative inline-flex">
          {/* Same treatment as every other header icon button (Settings,
              Export, Quick Actions): transparent, secondary text, neutral
              hover. IconButton defaults to variant="primary", i.e. a solid
              gold square — that was the odd one out in the top bar. */}
          <JacxiButton
            type="button"
            variant="outline"
            tone="primary"
            onClick={() => setOpen(true)}
            aria-label={unreadCount > 0 ? `Notifications, ${unreadCount} unread` : 'Notifications'}
            aria-haspopup="dialog"
            aria-expanded={open}
            style={{ fontFamily: 'inherit' }}
            className="!h-11 !w-11 !min-h-11 !min-w-11 md:!h-9 md:!w-9 md:!min-h-9 md:!min-w-9 !rounded-lg !border-0 !bg-transparent !p-1.5 !text-[var(--text-secondary)] hover:!bg-[rgba(var(--border-rgb),0.4)] hover:!text-[var(--text-primary)] !shadow-none"
          >
            <Bell className="w-5 h-5" aria-hidden="true" />
          </JacxiButton>
          {unreadCount > 0 && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute -right-0.5 -top-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-[var(--error)] px-1 text-[0.625rem] font-bold leading-none text-white"
            >
              {unreadCount > 99 ? '99+' : unreadCount}
            </span>
          )}
        </span>
      </Tooltip>

      <Drawer
        anchor="right"
        open={open}
        onClose={() => setOpen(false)}
        size="sm"
        title="Notifications"
        description={loadError ? 'Updates unavailable' : loading ? 'Checking for updates…' : `${unreadCount} unread`}
        contentSx={{ padding: 0 }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] px-4 py-2">
          <button type="button" onClick={refreshNotifications} disabled={loading} className="inline-flex min-h-11 items-center gap-2 rounded-lg px-2 text-sm font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--background)] disabled:opacity-50">
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin motion-reduce:animate-none' : ''}`} aria-hidden="true" />
            Refresh notifications
          </button>
          {unreadCount > 0 && (
            <button type="button" onClick={markAllAsRead} className="inline-flex min-h-11 items-center rounded-lg px-2 text-sm font-medium text-[var(--accent-gold-text)] underline-offset-4 hover:underline">
              Mark all read
            </button>
          )}
        </div>
        {loadError && (
          <div role="alert" className="mx-4 my-3 rounded-xl border border-[rgba(var(--error-rgb),0.3)] bg-[rgba(var(--error-rgb),0.08)] p-4 text-sm text-[var(--error-dark)]">
            <p>{loadError}</p>
            <button type="button" onClick={refreshNotifications} disabled={loading} className="mt-2 inline-flex min-h-11 items-center rounded-lg px-2 font-semibold underline underline-offset-4 disabled:opacity-50">Try again</button>
          </div>
        )}
        {/* Notifications List */}
        <div className="min-h-0 flex-1" aria-busy={loading}>
          {loading ? (
            <div role="status" className="flex items-center justify-center gap-2 px-4 py-8 text-sm text-[var(--text-secondary)]">
              <RefreshCw className="h-5 w-5 animate-spin motion-reduce:animate-none" aria-hidden="true" />
              Loading notifications…
            </div>
          ) : notifications.length === 0 ? (
            !loadError && <div className="flex flex-col items-center justify-center px-6 py-10 text-center">
              <Bell className="mb-3 h-8 w-8 text-[var(--text-secondary)]" aria-hidden="true" />
              <p className="text-sm font-semibold text-[var(--text-primary)]">No notifications yet</p>
              <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">Shipment updates and messages from your team will appear here.</p>
            </div>
          ) : (
            <ul className="divide-y divide-[var(--border)]">
              {notifications.map((notification) => (
                <li key={notification.id} className="relative">
                  <button
                  type="button"
                  aria-labelledby={`notification-title-${notification.id}`}
                  aria-describedby={`notification-description-${notification.id}`}
                  className="flex min-h-11 w-full gap-3 p-4 pr-16 text-left transition-colors hover:bg-[var(--background)] focus-visible:-outline-offset-2"
                  style={{
                    backgroundColor: notification.read
                      ? "transparent"
                      : "rgba(var(--accent-gold-rgb), 0.05)",
                  }}
                  onClick={() => {
                    if (!notification.read) markAsRead(notification.id);
                    if (notification.link) {
                      setOpen(false);
                      router.push(notification.link);
                    }
                  }}
                >
                    <span className="mt-0.5 shrink-0">
                      {getNotificationIcon(notification.type)}
                    </span>
                    <span className="min-w-0 flex-1 break-words [overflow-wrap:anywhere]">
                            <span
                              id={`notification-title-${notification.id}`}
                              className="block text-sm text-[var(--text-primary)]"
                              style={{ fontWeight: notification.read ? 500 : 700 }}
                            >
                              {notification.title}
                              {!notification.read && <span className="sr-only"> (unread)</span>}
                            </span>
                            <span
                              className="mt-1 inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium"
                              style={getOriginStyles(notification)}
                            >
                              {getOriginLabel(notification)}
                            </span>
                      <span id={`notification-description-${notification.id}`} className="mt-2 block text-sm leading-relaxed text-[var(--text-secondary)]">
                        {notification.description}
                      </span>
                      {getSenderLabel(notification) && (
                        <span className="mt-2 block text-xs text-[var(--text-secondary)]">
                          {notification.origin === "system"
                            ? "Triggered by "
                            : "From "}
                          {getSenderLabel(notification)}
                        </span>
                      )}
                      <span className="mt-1 block text-xs text-[var(--text-secondary)]">
                        {formatTimestamp(notification.createdAt)}
                      </span>
                    </span>
                </button>
                <IconButton variant="ghost" size="sm" onClick={() => deleteNotification(notification.id)} ariaLabel={`Delete notification: ${notification.title}`} icon={<X className="h-4 w-4" aria-hidden="true" />} className="!absolute right-2 top-2 !h-11 !w-11 !min-h-11 !min-w-11" />
              </li>
            ))}
            </ul>
          )}
        </div>
      </Drawer>
    </>
  );
}
