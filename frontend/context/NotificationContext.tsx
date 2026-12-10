import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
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

const NOTIFICATION_LABELS: Record<string, string> = {
  friend_request: 'Friend request',
  friend_accepted: 'Friend request accepted',
  friend_rejected: 'Friend request declined',
  friend_request_cancelled: 'Friend request cancelled',
  friend_removed: 'Friend removed',
  message: 'Message',
  like: 'Post like',
  comment: 'Post comment',
  mention: 'Mention',
  post_created: 'New post',
  post_updated: 'Post updated',
  post_deleted: 'Post deleted',
  review_created: 'New review',
  review_updated: 'Review updated',
  review_deleted: 'Review deleted',
};

const POST_TYPES = new Set(['like', 'mention', 'comment', 'post_created', 'post_updated']);

const REVIEW_DETAIL: Record<string, { prefix: string; verb: string }> = {
  review_created: { prefix: 'Your friend reviewed ', verb: 'reviewed' },
  review_updated: { prefix: 'Your friend updated their review of ', verb: 'updated their review of' },
  review_deleted: { prefix: 'Your friend deleted their review of ', verb: 'deleted their review of' },
};

export function getNotificationMessage(
  notification: Pick<NotificationType, 'type' | 'message' | 'sender'>,
): string {
  const name = notification.sender?.username ?? 'Someone';
  switch (notification.type) {
    case 'friend_request':
      return `${name} sent you a friend request.`;
    case 'friend_accepted':
      return `${name} accepted your friend request.`;
    case 'friend_rejected':
      return `${name} declined your friend request.`;
    case 'friend_request_cancelled':
      return `${name} cancelled their friend request.`;
    case 'friend_removed':
      return `${name} removed you from their friends.`;
    case 'message':
      return `${name} sent you a message.`;
    case 'like':
      return `${name} liked your post.`;
    case 'comment':
      return `${name} commented on your post.`;
    case 'mention':
      return `${name} mentioned you in a post.`;
    case 'post_created':
      return `${name} published a new post.`;
    case 'post_updated':
      return `${name} updated a post.`;
    case 'post_deleted':
      return `${name} deleted a post.`;
    case 'review_created':
    case 'review_updated':
    case 'review_deleted': {
      const detail = REVIEW_DETAIL[notification.type];
      if (notification.message.startsWith(detail.prefix)) {
        return `${name} ${detail.verb} ${notification.message.slice(detail.prefix.length)}`;
      }
      return notification.message;
    }
    default:
      return notification.message;
  }
}

export function getNotificationTypeLabel(type: string): string {
  return NOTIFICATION_LABELS[type] ?? type.replaceAll('_', ' ');
}

export function getNotificationActionLabel(type: string): string {
  if (type === 'message') return 'View conversation';
  if (type.startsWith('review_')) return 'View restaurant';
  if (POST_TYPES.has(type)) return 'View post';
  return 'View profile';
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