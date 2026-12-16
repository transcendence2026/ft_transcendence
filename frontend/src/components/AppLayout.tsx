import { ReactNode, useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  Bell,
  X,
  Bookmark,
  ChefHat,
  Compass,
  LogOut,
  Menu,
  MessageCircle,
  Search,
  UserRound,
} from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { Footer } from "./Footer";
import { LanguageSwitcher } from "./LanguageSwitcher";
import { useTranslation } from "react-i18next";
import {
  getNotificationActionLabel,
  getNotificationMessage,
  getNotificationTypeLabel,
  navigateToNotification,
  useNotification,
} from "../../context/NotificationContext";

const API_BASE_URL =
  import.meta.env.VITE_API_URL !== undefined
    ? import.meta.env.VITE_API_URL
    : import.meta.env.DEV
      ? "http://localhost:3000"
      : "";

const NAV_ITEMS = [
  { id: "flux", label: "home", icon: Compass, href: "/dashboard" },
  { id: "curiosities", label: "explore", icon: Search, href: "/discover" },
  { id: "salons", label: "messages", icon: MessageCircle, href: "/chat" },
  { id: "atelier", label: "notifications", icon: Bell, href: "/notifications" },
];

interface AppLayoutProps {
  children: ReactNode;
  sidebarFooter?: ReactNode;
  isSaved?: boolean;
  onToggleSaved?: () => void;
  fullHeight?: boolean;
}

function getAvatarSrc(url?: string | null): string | null {
  if (!url || url === "default-avatar.png") return null;
  return url.startsWith("http") ? url : `${API_BASE_URL}${url}`;
}

export default function AppLayout({
  children,
  sidebarFooter,
  isSaved = false,
  onToggleSaved,
  fullHeight = false,
}: AppLayoutProps) {
  const { user, logout } = useAuth();
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const username = user?.username ?? t("common.user");
  const {
    notification,
    incomingNotification,
    markAllAsRead,
    markAsRead,
    dismissNotification,
    dismissAllNotifications,
    respondToFriendRequest,
    pendingRequestId,
  } = useNotification();
  const [isNotificationOpen, setIsNotificationOpen] = useState(false);
  const [isNavOpen, setIsNavOpen] = useState(false);
  const [notificationActionError, setNotificationActionError] = useState<string | null>(null);
  const [toastNotification, setToastNotification] = useState<typeof notification[number]>();
  const lastIncomingNotificationId = useRef(incomingNotification?.id);
  const unreadNotifications = notification.filter((item) => !item.read);

  useEffect(() => {
    setIsNavOpen(false);
    setIsNotificationOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (
      !incomingNotification ||
      incomingNotification.id === lastIncomingNotificationId.current
    ) {
      return;
    }

    lastIncomingNotificationId.current = incomingNotification.id;
    if (sessionStorage.getItem(`notification-toast:${incomingNotification.id}`)) return;

    sessionStorage.setItem(`notification-toast:${incomingNotification.id}`, "shown");
    setToastNotification(incomingNotification);
    const timeoutId = window.setTimeout(() => setToastNotification(undefined), 6000);
    return () => window.clearTimeout(timeoutId);
  }, [incomingNotification]);

  useEffect(() => {
    if (!isNotificationOpen && !isNavOpen) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setIsNotificationOpen(false);
      setIsNavOpen(false);
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [isNotificationOpen, isNavOpen]);

  useEffect(() => {
    if (!isNavOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [isNavOpen]);

  return (
    <div className={`relative flex w-full max-w-[100vw] overflow-x-clip bg-[#141312] font-['Liberation_Serif',serif] text-[#e6e1df] lg:pl-[288px] ${
      fullHeight ? "h-dvh overflow-hidden" : "min-h-screen"
    }`}>
      {toastNotification && (
        <div
          role="status"
          className="fixed top-4 right-4 z-50 w-[min(360px,calc(100vw-2rem))] border border-[#fabc4d]/30 bg-[#211f1e] p-4 shadow-2xl shadow-black/40 sm:top-5 sm:right-6"
        >
          <div className="flex items-start gap-3">
            <div className="mt-0.5 flex size-8 shrink-0 items-center justify-center border border-[#fabc4d]/30 bg-[#2b2a28] text-[#fabc4d]">
              <Bell aria-hidden="true" className="size-4" strokeWidth={1.5} />
            </div>
            <button
              type="button"
              className="min-w-0 flex-1 text-left"
              onClick={() => {
                void markAsRead(toastNotification.id);
                setToastNotification(undefined);
                navigateToNotification(navigate, toastNotification);
              }}
            >
              <p className="text-[10px] font-bold tracking-[1.8px] text-[#fabc4d] uppercase">
                {t("notifications.newNotification")}
              </p>
              <p className="mt-1 text-sm leading-5 text-[#e6e1df]">{getNotificationMessage(toastNotification, t)}</p>
              <p className="mt-2 text-[10px] tracking-[1px] text-[#a88a83] uppercase">
                {getNotificationActionLabel(toastNotification.type, t)}
              </p>
            </button>
            <button
              type="button"
              aria-label={t("notifications.closeNotification")}
              onClick={() => setToastNotification(undefined)}
              className="text-[#a88a83] transition-colors hover:text-[#e6e1df]"
            >
              <X aria-hidden="true" className="size-4" strokeWidth={1.5} />
            </button>
          </div>
          <div className="mt-3 h-px overflow-hidden bg-white/5">
            <div className="h-full w-full origin-left animate-[toast-progress_6s_linear_forwards] bg-[#fabc4d]/60" />
          </div>
        </div>
      )}
      {isNavOpen && (
        <button
          type="button"
          aria-label={t("navigation.closeNavigation")}
          className="fixed inset-0 z-30 bg-black/60 lg:hidden"
          onClick={() => setIsNavOpen(false)}
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-[min(288px,88vw)] flex-col justify-between border-r border-white/5 bg-[#0f0e0d] transition-transform duration-200 lg:w-[288px] lg:translate-x-0 ${
          isNavOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="min-h-0 flex-1 overflow-y-auto">
          <div className="flex h-[64px] items-center justify-between border-b border-white/5 px-5 sm:h-[80px] sm:px-6">
            <div>
              <p className="text-[11px] font-bold tracking-[2.75px] text-[#fabc4d] uppercase">
                {t("navigation.mainDashboard")}
              </p>
              <h2 className="text-[20px] font-bold tracking-[-0.5px] text-[#e6e1df]">{t("navigation.mySpace")}</h2>
            </div>
            <div className="flex items-center gap-2">
              <ChefHat aria-hidden="true" className="h-4 w-4 text-[#fabc4d]" strokeWidth={1.5} />
              <button
                type="button"
                aria-label={t("navigation.closeMenu")}
                onClick={() => setIsNavOpen(false)}
                className="flex size-8 items-center justify-center text-[#a88a83] hover:text-[#e6e1df] lg:hidden"
              >
                <X aria-hidden="true" className="size-4" strokeWidth={1.5} />
              </button>
            </div>
          </div>

          <div className="px-4 pt-6">
            <p className="px-3 pb-2 text-[11px] font-bold tracking-[2.2px] text-[#a88a83] uppercase">
              {t("navigation.menu")}
            </p>
            <nav aria-label={t("navigation.main")} className="flex flex-col gap-1">
              {NAV_ITEMS.map((item) => {
                const isActive = location.pathname === item.href;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setIsNavOpen(false);
                      navigate(item.href);
                    }}
                    className={`flex w-full items-center gap-3 py-2 text-left text-[12px] tracking-[0.6px] uppercase transition-colors ${
                      isActive
                        ? "border-l-2 border-[#ffb4a1] bg-[#2b2a28] pl-[18px] pr-3 text-[#ffb4a1]"
                        : "px-3 text-[#e0bfb7] hover:bg-white/5"
                    }`}
                  >
                    <item.icon aria-hidden="true" className="h-4 w-4 shrink-0" strokeWidth={1.5} />
                    <span>{t(`navigation.${item.label}`)}</span>
                  </button>
                );
              })}
            </nav>
          </div>
        </div>

        {sidebarFooter ?? <SidebarAccount onLogout={() => void logout()} />}
      </aside>

      <div className={`flex min-w-0 flex-1 flex-col ${fullHeight ? "min-h-0 overflow-hidden" : ""}`}>
        <header className="sticky top-0 z-10 flex h-[64px] shrink-0 items-center justify-between gap-3 border-b border-white/5 bg-[#141312]/85 px-3 backdrop-blur-md sm:h-[80px] sm:px-6">
          <div className="flex min-w-0 items-center gap-2 sm:gap-4">
            <button
              type="button"
              aria-label={t("navigation.openMenu")}
              aria-expanded={isNavOpen}
              onClick={() => setIsNavOpen(true)}
              className="flex size-9 shrink-0 items-center justify-center border border-white/5 bg-[#211f1e] hover:border-white/20 lg:hidden"
            >
              <Menu aria-hidden="true" className="size-4" strokeWidth={1.5} />
            </button>
            <div className="flex min-w-0 items-center gap-2 sm:gap-3">
              <ChefHat aria-hidden="true" className="hidden h-8 w-8 shrink-0 text-[#fabc4d] sm:block" strokeWidth={1.25} />
              <div className="min-w-0">
                <p className="truncate text-[18px] font-bold tracking-[-0.5px] text-[#e6e1df] sm:text-[20px]">TasteSync</p>
                <p className="hidden text-[11px] font-bold tracking-[2.2px] text-[#a88a83] uppercase sm:block">
                  {t("navigation.restaurantAndDishes")}
                </p>
              </div>
            </div>
            <div className="hidden items-center gap-1.5 border border-amber-500/10 bg-[#1d1b1a] px-3 py-1 md:flex">
              <span className="size-1.5 rounded-full bg-[#fabc4d]" />
              <span className="text-[11px] font-bold tracking-[1.98px] text-[#fabc4d] uppercase">
                {t("navigation.online")}
              </span>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2 sm:gap-4">
            <div className="relative flex items-center gap-1 border-r border-white/5 pr-2 sm:gap-2 sm:pr-4">
              <LanguageSwitcher />
              <button
                type="button"
                aria-label={t("notifications.savedItems")}
                aria-pressed={isSaved}
                onClick={onToggleSaved ?? (() => navigate("/dashboard"))}
                className="flex size-9 items-center justify-center hover:bg-white/5"
              >
                <Bookmark
                  aria-hidden="true"
                  className={`h-4 w-4 ${isSaved ? "fill-[#fabc4d] text-[#fabc4d]" : ""}`}
                  strokeWidth={1.5}
                />
              </button>
              <button
                type="button"
                onClick={() => setIsNotificationOpen((current) => !current)}
                aria-label={t("navigation.notifications")}
                aria-expanded={isNotificationOpen}
                className="relative flex size-9 items-center justify-center hover:bg-white/5"
              >
                <Bell aria-hidden="true" className="h-4 w-4" strokeWidth={1.5} />
                {unreadNotifications.length > 0 && (
                  <span className="absolute top-1.5 right-1.5 flex min-h-1.5 min-w-1.5 items-center justify-center rounded-full bg-[#ffb4a1] px-1 text-[8px] text-[#611300]">
                    {unreadNotifications.length > 9 ? "9+" : unreadNotifications.length}
                  </span>
                )}
              </button>
              {isNotificationOpen && (
                <div
                  role="dialog"
                  aria-label={t("notifications.preview")}
                  className="absolute top-[calc(100%+8px)] right-0 z-30 w-[min(360px,calc(100vw-1.5rem))] border border-white/10 bg-[#211f1e] p-4 text-left shadow-2xl shadow-black/40"
                >
                  <div className="flex items-start justify-between gap-4 border-b border-white/5 pb-3">
                    <div>
                      <p className="text-[11px] font-bold tracking-[2px] text-[#fabc4d] uppercase">
                        {t("notifications.center")}
                      </p>
                      <h2 className="mt-1 text-[20px] text-[#e6e1df]">{t("navigation.notifications")}</h2>
                    </div>
                    {notification.length > 0 && (
                      <div className="flex flex-col items-end gap-1">
                        {unreadNotifications.length > 0 && (
                          <button
                            type="button"
                            onClick={() => void markAllAsRead()}
                            className="text-[10px] tracking-[0.5px] text-[#a88a83] uppercase hover:text-[#fabc4d]"
                          >
                            {t("notifications.markAllRead")}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => void dismissAllNotifications()}
                          className="text-[10px] tracking-[0.5px] text-red-300 uppercase hover:text-red-200"
                        >
                          {t("notifications.deleteAll")}
                        </button>
                      </div>
                    )}
                  </div>
                  {notificationActionError && (
                    <p role="alert" className="border-b border-red-400/20 py-2 text-[12px] text-red-200">
                      {notificationActionError}
                    </p>
                  )}
                  <div className="max-h-64 overflow-y-auto py-2">
                    {notification.length === 0 ? (
                      <p className="py-5 text-center text-[12px] text-[#a88a83]">
                        {t("notifications.emptyPreview")}
                      </p>
                    ) : (
                      notification.slice(0, 5).map((item) => (
                        <div
                          key={item.id}
                          className={`flex items-start gap-2 border-b border-white/5 px-1 py-3 last:border-0 ${item.read ? "opacity-60" : ""}`}
                        >
                          <div className="min-w-0 flex-1">
                            <button
                              type="button"
                              className="w-full text-left"
                              onClick={() => {
                                void markAsRead(item.id);
                                setIsNotificationOpen(false);
                                navigateToNotification(navigate, item);
                              }}
                            >
                              <span className="block text-[12px] leading-5 text-[#e6e1df]">{getNotificationMessage(item, t)}</span>
                              <p className="mt-1 text-[10px] tracking-[0.6px] text-[#a88a83] uppercase">
                                {getNotificationTypeLabel(item.type, t)}
                              </p>
                            </button>
                            {item.type === "friend_request" && item.requestId && (
                              <span className="mt-2 flex gap-2">
                                <button
                                  type="button"
                                  disabled={pendingRequestId === item.requestId}
                                  onClick={() => {
                                    setNotificationActionError(null);
                                    void respondToFriendRequest(item.requestId!, "accept").catch((requestError) => {
                                      setNotificationActionError(
                                        requestError instanceof Error
                                          ? requestError.message
                                          : t("notifications.updateFriendRequestError"),
                                      );
                                    });
                                  }}
                                  className="border border-[#fabc4d]/40 px-2 py-1 text-[10px] tracking-[1px] text-[#fabc4d] uppercase disabled:opacity-50"
                                >
                                  {t("notifications.accept")}
                                </button>
                                <button
                                  type="button"
                                  disabled={pendingRequestId === item.requestId}
                                  onClick={() => {
                                    setNotificationActionError(null);
                                    void respondToFriendRequest(item.requestId!, "reject").catch((requestError) => {
                                      setNotificationActionError(
                                        requestError instanceof Error
                                          ? requestError.message
                                          : t("notifications.updateFriendRequestError"),
                                      );
                                    });
                                  }}
                                  className="border border-white/10 px-2 py-1 text-[10px] tracking-[1px] text-[#a88a83] uppercase disabled:opacity-50"
                                >
                                  {t("notifications.reject")}
                                </button>
                              </span>
                            )}
                          </div>
                          <button
                            type="button"
                            aria-label={t("notifications.dismiss")}
                            onClick={() => void dismissNotification(item.id)}
                            className="shrink-0 text-[#a88a83] transition-colors hover:text-[#e6e1df]"
                          >
                            <X aria-hidden="true" className="size-3.5" strokeWidth={1.5} />
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setIsNotificationOpen(false);
                      navigate("/notifications");
                    }}
                    className="mt-2 w-full border border-[#fabc4d]/30 bg-[#2b2a28] px-3 py-2 text-[11px] font-bold tracking-[1px] text-[#fabc4d] uppercase transition-colors hover:bg-[#fabc4d]/10"
                  >
                    {t("notifications.viewAll")}
                  </button>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => navigate("/profile")}
              className="flex items-center gap-2 pl-1 text-left transition-opacity hover:opacity-80 sm:gap-3 sm:pl-2"
            >
              <div className="hidden text-right sm:block">
                <p className="text-[12px] text-[#e6e1df]">{username}</p>
                <p className="text-[11px] font-bold tracking-[0.55px] text-[#a88a83] uppercase">
                  {t("navigation.myProfile")}
                </p>
              </div>
              {(() => {
                const avatarSrc = getAvatarSrc(user?.avatarUrl);

                return avatarSrc ? (
                    <img
                    src={avatarSrc}
                    alt={username}
                    className="size-8 rounded-full border border-white/10 object-cover"
                    />
                ) : (
                    <div className="flex size-8 items-center justify-center rounded-full bg-[#ffb4a1]">
                    <UserRound aria-hidden="true" className="size-3 text-[#611300]" strokeWidth={2} />
                    </div>
                );
                })()}
            </button>
          </div>
        </header>

        <div className="h-[4px] w-full shrink-0 bg-gradient-to-r from-transparent via-[#fabc4d]/40 to-transparent" />
        {children}
      </div>
    </div>
  );
}

export function SidebarAccount({ onLogout }: { onLogout: () => void }) {
  const { user } = useAuth();
  const { t } = useTranslation();
  const username = user?.username ?? "User";

  return (
    <div className="border-t border-white/5 bg-[#1d1b1a]/60 p-4">
      <div className="flex items-center justify-between border border-white/5 bg-[#211f1e] p-3">
        <div className="min-w-0">
          <p className="truncate text-[13px] font-bold text-[#e6e1df]">{username}</p>
          <p className="truncate text-[11px] text-[#a88a83]">{user?.email ?? `@${username}`}</p>
        </div>
        <button
          type="button"
          onClick={onLogout}
          title={t("app.logout")}
          aria-label={t("app.logout")}
          className="flex size-8 shrink-0 items-center justify-center border border-white/5 bg-[#141312] text-[#ffb4a1] transition-colors hover:border-[#ef6540]/40 hover:bg-[#ef6540]/10"
        >
          <LogOut aria-hidden="true" className="size-3.5" strokeWidth={1.75} />
        </button>
      </div>
      <Footer variant="sidebar" />
    </div>
  );
}
