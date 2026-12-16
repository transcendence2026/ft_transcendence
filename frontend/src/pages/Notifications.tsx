import AppLayout, { SidebarAccount } from "../components/AppLayout";
import { useAuth } from "../../context/AuthContext";
import {
  getNotificationActionLabel,
  getNotificationMessage,
  getNotificationTypeLabel,
  navigateToNotification,
  useNotification,
} from "../../context/NotificationContext";
import { useNavigate } from "react-router-dom";
import { useState } from "react";
import { X } from "lucide-react";
import { useTranslation } from "react-i18next";

export default function Notifications() {
  const { t } = useTranslation();
  const { logout } = useAuth();
  const navigate = useNavigate();
  const {
    notification,
    markAllAsRead,
    markAsRead,
    dismissNotification,
    dismissAllNotifications,
    respondToFriendRequest,
    pendingRequestId,
    error,
  } = useNotification();
  const [actionError, setActionError] = useState<string | null>(null);

  const openNotification = (item: (typeof notification)[number]) => {
    void markAsRead(item.id);
    navigateToNotification(navigate, item);
  };

  const updateFriendRequest = async (requestId: string, action: "accept" | "reject") => {
    setActionError(null);
    try {
      await respondToFriendRequest(requestId, action);
    } catch (requestError) {
      setActionError(
        requestError instanceof Error ? requestError.message : t("notifications.updateFriendRequestError"),
      );
    }
  };

  return (
    <AppLayout sidebarFooter={<SidebarAccount onLogout={() => void logout()} />}>
      <main className="flex-1 bg-[#0f0e0d] p-6 lg:p-8">
        <div className="mx-auto max-w-4xl">
          <div className="mb-6 flex flex-wrap items-end justify-between gap-4 border-b border-white/5 pb-5">
            <div>
              <p className="text-[11px] font-bold tracking-[2.75px] text-[#fabc4d] uppercase">
                {t("notifications.center")}
              </p>
              <h1 className="mt-1 text-[30px] tracking-[-0.5px] text-[#e6e1df]">{t("navigation.notifications")}</h1>
              <p className="mt-2 text-sm text-[#a88a83]">
                {t("notifications.stayUpdated")}
              </p>
            </div>
            {notification.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {notification.some((item) => !item.read) && (
                  <button
                    type="button"
                    onClick={() => void markAllAsRead()}
                    className="border border-white/10 bg-[#211f1e] px-3 py-2 text-[11px] tracking-[1px] text-[#a88a83] uppercase transition-colors hover:border-[#fabc4d]/40 hover:text-[#fabc4d]"
                  >
                    {t("notifications.markAllRead")}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => void dismissAllNotifications()}
                  className="border border-red-500/30 bg-red-950/30 px-3 py-2 text-[11px] tracking-[1px] text-red-300 uppercase transition-colors hover:border-red-400/50 hover:bg-red-950/50"
                >
                  {t("notifications.deleteAll")}
                </button>
              </div>
            )}
          </div>

          <section className="border border-white/5 bg-[#1d1b1a]">
            {actionError && (
              <p role="alert" className="border-b border-red-400/20 bg-red-950/20 px-5 py-3 text-sm text-red-200">
                {actionError}
              </p>
            )}
            {error && (
              <p role="alert" className="border-b border-red-400/20 bg-red-950/20 px-5 py-3 text-sm text-red-200">
                {error}
              </p>
            )}
            {notification.length === 0 ? (
              <div className="px-6 py-16 text-center">
                <p className="text-[11px] font-bold tracking-[2px] text-[#fabc4d] uppercase">
                  {t("notifications.allCaughtUp")}
                </p>
                <h2 className="mt-2 text-xl text-[#e6e1df]">{t("notifications.emptyTitle")}</h2>
                <p className="mt-2 text-sm text-[#a88a83]">
                  {t("notifications.emptyDescription")}
                </p>
              </div>
            ) : (
              <div>
                {notification.map((item) => (
                    <div
                      key={item.id}
                      className={`flex w-full items-start gap-4 border-b border-white/5 p-5 text-left transition-colors last:border-0 hover:bg-[#211f1e] ${
                        item.read ? "opacity-60" : ""
                      }`}
                    >
                      <span
                        className={`mt-1 size-2 shrink-0 rounded-full ${
                          item.read ? "bg-[#a88a83]/40" : "bg-[#ffb4a1]"
                        }`}
                      />
                      <button
                        type="button"
                        onClick={() => openNotification(item)}
                        className="min-w-0 flex-1 text-left"
                      >
                        <span className="block text-sm leading-6 text-[#e6e1df]">
                          {getNotificationMessage(item, t)}
                        </span>
                        <span className="mt-1 block text-[10px] tracking-[1px] text-[#a88a83] uppercase">
                          {getNotificationTypeLabel(item.type, t)}
                          {" · "}
                          {getNotificationActionLabel(item.type, t)}
                        </span>
                      </button>
                      <span className="flex shrink-0 items-center gap-3">
                        {item.type === "friend_request" && item.requestId && (
                          <span className="flex gap-2">
                            <button
                              type="button"
                              disabled={pendingRequestId === item.requestId}
                              onClick={() => void updateFriendRequest(item.requestId!, "accept")}
                              className="border border-[#fabc4d]/40 px-2 py-1 text-[10px] tracking-[1px] text-[#fabc4d] uppercase disabled:opacity-50"
                            >
                              {t("notifications.accept")}
                            </button>
                            <button
                              type="button"
                              disabled={pendingRequestId === item.requestId}
                              onClick={() => void updateFriendRequest(item.requestId!, "reject")}
                              className="border border-white/10 px-2 py-1 text-[10px] tracking-[1px] text-[#a88a83] uppercase disabled:opacity-50"
                            >
                              {t("notifications.reject")}
                            </button>
                          </span>
                        )}
                        {!item.read && (
                          <span className="text-[10px] tracking-[1px] text-[#fabc4d] uppercase">
                            {t("notifications.new")}
                          </span>
                        )}
                        <button
                          type="button"
                          aria-label={t("notifications.dismiss")}
                          onClick={() => void dismissNotification(item.id)}
                          className="text-[#a88a83] transition-colors hover:text-[#e6e1df]"
                        >
                          <X aria-hidden="true" className="size-4" strokeWidth={1.5} />
                        </button>
                      </span>
                    </div>
                  ))}
              </div>
            )}
          </section>
        </div>
      </main>
    </AppLayout>
  );
}
