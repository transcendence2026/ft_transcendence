import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type { TFunction } from 'i18next';
import { useWebSocket } from "./WebSocketContext";

type NotificationSender = {
  id: string;
  username: string;
  profile?: { avatarUrl: string | null } | null;
};

type NotificationType = {
  id: string;
  type: string;
  message: string;
  senderId: string;
  receiverId: string;
  requestId?: string | null;
  resourceId?: string | null;
  read: boolean;
  createdAt: string;
  sender?: NotificationSender | null;
  event?: string;
}

const NOTIFICATION_MESSAGE_KEYS: Record<string, string> = {
  friend_request: 'friendRequest',
  friend_accepted: 'friendAccepted',
  friend_rejected: 'friendRejected',
  friend_request_cancelled: 'friendRequestCancelled',
  friend_removed: 'friendRemoved',
  message: 'message',
  like: 'like',
  comment: 'comment',
  mention: 'mention',
  post_created: 'postCreated',
  post_updated: 'postUpdated',
  post_deleted: 'postDeleted',
};

const POST_TYPES = new Set(['like', 'mention', 'comment', 'post_created', 'post_updated']);

const REVIEW_MESSAGE_KEYS: Record<string, string> = {
  review_created: 'reviewCreated',
  review_updated: 'reviewUpdated',
  review_deleted: 'reviewDeleted',
};

const REVIEW_PREFIXES: Record<string, string> = {
  review_created: 'Your friend reviewed ',
  review_updated: 'Your friend updated their review of ',
  review_deleted: 'Your friend deleted their review of ',
};

export function getNotificationMessage(
  notification: Pick<NotificationType, 'type' | 'message' | 'sender'>,
  t: TFunction,
): string {
  const name = notification.sender?.username ?? 'Someone';
  const messageKey = NOTIFICATION_MESSAGE_KEYS[notification.type];
  if (messageKey) {
    return t(`notifications.messages.${messageKey}`, { name });
  }

  const reviewMessageKey = REVIEW_MESSAGE_KEYS[notification.type];
  if (reviewMessageKey) {
    const prefix = REVIEW_PREFIXES[notification.type];
    const restaurant = notification.message.startsWith(prefix)
      ? notification.message.slice(prefix.length)
      : notification.message;
    return t(`notifications.messages.${reviewMessageKey}`, { name, restaurant });
  }

  return notification.message;
}

export function getNotificationTypeLabel(type: string, t: TFunction): string {
  return t(`notifications.types.${type}`, { defaultValue: type.replaceAll('_', ' ') });
}

export function getNotificationActionLabel(type: string, t: TFunction): string {
  if (type === 'message') return t('notifications.viewConversation');
  if (type.startsWith('review_')) return t('notifications.viewRestaurant');
  if (POST_TYPES.has(type)) return t('notifications.viewPost');
  return t('notifications.viewProfile');
}

export function navigateToNotification(
  navigate: (to: string, options?: { state?: { notificationOpenedAt: number } }) => void,
  notification: Pick<NotificationType, 'type' | 'senderId' | 'requestId' | 'resourceId'>,
) {
  navigate(getNotificationDestination(notification) ?? '/notifications', {
    state: { notificationOpenedAt: Date.now() },
  });
}

export function getNotificationDestination(
  notification: Pick<NotificationType, 'type' | 'senderId' | 'requestId' | 'resourceId'>,
): string | null {
  if (notification.type === 'message' && notification.senderId) {
    return `/chat?userId=${encodeURIComponent(notification.senderId)}`;
  }
  if (notification.type.startsWith('review_')) {
    if (notification.resourceId) {
      return `/restaurants/${encodeURIComponent(notification.resourceId)}#reviews-title`;
    }
    return notification.senderId ? `/profile/${encodeURIComponent(notification.senderId)}` : null;
  }
  if (POST_TYPES.has(notification.type)) {
    const postId = notification.resourceId || notification.requestId;
    if (postId) return `/dashboard#post-${encodeURIComponent(postId)}`;
  }
  if (notification.senderId) return `/profile/${encodeURIComponent(notification.senderId)}`;
  return null;
}

interface NotificationContextValue {
  notification: NotificationType[]
  incomingNotification: NotificationType | null
  pendingRequestId: string | null
  markAsRead: (notificationId: string) => Promise<void>
  markAllAsRead: () => Promise<void>
  dismissNotification: (notificationId: string) => Promise<void>
  dismissAllNotifications: () => Promise<void>
  respondToFriendRequest: (requestId: string, action: 'accept' | 'reject') => Promise<void>
  error: string | undefined;
}

const NotificationContext = createContext<NotificationContextValue | undefined>(undefined);

export function NotificationProvider({ children }: { children: ReactNode }) {
  const { status, messages } = useWebSocket();
  
  const [notification, setNotification] = useState<NotificationType[]>([])
  const [incomingNotification, setIncomingNotification] = useState<NotificationType | null>(null)
  const [pendingRequestId, setPendingRequestId] = useState<string | null>(null)
  const [error, setError ] = useState<string | undefined>(undefined)
  const processedMessages = useRef(new WeakSet<object>())
  const notificationRef = useRef(notification)

  useEffect(() => {
    notificationRef.current = notification;
  }, [notification]);

  useEffect(() => {
    if (status !== 'open') {
      if (status === 'idle') {
        setNotification([]);
        setIncomingNotification(null);
        setError(undefined);
      }
      return;
    }

    let isCurrentSession = true;
    const knownNotificationIds = new Set(notificationRef.current.map((item) => item.id));
    void fetch('/api/notifications', { credentials: 'include' })
      .then((response) => {
        if (!response.ok) throw new Error('Unable to load notifications');
        return response.json() as Promise<NotificationType[]>;
      })
      .then((loadedNotifications) => {
        if (!isCurrentSession) return;
        setNotification((current) => {
          const notificationsById = new Map(
            loadedNotifications.map((item) => [item.id, item]),
          );
          current.forEach((item) => {
            if (!knownNotificationIds.has(item.id) && !notificationsById.has(item.id)) {
              notificationsById.set(item.id, item);
            }
          });
          return [...notificationsById.values()].sort(
            (first, second) => Date.parse(second.createdAt) - Date.parse(first.createdAt),
          );
        });
        setError(undefined);
      })
      .catch(() => {
        if (isCurrentSession) setError('Unable to load notifications');
      });

    return () => {
      isCurrentSession = false;
    };
  }, [status]);

  useEffect(() => {
    if (status != 'open' || messages.length <= 0) return;

    for (const frame of messages) {
      if (processedMessages.current.has(frame)) continue;
      processedMessages.current.add(frame);
      try {
        const lastMessage = JSON.parse(frame.data) as {
          event?: string;
          data?: NotificationType;
        };

        if (lastMessage.event === 'ws:ready') continue;

        if (lastMessage.event === 'notification:dismissed') {
          const ids = new Set(
            (lastMessage.data as { ids?: string[] } | undefined)?.ids ?? [],
          );
          if (ids.size > 0) {
            setNotification((prev) => prev.filter((item) => !ids.has(item.id)));
          }
          continue;
        }

        if (lastMessage.event === 'notification' && lastMessage.data) {
          const incoming = lastMessage.data as NotificationType;
          setIncomingNotification(incoming);
          setNotification((prev) => [
            incoming,
            ...prev.filter((item) => item.id !== incoming.id),
          ]);
        }
      } catch {
        setError('Unable to process notification message');
      }
    }
  }, [messages, status])

  const markAsRead = async (notificationId: string) => {
    try {
      const response = await fetch(`/api/notifications/${notificationId}/read`, {
        method: 'PATCH',
        credentials: 'include',
      });
      if (!response.ok) throw new Error('Unable to mark notification as read');
      setNotification((prevState) => prevState.map((notif) => (
        notif.id === notificationId ? { ...notif, read: true } : notif
      )));
      setError(undefined);
    } catch {
      setError('Unable to mark notification as read');
    }
  }
  const markAllAsRead = async () => {
    try {
      const response = await fetch('/api/notifications/read-all', {
        method: 'PATCH',
        credentials: 'include',
      });
      if (!response.ok) throw new Error('Unable to mark notifications as read');
      setNotification((prevState) => prevState.map((notif) => ({ ...notif, read: true })));
      setError(undefined);
    } catch {
      setError('Unable to mark notifications as read');
    }
  }

  const dismissNotification = async (notificationId: string) => {
    try {
      const response = await fetch(`/api/notifications/${notificationId}`, {
        method: 'DELETE',
        credentials: 'include',
      });
      if (!response.ok) throw new Error('Unable to dismiss notification');
      setNotification((current) => current.filter((notif) => notif.id !== notificationId));
      setError(undefined);
    } catch {
      setError('Unable to dismiss notification');
    }
  }

  const dismissAllNotifications = async () => {
    try {
      const response = await fetch('/api/notifications', {
        method: 'DELETE',
        credentials: 'include',
      });
      if (!response.ok) throw new Error('Unable to dismiss notifications');
      setNotification([]);
      setIncomingNotification(null);
      setError(undefined);
    } catch {
      setError('Unable to dismiss notifications');
    }
  }

  const respondToFriendRequest = async (requestId: string, action: 'accept' | 'reject') => {
    setPendingRequestId(requestId);
    try {
      const response = await fetch(`/api/friends/requests/${requestId}/${action}`, {
        method: 'PATCH',
        credentials: 'include',
      });
      if (response.status === 404 || response.status === 409) {
        setNotification((current) => current.filter(
          (item) => item.requestId !== requestId || item.type !== 'friend_request',
        ));
        throw new Error('This friend request is no longer pending.');
      }
      if (!response.ok) throw new Error('Could not update the friend request.');
      setNotification((current) => current.filter(
        (item) => item.requestId !== requestId || item.type !== 'friend_request',
      ));
      setError(undefined);
    } finally {
      setPendingRequestId(null);
    }
  }

  return (
    <NotificationContext.Provider value={{
      notification,
      incomingNotification,
      pendingRequestId,
      markAsRead,
      markAllAsRead,
      dismissNotification,
      dismissAllNotifications,
      respondToFriendRequest,
      error,
    }}>
      {children}
    </NotificationContext.Provider>
  );
}

export function useNotification() {
  const context = useContext(NotificationContext);
  if (!context) {
    throw new Error('useNotification must be used within a NotificationProvider');
  }

  return context;
}