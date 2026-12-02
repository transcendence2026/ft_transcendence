import AppLayout, { SidebarAccount } from "../components/AppLayout";
import { useAuth } from "../../context/AuthContext";
import { useNotification } from "../../context/NotificationContext";
import {
  getNotificationDestination,
  getNotificationMessage,
  getNotificationTypeLabel,
} from "../../context/NotificationContext";
import { useNavigate } from "react-router-dom";
import { useState } from "react";

export default function Notifications() {
  const { logout } = useAuth();
  const navigate = useNavigate();
  const { notification, markAllAsRead, dismissNotification, error } = useNotification();
  const [processingRequestId, setProcessingRequestId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const updateFriendRequest = async (requestId: string, action: "accept" | "reject") => {
    const item = notification.find((candidate) => candidate.requestId === requestId);
    setProcessingRequestId(requestId);
    setActionError(null);
    try {
      const response = await fetch(`/api/friends/requests/${requestId}/${action}`, {
        method: "PATCH",
        credentials: "include",
      });
      if (!response.ok) {
        throw new Error(`Friend request update failed: ${response.status}`);
      }
      if (item) await dismissNotification(item.id);
    } catch (error) {
      console.error("Could not update the friend request", error);
      if (item) await dismissNotification(item.id);
      setActionError("Could not update the friend request.");
    } finally {
      setProcessingRequestId(null);
    }
  };

  return (
    <AppLayout sidebarFooter={<SidebarAccount onLogout={() => void logout()} />}>
      <main className="flex-1 bg-[#0f0e0d] p-6 lg:p-8">
        <div className="mx-auto max-w-4xl">
          <div className="mb-6 flex flex-wrap items-end justify-between gap-4 border-b border-white/5 pb-5">
            <div>
              <p className="text-[11px] font-bold tracking-[2.75px] text-[#fabc4d] uppercase">
                NOTIFICATION CENTER
              </p>
              <h1 className="mt-1 text-[30px] tracking-[-0.5px] text-[#e6e1df]">Notifications</h1>
              <p className="mt-2 text-sm text-[#a88a83]">
                Stay up to date with activity in your TasteSync space.
              </p>
            </div>
            {notification.some((item) => !item.read) && (
              <button
                type="button"
                onClick={markAllAsRead}
                className="border border-white/10 bg-[#211f1e] px-3 py-2 text-[11px] tracking-[1px] text-[#a88a83] uppercase transition-colors hover:border-[#fabc4d]/40 hover:text-[#fabc4d]"
              >
                Mark all as read
              </button>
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
                  ALL CAUGHT UP
                </p>
                <h2 className="mt-2 text-xl text-[#e6e1df]">No notifications yet</h2>
                <p className="mt-2 text-sm text-[#a88a83]">
                  Important updates about your activity will appear here.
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
                        onClick={() => {
                          void dismissNotification(item.id);
                          const destination = getNotificationDestination(item);
                          if (destination) navigate(destination);
                        }}
                        className="min-w-0 flex-1 text-left"
                      >
                        <span className="block text-sm leading-6 text-[#e6e1df]">
                          {getNotificationMessage(item)}
                        </span>
                        <span className="mt-1 block text-[10px] tracking-[1px] text-[#a88a83] uppercase">
                          {getNotificationTypeLabel(item.type)}
                        </span>
                        </button>
                      <span className="flex shrink-0 items-center gap-3">
                        {item.type === "friend_request" && item.requestId && (
                          <>
                            <span className="flex gap-2">
                              <button
                                type="button"
                                disabled={processingRequestId === item.requestId}
                                onClick={(event) => {
                                  event.stopPropagation();
                                  void updateFriendRequest(item.requestId!, "accept");
                                }}
                                className="border border-[#fabc4d]/40 px-2 py-1 text-[10px] tracking-[1px] text-[#fabc4d] uppercase disabled:opacity-50"
                              >
                                Accept
                              </button>
                              <button
                                type="button"
                                disabled={processingRequestId === item.requestId}
                                onClick={(event) => {
                                  event.stopPropagation();
                                  void updateFriendRequest(item.requestId!, "reject");
                                }}
                                className="border border-white/10 px-2 py-1 text-[10px] tracking-[1px] text-[#a88a83] uppercase disabled:opacity-50"
                              >
                                Reject
                              </button>
                            </span>
                          </>
                        )}
                        {!item.read && (
                          <span className="text-[10px] tracking-[1px] text-[#fabc4d] uppercase">
                            New
                          </span>
                        )}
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
