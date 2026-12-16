import { ChangeEvent, FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import {
  Archive,
  ArrowLeft,
  BadgeCheck,
  Image,
  Info,
  MessageCircle,
  Mic,
  Paperclip,
  Play,
  Plus,
  Search,
  Send,
  Wine,
} from "lucide-react";
import AppLayout from "../components/AppLayout";
import { Avatar } from "../components/Avatar";

import { useWebSocket } from "../../context/WebSocketContext";
import { useAuth } from "@/context/AuthContext";
import { NewChatUserList } from "../components/NewChatUserList";
import { UserResult } from "../api/explore";
import { useTranslation } from "react-i18next";
import { fetchWithLanguage as fetch } from "../api/fetchWithLanguage";

const API_BASE_URL =
  import.meta.env.VITE_API_URL !== undefined
    ? import.meta.env.VITE_API_URL
    : import.meta.env.DEV
      ? "http://localhost:3000"
      : "";

function profileImage(url?: string | null) {
  if (!url || url === "default-avatar.png") return null;
  return url.startsWith("http") ? url : `${API_BASE_URL}${url}`;
}

export interface SalonThread {
  id: string;
  category: string;
  isLive?: boolean;
  isGoldCategory?: boolean;
  timestamp: string;
  title: string;
  participants: string;
  preview: string;
  avatarUrl?: string | null;
  isItalicPreview?: boolean;
  footerLabel?: string;
  footerBadge?: string;
  footerIcon?: string;
  unreadCount?: number;
}

export type MessageAttachment =
  | {
      type: "dish_card";
      id: string;
      badge: string;
      label: string;
      title: string;
      description: string;
      scheduledTime: string;
      imageUrl: string;
      confirmed?: boolean;
    }
  | {
      type: "sommelier_poll";
      id: string;
      title: string;
      totalVotes: number;
      options: {
        id: string;
        label: string;
        percentage: number;
        isSelected?: boolean;
      }[];
    }
  | {
      type: "voice_note";
      id: string;
      label: string;
      duration: string;
      caption: string;
      waveformHeights: number[];
      playedRatio?: number;
    };

export interface ChatMessage {
  id: string;
  senderId?: string;
  senderName: string;
  senderInitials: string;
  senderAvatarUrl?: string | null;
  senderRole?: string;
  isChefVerified?: boolean;
  isSommelier?: boolean;
  isOwn?: boolean;
  deliveryStatus?: "sent" | "delivered";
  timestamp: string;
  text?: string;
  attachment?: MessageAttachment;
}

interface BackendChatMessage {
  id: string;
  senderId: string;
  receiverId: string;
  text: string;
  createdAt?: string;
  created_at?: string;
  sender?: {
    id: string;
    username: string;
    profile?: { avatarUrl?: string | null } | null;
  };
}

interface BackendConversation {
  userId: string;
  username: string;
  avatarUrl?: string | null;
  lastMessage: string;
  lastMessageAt: string;
}

function formatChatTimestamp(timestamp: string, locale: string): string {
  const date = new Date(timestamp);
  const dateLabel = date.toLocaleDateString(locale, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
  const timeLabel = date.toLocaleTimeString(locale, {
    hour: "2-digit",
    minute: "2-digit",
  });
  return `${dateLabel}, ${timeLabel}`;
}

function toSalonThread(conversation: BackendConversation, locale: string): SalonThread {
  return {
    id: conversation.userId,
    category: "Conversation",
    timestamp: formatChatTimestamp(conversation.lastMessageAt, locale),
    title: conversation.username,
    participants: `@${conversation.username}`,
    preview: conversation.lastMessage,
    avatarUrl: conversation.avatarUrl ?? null,
  };
}

function toChatMessage(
  message: BackendChatMessage,
  currentUserId: string | undefined,
  peerName: string,
  currentUserName: string,
  peerAvatarUrl?: string | null,
  currentUserAvatarUrl?: string | null,
  locale = "en",
): ChatMessage {
  const isOwn = message.senderId === currentUserId;
  const senderName = isOwn ? currentUserName : peerName;
  const senderAvatarUrl = isOwn
    ? (currentUserAvatarUrl ?? message.sender?.profile?.avatarUrl ?? null)
    : (message.sender?.profile?.avatarUrl ?? peerAvatarUrl ?? null);

  return {
    id: message.id,
    senderId: message.senderId,
    senderName,
    senderInitials: senderName.slice(0, 2).toUpperCase(),
    senderAvatarUrl,
    isOwn,
    deliveryStatus: isOwn ? "sent" : undefined,
    timestamp: formatChatTimestamp(message.createdAt ?? message.created_at ?? new Date().toISOString(), locale),
    text: message.text,
  };
}

function openUserProfile(navigate: ReturnType<typeof useNavigate>, userId?: string | null) {
  if (!userId) return;
  navigate(`/profile/${encodeURIComponent(userId)}`);
}

export interface SalonDossier {
  serviceLabel: string;
  tableName: string;
  tableDetails: string;
  menuTitle: string;
  courseStatus: string;
  progressPercent: number;
  previousDish: {
    label: string;
    title: string;
    description: string;
    imageUrl: string;
    metrics: { label: string; value: string; highlight?: boolean }[];
  };
  members: {
    id: string;
    initials: string;
    name: string;
    role: string;
    isCurrentUser?: boolean;
    isGuestChef?: boolean;
  }[];
  directives: string[];
}

const salonApi = {
  async confirmDish(salonId: string, dishId: string): Promise<void> {
    void salonId;
    void dishId;
  },

  async voteSommelierPoll(salonId: string, pollId: string, optionId: string): Promise<void> {
    void salonId;
    void pollId;
    void optionId;
  },

  async exportMenuPdf(salonId: string): Promise<void> {
    void salonId;
  },

  async settleTableBill(salonId: string): Promise<void> {
    void salonId;
  },
};

const INITIAL_THREADS: SalonThread[] = [];

const INITIAL_MESSAGES: ChatMessage[] = [];

export default function EpicureSalonWorkspace() {
  const { t, i18n } = useTranslation();
  const locale = i18n.resolvedLanguage ?? "en";
  const { status, messages: wsMessages, sendMessage, reconnect } = useWebSocket();
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const requestedThreadId = searchParams.get("userId");
  const notificationOpenedAt = (location.state as { notificationOpenedAt?: number } | null)?.notificationOpenedAt ?? 0;
  const navigate = useNavigate();

  const [threads, setThreads] = useState<SalonThread[]>(INITIAL_THREADS);
  const [archivedThreads, setArchivedThreads] = useState<SalonThread[]>([]);
  const [showArchivedThreads, setShowArchivedThreads] = useState(false);
  const [activeThreadId, setActiveThreadId] = useState<string | null>(
    INITIAL_THREADS[0]?.id ?? null
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [isNewChatOpen, setIsNewChatOpen] = useState(false);
  const [newChatQuery, setNewChatQuery] = useState("");
  const [showThreadInfo, setShowThreadInfo] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [isSaved, setIsSaved] = useState(false);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const [messages, setMessages] = useState<ChatMessage[]>(INITIAL_MESSAGES);
  const threadsRef = useRef(threads);
  const archivedThreadsRef = useRef(archivedThreads);
  const requestedThreadIdRef = useRef(requestedThreadId);
  const processedWsMessages = useRef(new WeakSet<object>());
  threadsRef.current = threads;
  archivedThreadsRef.current = archivedThreads;
  requestedThreadIdRef.current = requestedThreadId;

  const [draft, setDraft] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [isArchiving, setIsArchiving] = useState(false);
  const [isTyping, setIsTyping] = useState(false);
  const [mobilePane, setMobilePane] = useState<"list" | "thread">(
    requestedThreadId ? "thread" : "list",
  );
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!user?.id) {
      setThreads([]);
      setArchivedThreads([]);
      setActiveThreadId(null);
      return;
    }

    let isCurrent = true;
    setThreads([]);
    setArchivedThreads([]);
    if (!requestedThreadIdRef.current) setActiveThreadId(null);

    const fetchConversations = async () => {
      try {
        const [activeResponse, archivedResponse] = await Promise.all([
          fetch("/api/message/conversations", { credentials: "include" }),
          fetch("/api/message/conversations?archived=true", { credentials: "include" }),
        ]);
        if (!activeResponse.ok || !archivedResponse.ok) {
          throw new Error("Unable to load conversations");
        }

        const [conversations, archivedConversations]: [
          BackendConversation[],
          BackendConversation[],
        ] = await Promise.all([activeResponse.json(), archivedResponse.json()]);
        if (!isCurrent) return;
        setNotice(null);

        const loadedThreads = conversations.map((conversation) => toSalonThread(conversation, locale));
        const loadedArchivedThreads = archivedConversations.map((conversation) => toSalonThread(conversation, locale));
        const loadedThreadIds = new Set(loadedThreads.map((thread) => thread.id));
        const loadedArchivedThreadIds = new Set(loadedArchivedThreads.map((thread) => thread.id));

        setThreads((current) => [
          ...loadedThreads,
          ...current.filter((thread) => !loadedThreadIds.has(thread.id)),
        ]);
        setArchivedThreads((current) => [
          ...loadedArchivedThreads,
          ...current.filter((thread) => !loadedArchivedThreadIds.has(thread.id)),
        ]);
        setActiveThreadId((current) => requestedThreadIdRef.current ?? current ?? loadedThreads[0]?.id ?? null);
      } catch (error) {
        if (isCurrent) {
          console.error("Error fetching conversations", error);
          setNotice("chat.notices.loadConversationsFailed");
        }
      }
    };

    void fetchConversations();
    return () => {
      isCurrent = false;
    };
  }, [user?.id]);

  const stopTypingIndicator = () => {
    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
      typingTimeoutRef.current = null;
    }
    setIsTyping(false);
  };

  useEffect(() => {
    let isCurrent = true;
    setMessages([]);

    const fetchMessages = async () => {
      if (!activeThreadId) {
        return;
      }

      try {
        const response = await fetch(`/api/message/${activeThreadId}`, {
          credentials: "include",
          cache: "no-store",
        });
        if (!response.ok) {
          throw new Error(`Unable to load messages: ${response.status}`);
        }

        const backendMessages: BackendChatMessage[] = await response.json();
        if (!isCurrent) return;
        const peerThread = threadsRef.current.find((thread) => thread.id === activeThreadId)
          ?? archivedThreadsRef.current.find((thread) => thread.id === activeThreadId);
        const peerName = peerThread?.title ?? "User";
        const history = backendMessages.map((message) => (
          toChatMessage(
            message,
            user?.id,
            peerName,
            user?.username ?? "You",
            peerThread?.avatarUrl,
            user?.avatarUrl,
            locale,
          )
        ));
        setMessages((current) => {
          const historyIds = new Set(history.map((message) => message.id));
          return [...history, ...current.filter((message) => !historyIds.has(message.id))];
        });
      } catch (error) {
        console.error("Error fetching messages", error);
      }
    };

    void fetchMessages();
    return () => {
      isCurrent = false;
    };
    // Intentionally exclude threads/archivedThreads: list refreshes must not wipe the open thread.
  }, [activeThreadId, user?.id, user?.username, user?.avatarUrl]);

  useEffect(() => {
    if (status !== 'open' || wsMessages.length <= 0) return;

    for (const frame of wsMessages) {
      if (processedWsMessages.current.has(frame)) continue;
      processedWsMessages.current.add(frame);

      try {
        const incoming: {
          event: string;
          data?: BackendChatMessage & { isTyping?: boolean; messageId?: string; message?: string };
        } = JSON.parse(frame.data);

        if (incoming.event === 'ws:ready') continue;

        if (incoming.event === 'chat:error') {
          const errorMessage = incoming.data?.message ?? 'Unable to send message';
          console.error(errorMessage);
          setNotice(
            errorMessage.includes('blocked')
              ? 'chat.notices.blocked'
              : 'chat.notices.sendFailed',
          );
          continue;
        }

        if (incoming.event === 'chat:delivered' && incoming.data?.messageId) {
          const deliveredId = incoming.data.messageId;
          setMessages((prev) => prev.map((message) => (
            message.id === deliveredId
              ? { ...message, deliveryStatus: "delivered" }
              : message
          )));
          continue;
        }

        if (
          incoming.event === 'chat:receive' &&
          incoming.data &&
          ((incoming.data.senderId === activeThreadId && incoming.data.receiverId === user?.id) ||
            (incoming.data.senderId === user?.id && incoming.data.receiverId === activeThreadId))
        ) {
          const peerThread = threadsRef.current.find((thread) => thread.id === activeThreadId)
            ?? archivedThreadsRef.current.find((thread) => thread.id === activeThreadId);
          const peerName = peerThread?.title ?? "User";
          const receivedMessage = toChatMessage(
            incoming.data,
            user?.id,
            peerName,
            user?.username ?? "You",
            peerThread?.avatarUrl,
            user?.avatarUrl,
            locale,
          );
          setMessages((prev) => prev.some((message) => message.id === receivedMessage.id)
            ? prev
            : [...prev, receivedMessage]);
          continue;
        }

        if (incoming.event === 'chat:typing' && incoming.data?.senderId === activeThreadId) {
          const currentlyTyping = incoming.data.isTyping === true;
          setIsTyping(currentlyTyping);

          if (typingTimeoutRef.current) {
            clearTimeout(typingTimeoutRef.current);
            typingTimeoutRef.current = null;
          }

          if (currentlyTyping) {
            typingTimeoutRef.current = setTimeout(() => {
              setIsTyping(false);
              typingTimeoutRef.current = null;
            }, 3000);
          }
        }
      } catch (err) {
        console.error("Error processing incoming message", err);
      }
    }
  }, [wsMessages, status, activeThreadId, user?.id, user?.username, user?.avatarUrl]);

  useEffect(() => {
    stopTypingIndicator();
    return stopTypingIndicator;
  }, [activeThreadId]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ block: "end" });
  }, [activeThreadId, messages, isTyping]);

  useEffect(() => {
    if (!activeThreadId) return;
    const peerThread = threads.find((thread) => thread.id === activeThreadId)
      ?? archivedThreads.find((thread) => thread.id === activeThreadId);
    const peerName = peerThread?.title;
    if (!peerName || peerName === "User" || peerName === "Conversation") return;
    setMessages((current) => current.map((message) => (
      message.isOwn
        ? {
            ...message,
            senderAvatarUrl: message.senderAvatarUrl ?? user?.avatarUrl ?? null,
          }
        : {
            ...message,
            senderName: peerName,
            senderInitials: peerName.slice(0, 2).toUpperCase(),
            senderAvatarUrl: message.senderAvatarUrl ?? peerThread?.avatarUrl ?? null,
          }
    )));
  }, [activeThreadId, threads, archivedThreads, user?.avatarUrl]);

  const activeThread = useMemo(() => {
    const visibleThreads = showArchivedThreads ? archivedThreads : threads;
    return visibleThreads.find((thread) => thread.id === activeThreadId)
      ?? threads.find((thread) => thread.id === activeThreadId)
      ?? archivedThreads.find((thread) => thread.id === activeThreadId)
      ?? null;
  }, [threads, archivedThreads, showArchivedThreads, activeThreadId]);

  useEffect(() => {
    if (!requestedThreadId) return;
    let cancelled = false;
    setSearchQuery("");

    const selectThread = (inbox: SalonThread[], archived: SalonThread[]) => {
      if (inbox.some((thread) => thread.id === requestedThreadId)) {
        setShowArchivedThreads(false);
        setActiveThreadId(requestedThreadId);
        setMobilePane("thread");
        return true;
      }
      if (archived.some((thread) => thread.id === requestedThreadId)) {
        setShowArchivedThreads(true);
        setActiveThreadId(requestedThreadId);
        setMobilePane("thread");
        return true;
      }
      return false;
    };

    if (selectThread(threadsRef.current, archivedThreadsRef.current)) return;

    void (async () => {
      try {
        const [activeResponse, archivedResponse] = await Promise.all([
          fetch("/api/message/conversations", { credentials: "include" }),
          fetch("/api/message/conversations?archived=true", { credentials: "include" }),
        ]);
        if (cancelled || !activeResponse.ok || !archivedResponse.ok) return;
        const [conversations, archivedConversations]: [
          BackendConversation[],
          BackendConversation[],
        ] = await Promise.all([activeResponse.json(), archivedResponse.json()]);
        if (cancelled) return;
        const loadedThreads = conversations.map((conversation) => toSalonThread(conversation, locale));
        const loadedArchivedThreads = archivedConversations.map((conversation) => toSalonThread(conversation, locale));
        setThreads(loadedThreads);
        setArchivedThreads(loadedArchivedThreads);
        if (!selectThread(loadedThreads, loadedArchivedThreads)) {
          setShowArchivedThreads(false);
          setActiveThreadId(requestedThreadId);
          setMobilePane("thread");
          let username = "Conversation";
          let avatarUrl: string | null = null;
          try {
            const profileResponse = await fetch(`/api/users/${requestedThreadId}`, {
              credentials: "include",
            });
            if (profileResponse.ok) {
              const profile = await profileResponse.json() as {
                username?: string;
                profile?: { avatarUrl?: string | null } | null;
              };
              if (profile.username) username = profile.username;
              avatarUrl = profile.profile?.avatarUrl ?? null;
            }
          } catch {
            // Keep the placeholder title if the profile lookup fails.
          }
          if (cancelled) return;
          setThreads((current) => current.some((thread) => thread.id === requestedThreadId)
            ? current.map((thread) => thread.id === requestedThreadId
              ? { ...thread, title: username, participants: `@${username}`, avatarUrl }
              : thread)
            : [{
                id: requestedThreadId,
                category: "Conversation",
                timestamp: "",
                title: username,
                participants: `@${username}`,
                preview: "",
                avatarUrl,
              }, ...current]);
        }
      } catch (error) {
        if (!cancelled) console.error("Error opening conversation", error);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [requestedThreadId, notificationOpenedAt]);

  useEffect(() => {
    if (!requestedThreadId || activeThreadId !== requestedThreadId) return;
    document
      .querySelector(`[data-thread-id="${CSS.escape(requestedThreadId)}"]`)
      ?.scrollIntoView({ block: "nearest" });
  }, [requestedThreadId, activeThreadId, showArchivedThreads]);

  const filteredThreads = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    const visibleThreads = showArchivedThreads ? archivedThreads : threads;
    if (!query) return visibleThreads;

    return visibleThreads.filter(
      (thread) =>
        thread.title.toLowerCase().includes(query) ||
        thread.participants.toLowerCase().includes(query) ||
        thread.preview.toLowerCase().includes(query)
    );
  }, [threads, archivedThreads, showArchivedThreads, searchQuery]);

  const availableUsers = useMemo(() => {
    // TODO: Add a user search endpoint and populate this list with its results.
    const query = newChatQuery.trim().toLowerCase();
    if (!query) return threads;

    return threads.filter((thread) =>
      thread.title.toLowerCase().includes(query)
    );
  }, [newChatQuery, threads]);

  const handleSendMessage = async (e?: FormEvent) => {
    e?.preventDefault();
    const content = draft.trim();
    if (!content || isSending || !activeThreadId) return;

    setIsSending(true);
    try {
      sendMessage({ event: "chat:typing", data: { receiverId: activeThreadId, isTyping: false } });
      const sent = sendMessage({ event: "chat:message", data: { receiverId: activeThreadId, text: content } });
      if (!sent) {
        throw new Error("WebSocket unavailable");
      }
      setDraft("");
      stopTypingIndicator();
    } catch (error) {
      console.error("Error sending message:", error);
      setNotice("chat.notices.sendFailed");
    } finally {
      setIsSending(false);
    }
  };

  const handleStartConversation = () => {
    setIsNewChatOpen((current) => !current);
    setNewChatQuery("");
  };

// New handleSelectUser
const handleSelectUser = async (selected: UserResult) => {
  const archivedThread = archivedThreads.find((thread) => thread.id === selected.id);
  if (archivedThread) {
    try {
      const response = await fetch(`/api/message/conversations/${selected.id}/archive`, {
        method: "DELETE",
        credentials: "include",
      });
      if (!response.ok) throw new Error(`Unable to restore conversation: ${response.status}`);
      setArchivedThreads((current) => current.filter((thread) => thread.id !== selected.id));
    } catch (error) {
      console.error("Error restoring conversation", error);
      setNotice("chat.notices.restoreFailed");
      return;
    }
  }

  const fullName = [selected.firstName, selected.lastName].filter(Boolean).join(" ");
  setThreads((current) =>
    current.some((thread) => thread.id === selected.id)
      ? current
      : [
          archivedThread ?? {
            id: selected.id,
            category: selected.friendshipStatus === "ACCEPTED" ? "Friend" : "User",
            timestamp: "",
            title: selected.username,
            participants: fullName || `@${selected.username}`,
            preview: "",
            avatarUrl: selected.avatarUrl,
          },
          ...current,
        ],
  );
  setActiveThreadId(selected.id);
  setMobilePane("thread");
  setShowArchivedThreads(false);
  setIsNewChatOpen(false);
  setNewChatQuery("");
  setNotice(null);
  navigate(`/chat?userId=${encodeURIComponent(selected.id)}`, { replace: true });
};

  const handleArchiveThread = async () => {
    if (!activeThreadId) return;
    setIsArchiving(true);
    try {
      const response = await fetch(`/api/message/conversations/${activeThreadId}/archive`, {
        method: "POST",
        credentials: "include",
      });
      if (!response.ok) throw new Error(`Unable to archive conversation: ${response.status}`);

      const archivedThread = threads.find((thread) => thread.id === activeThreadId);
      const nextThreads = threads.filter((thread) => thread.id !== activeThreadId);
      if (archivedThread) {
        setArchivedThreads((current) => [
          archivedThread,
          ...current.filter((thread) => thread.id !== archivedThread.id),
        ]);
      }
      setThreads(nextThreads);
      const nextThreadId = nextThreads[0]?.id ?? null;
      setActiveThreadId(nextThreadId);
      setMobilePane(nextThreadId ? "thread" : "list");
      setMessages([]);
      setNotice("chat.notices.archived");
      navigate(
        nextThreadId ? `/chat?userId=${encodeURIComponent(nextThreadId)}` : "/chat",
        { replace: true },
      );
    } catch (error) {
      console.error("Error archiving conversation", error);
      setNotice("chat.notices.archiveFailed");
    } finally {
      setIsArchiving(false);
    }
  };

  const handleUnarchiveThread = async () => {
    if (!activeThreadId) return;
    setIsArchiving(true);
    try {
      const response = await fetch(`/api/message/conversations/${activeThreadId}/archive`, {
        method: "DELETE",
        credentials: "include",
      });
      if (!response.ok) throw new Error(`Unable to restore conversation: ${response.status}`);

      const restoredThread = archivedThreads.find((thread) => thread.id === activeThreadId);
      if (restoredThread) {
        setThreads((current) => [
          restoredThread,
          ...current.filter((thread) => thread.id !== restoredThread.id),
        ]);
        setArchivedThreads((current) => current.filter((thread) => thread.id !== restoredThread.id));
        setShowArchivedThreads(false);
        setActiveThreadId(restoredThread.id);
        setMobilePane("thread");
        navigate(`/chat?userId=${encodeURIComponent(restoredThread.id)}`, { replace: true });
      }
      setNotice("chat.notices.restored");
    } catch (error) {
      console.error("Error restoring conversation", error);
      setNotice("chat.notices.restoreFailed");
    } finally {
      setIsArchiving(false);
    }
  };

  const handleAttachment = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setDraft((current) => `${current}${current ? " " : ""}[File: ${file.name}]`);
    event.target.value = "";
  };

  const handleVoiceNote = () => {
    setNotice("chat.notices.voiceNotesSoon");
  };

  const handleConfirmDish = async (dishId: string) => {
    if (!activeThreadId) return;
    try {
      await salonApi.confirmDish(activeThreadId, dishId);
      setMessages((prev) =>
        prev.map((msg) =>
          msg.attachment?.type === "dish_card" && msg.attachment.id === dishId
            ? { ...msg, attachment: { ...msg.attachment, confirmed: true } }
            : msg
        )
      );
    } catch (error) {
      console.error("Error confirming dish:", error);
      setNotice("chat.notices.confirmDishFailed");
    }
  };

  const handleVotePoll = async (pollId: string, optionId: string) => {
    if (!activeThreadId) return;
    try {
      await salonApi.voteSommelierPoll(activeThreadId, pollId, optionId);
      setMessages((prev) =>
        prev.map((msg) => {
          if (msg.attachment?.type !== "sommelier_poll" || msg.attachment.id !== pollId) return msg;
          return {
            ...msg,
            attachment: {
              ...msg.attachment,
              options: msg.attachment.options.map((opt) => ({
                ...opt,
                isSelected: opt.id === optionId,
              })),
            },
          };
        })
      );
    } catch (error) {
      console.error("Error submitting poll vote:", error);
      setNotice("chat.notices.submitVoteFailed");
    }
  };

  return (
    <AppLayout
      fullHeight
      isSaved={isSaved}
      onToggleSaved={() => {
        setIsSaved((current) => !current);
        setNotice(isSaved ? "chat.notices.removedSaved" : "chat.notices.saved");
      }}
    >
        {notice && (
          <div
            role="status"
            className="flex items-center justify-center gap-3 border-b border-[#fabc4d]/20 bg-[#211f1e] px-6 py-2 text-[11px] text-[#fabc4d]"
          >
            <span>{t(notice)}</span>
            <button
              type="button"
              onClick={() => setNotice(null)}
              className="text-[#a88a83] underline hover:text-[#e6e1df]"
            >
              {t("common.close")}
            </button>
          </div>
        )}

        <main className="grid min-h-0 flex-1 grid-cols-1 overflow-hidden bg-[#0f0e0d] min-[720px]:grid-cols-12">
          <section
            className={`col-span-1 min-h-0 flex-col justify-between border-r border-white/5 bg-[#1d1b1a]/95 min-[720px]:col-span-4 xl:col-span-3 ${
              mobilePane === "list" ? "flex" : "hidden min-[720px]:flex"
            }`}
          >
            <div className="flex h-full min-h-0 flex-col">
              <div className="flex flex-col gap-2 border-b border-white/5 p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-[11px] font-bold tracking-[2.75px] text-[#fabc4d] uppercase">
                      {t("chat.inbox")}
                    </p>
                    <h1 className="text-[20px] tracking-[-0.5px] text-[#e6e1df]">{t("navigation.messages")}</h1>
                  </div>
                  <div className="relative">
                    <button
                      type="button"
                      aria-label={t("chat.newConversation")}
                      aria-expanded={isNewChatOpen}
                      onClick={handleStartConversation}
                      className="flex size-8 items-center justify-center border border-white/5 bg-[#211f1e] hover:border-[#fabc4d]/40"
                    >
                      <Plus aria-hidden="true" className="size-3" strokeWidth={1.75} />
                    </button>

                    {isNewChatOpen && (
                      <div
                        role="dialog"
                        aria-label={t("chat.newConversation")}
                        className="absolute top-10 right-0 z-20 w-[min(18rem,calc(100vw-2rem))] border border-[#fabc4d]/20 bg-[#211f1e] p-3 shadow-2xl"
                      >
                        <div className="mb-3 flex items-start justify-between gap-3">
                          <div>
                            <p className="text-[10px] font-bold tracking-[1.8px] text-[#fabc4d] uppercase">
                              {t("chat.newMessage")}
                            </p>
                            <p className="mt-1 text-[12px] text-[#a88a83]">
                              {t("chat.chooseUser")}
                            </p>
                          </div>
                          <button
                            type="button"
                            aria-label={t("common.close")}
                            onClick={() => setIsNewChatOpen(false)}
                            className="text-[18px] leading-none text-[#a88a83] hover:text-[#e6e1df]"
                          >
                            ×
                          </button>
                        </div>

                        <div className="relative">
                          <Search
                            aria-hidden="true"
                            className="pointer-events-none absolute top-1/2 left-2.5 size-3 -translate-y-1/2 text-[#a88a83]"
                            strokeWidth={1.75}
                          />
                          <input
                            autoFocus
                            type="search"
                            aria-label={t("chat.searchUser")}
                            placeholder={t("chat.searchUser")}
                            value={newChatQuery}
                            onChange={(event) => setNewChatQuery(event.target.value)}
                            className="w-full border border-white/10 bg-[#0f0e0d]/80 py-2 pr-3 pl-8 text-[12px] text-[#e6e1df] outline-none placeholder:text-[#a88a83] focus:border-[#fabc4d]/40"
                          />
                        </div>
                        <NewChatUserList query={newChatQuery} onSelect={handleSelectUser} />
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex gap-2">
                  <button
                    type="button"
                    aria-pressed={!showArchivedThreads}
                    onClick={() => {
                      setShowArchivedThreads(false);
                      if (showArchivedThreads) {
                        setActiveThreadId(threads[0]?.id ?? null);
                        setMessages([]);
                      }
                    }}
                    className={`flex-1 border px-2 py-2 text-[10px] tracking-[1px] uppercase ${
                      !showArchivedThreads
                        ? "border-[#fabc4d]/30 bg-[#211f1e] text-[#fabc4d]"
                        : "border-white/5 text-[#a88a83] hover:bg-white/5"
                    }`}
                  >
                    {t("chat.conversations", { count: threads.length })}
                  </button>
                  <button
                    type="button"
                    aria-pressed={showArchivedThreads}
                    onClick={() => {
                      setShowArchivedThreads(true);
                      if (!showArchivedThreads) {
                        setActiveThreadId(archivedThreads[0]?.id ?? null);
                        setMessages([]);
                      }
                    }}
                    className={`flex-1 border px-2 py-2 text-[10px] tracking-[1px] uppercase ${
                      showArchivedThreads
                        ? "border-[#fabc4d]/30 bg-[#211f1e] text-[#fabc4d]"
                        : "border-white/5 text-[#a88a83] hover:bg-white/5"
                    }`}
                  >
                    {t("chat.archived", { count: archivedThreads.length })}
                  </button>
                </div>

                <div className="relative mt-1">
                  <Search
                    aria-hidden="true"
                    className="pointer-events-none absolute top-1/2 left-2.5 size-3 -translate-y-1/2"
                    strokeWidth={1.75}
                  />
                  <input
                    type="text"
                    aria-label={t("chat.searchConversations")}
                    placeholder={t("chat.searchConversations")}
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full border border-white/5 bg-[#0f0e0d]/80 py-2 pr-3 pl-8 text-[12px] text-[#e6e1df] outline-none placeholder:text-[#a88a83] focus:border-[#fabc4d]/40"
                  />
                </div>
              </div>

              {filteredThreads.length === 0 ? (
                <div className="flex flex-1 flex-col items-center justify-center px-6 py-12 text-center">
                  <div className="mb-3 flex size-10 items-center justify-center rounded-full border border-white/10 bg-[#211f1e] text-[#fabc4d]">
                    <MessageCircle aria-hidden="true" className="size-4" strokeWidth={1.5} />
                  </div>
                  <p className="text-[15px] text-[#e6e1df]">
                    {searchQuery.trim()
                      ? t("chat.noResults")
                      : showArchivedThreads
                        ? t("chat.noArchivedConversations")
                        : t("chat.noConversations")}
                  </p>
                  <p className="mt-1 text-[12px] leading-relaxed text-[#a88a83]">
                    {searchQuery.trim()
                      ? t("chat.tryAnotherSearch")
                      : showArchivedThreads
                        ? t("chat.archivedWillAppear")
                        : t("chat.startChatPrompt")}
                  </p>
                </div>
              ) : (
                <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
                  {filteredThreads.map((thread) => {
                    const isSelected = thread.id === activeThreadId;
                    return (
                      <article
                        key={thread.id}
                        data-thread-id={thread.id}
                        onClick={() => {
                          setActiveThreadId(thread.id);
                          setMobilePane("thread");
                          navigate(`/chat?userId=${encodeURIComponent(thread.id)}`, { replace: true });
                        }}
                        className={`cursor-pointer border-b border-white/5 p-3 transition-colors ${
                          isSelected
                            ? "border-l-2 border-l-[#fabc4d] bg-[#211f1e] pl-3.5"
                            : "hover:bg-white/[0.02]"
                        }`}
                      >
                        <div className="flex items-start gap-3">
                          <Avatar
                            name={thread.title}
                            src={profileImage(thread.avatarUrl)}
                            size="sm"
                          />
                          <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between text-[10px] tracking-[1px]">
                          <div className="flex items-center gap-2">
                            {thread.isLive && (
                              <span className="size-1.5 rounded-full bg-[#fabc4d] shadow-[0_0_6px_rgba(250,188,77,0.9)]" />
                            )}
                            <span
                              className={`uppercase ${
                                thread.isGoldCategory ? "text-[#fabc4d]" : "text-[#a88a83]"
                              }`}
                            >
                              {thread.category === "Conversation" ? t("chat.conversation") : thread.category}
                            </span>
                          </div>
                          <span className="text-[#a88a83]">{thread.timestamp}</span>
                        </div>

                        <h2 className="mt-1 truncate text-[15px] leading-snug text-[#e6e1df]">
                          {thread.title}
                        </h2>
                        <p className="truncate text-[12px] text-[#59413b]">{thread.participants}</p>

                        <p
                          className={`mt-1 text-[13px] leading-5 ${
                            thread.isItalicPreview ? "italic text-[#e0bfb7]" : "text-[#a88a83]"
                          }`}
                        >
                          {thread.preview}
                        </p>

                        <div className="mt-2 flex items-center justify-between border-t border-white/5 pt-2">
                          {thread.footerBadge ? (
                            <span className="bg-[#211f1e] px-1.5 py-0.5 text-[9px] tracking-[0.9px] text-[#fabc4d] uppercase">
                              {thread.footerBadge}
                            </span>
                          ) : (
                            <div className="flex items-center gap-2">
                              {thread.footerIcon && (
                                <img alt="" className="h-[11px] w-auto" src={thread.footerIcon} />
                              )}
                              <span className="text-[10px] tracking-[0.5px] text-[#a88a83] uppercase">
                                {thread.footerLabel}
                              </span>
                            </div>
                          )}

                          {thread.unreadCount ? (
                            <span className="flex size-4 items-center justify-center rounded-full bg-[#fabc4d] text-[9px] font-bold text-[#0f0e0d]">
                              {thread.unreadCount}
                            </span>
                          ) : (
                            thread.footerBadge &&
                            thread.footerIcon && (
                              <img alt="" className="h-[11px] w-auto" src={thread.footerIcon} />
                            )
                          )}
                        </div>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          </section>

          <section
            className={`col-span-1 min-h-0 flex-col justify-between bg-[#141312] min-[720px]:col-span-8 xl:col-span-9 ${
              mobilePane === "thread" ? "flex" : "hidden min-[720px]:flex"
            }`}
          >
            {!activeThread ? (
              <div className="flex flex-1 flex-col items-center justify-center p-6 text-center sm:p-8">
                <div className="flex size-16 items-center justify-center border border-[#fabc4d]/20 bg-[#1d1b1a] shadow-lg">
                  <MessageCircle aria-hidden="true" className="size-7" strokeWidth={1.25} />
                </div>
                <span className="mt-4 text-[10px] font-bold tracking-[2px] text-[#fabc4d] uppercase">
                  {t("chat.directMessaging")}
                </span>
                <h2 className="mt-1 text-[22px] text-[#e6e1df] sm:text-[24px]">
                  {t("chat.noConversationSelected")}
                </h2>
                <p className="mt-2 max-w-md text-[14px] leading-relaxed text-[#a88a83]">
                  {t("chat.selectOrStartConversation")}
                </p>
                <button
                  type="button"
                  onClick={() => setMobilePane("list")}
                  className="mt-4 border border-[#fabc4d]/30 px-4 py-2 text-[11px] tracking-[1px] text-[#fabc4d] uppercase min-[720px]:hidden"
                >
                  {t("chat.backToInbox")}
                </button>
              </div>
            ) : (
              <>
                <div className="flex items-start justify-between gap-3 border-b border-white/5 bg-[#141312]/90 p-3 backdrop-blur-sm sm:p-4">
                  <div className="flex min-w-0 items-start gap-2 sm:gap-3">
                    <button
                      type="button"
                      aria-label={t("chat.backToConversations")}
                      onClick={() => setMobilePane("list")}
                      className="mt-0.5 flex size-9 shrink-0 items-center justify-center border border-white/5 bg-[#211f1e] hover:border-white/20 min-[720px]:hidden"
                    >
                      <ArrowLeft aria-hidden="true" className="size-3.5" strokeWidth={1.5} />
                    </button>
                    <button
                      type="button"
                      aria-label={t("chat.openProfile", { name: activeThread.title })}
                      onClick={() => openUserProfile(navigate, activeThread.id)}
                      className="mt-0.5 hidden shrink-0 min-[720px]:block"
                    >
                      <Avatar
                        name={activeThread.title}
                        src={profileImage(activeThread.avatarUrl)}
                        size="sm"
                      />
                    </button>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="bg-[#ef6540]/20 px-1.5 py-0.5 text-[9px] tracking-[0.9px] text-[#ffb4a1] uppercase">
                          {t("chat.directChat")}
                        </span>
                        <span className="text-[10px] tracking-[1px] text-[#fabc4d] uppercase">
                          • {activeThread.category}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => openUserProfile(navigate, activeThread.id)}
                        className="mt-1 block max-w-full truncate text-left text-[20px] leading-[28px] tracking-[-0.6px] text-[#e6e1df] transition-colors hover:text-[#fabc4d] sm:text-[24px] sm:leading-[30px]"
                      >
                        {activeThread.title}
                      </button>
                      <button
                        type="button"
                        onClick={() => openUserProfile(navigate, activeThread.id)}
                        className="mt-0.5 block max-w-full truncate text-left text-[12px] text-[#a88a83] transition-colors hover:text-[#fabc4d]"
                      >
                        {activeThread.participants}
                      </button>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      aria-label={t("chat.information")}
                      aria-pressed={showThreadInfo}
                      onClick={() => setShowThreadInfo((current) => !current)}
                      className="flex size-8 items-center justify-center border border-white/5 bg-[#211f1e] hover:border-white/20"
                    >
                      <Info aria-hidden="true" className="size-3.5" strokeWidth={1.5} />
                    </button>
                    <button
                      type="button"
                      disabled={isArchiving}
                      onClick={() => void (showArchivedThreads
                        ? handleUnarchiveThread()
                        : handleArchiveThread())}
                      className="flex items-center gap-1.5 border border-[#fabc4d]/20 bg-[#211f1e] px-2 py-1.5 text-[10px] tracking-[1px] text-[#fabc4d] uppercase hover:bg-[#fabc4d]/10 disabled:opacity-50 sm:px-3"
                    >
                      <Archive aria-hidden="true" className="size-3.5" strokeWidth={1.5} />
                      <span className="hidden sm:inline">{showArchivedThreads ? t("chat.restore") : t("chat.archive")}</span>
                    </button>
                  </div>
                </div>
                {showThreadInfo && (
                  <div className="border-b border-white/5 bg-[#1d1b1a] px-4 py-3 text-[12px] text-[#a88a83] sm:px-6">
                    <span className="text-[#fabc4d]">{t("chat.participants")}:</span>{" "}
                    <button
                      type="button"
                      onClick={() => openUserProfile(navigate, activeThread.id)}
                      className="transition-colors hover:text-[#fabc4d]"
                    >
                      {activeThread.participants}
                    </button>
                  </div>
                )}

                <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-3 sm:gap-6 sm:p-6">
                  {messages.length === 0 ? (
                    <div className="my-auto flex flex-col items-center justify-center py-12 text-center">
                      <p className="text-[16px] text-[#e6e1df]">{t("chat.noMessages")}</p>
                      <p className="mt-1 max-w-xs text-[13px] text-[#a88a83]">
                        {t("chat.startConversationPrompt")}
                      </p>
                    </div>
                  ) : (
                    <>
                      <div className="py-2 text-center">
                        <span className="text-[10px] tracking-[2px] text-[#a88a83] uppercase">
                          — {t("chat.conversationStart")} —
                        </span>
                      </div>

                      {messages.map((msg) => {
                        if (msg.attachment?.type === "dish_card") {
                          const dish = msg.attachment;
                          return (
                            <div key={msg.id} className="w-full max-w-[620px] sm:pl-11">
                              <div className="grid grid-cols-1 border border-white/10 bg-[#211f1e] shadow-xl sm:grid-cols-12">
                                <div className="relative min-h-[180px] overflow-hidden bg-[#363433] sm:col-span-5 sm:min-h-[240px]">
                                  <img
                                    alt={dish.title}
                                    className="size-full object-cover"
                                    src={dish.imageUrl}
                                  />
                                  <span className="absolute top-2 left-2 border border-[#fabc4d]/20 bg-[#0f0e0d]/80 px-2 py-0.5 text-[8px] tracking-[0.8px] text-[#fabc4d] uppercase backdrop-blur-xs">
                                    {dish.badge}
                                  </span>
                                </div>

                                <div className="flex flex-col justify-between p-4 sm:col-span-7">
                                  <div className="pt-1">
                                    <p className="text-[9px] tracking-[1.8px] text-[#fabc4d] uppercase">
                                      {dish.label}
                                    </p>
                                    <h3 className="mt-1 text-[18px] leading-snug text-[#e6e1df]">
                                      {dish.title}
                                    </h3>
                                    <p className="mt-1.5 text-[13px] leading-relaxed text-[#a88a83]">
                                      {dish.description}
                                    </p>
                                  </div>

                                  <div className="mt-4 flex flex-col gap-3 border-t border-white/5 pt-3 sm:flex-row sm:items-center sm:justify-between">
                                    <div className="text-[10px] text-[#a88a83]">
                                      <p>{t("chat.scheduledTime")}</p>
                                      <p>{dish.scheduledTime}</p>
                                    </div>
                                    <button
                                      type="button"
                                      onClick={() => void handleConfirmDish(dish.id)}
                                      disabled={dish.confirmed}
                                      className="bg-[#ef6540] px-6 py-1.5 text-[10px] tracking-[0.5px] text-[#611300] uppercase transition-opacity hover:opacity-90 disabled:opacity-50"
                                    >
                                      {dish.confirmed ? "DISH CONFIRMED" : "CONFIRM DISH"}
                                    </button>
                                  </div>
                                </div>
                              </div>
                            </div>
                          );
                        }

                        if (msg.attachment?.type === "sommelier_poll") {
                          const poll = msg.attachment;
                          return (
                            <div key={msg.id} className="w-full max-w-[556px] sm:pl-11">
                              <div className="flex flex-col gap-3 border border-[#fabc4d]/20 bg-[#1d1b1a] p-4 shadow-lg">
                                <div className="flex items-center justify-between">
                                  <div className="flex items-center gap-2">
                                    <Wine aria-hidden="true" className="size-3 text-[#fabc4d]" strokeWidth={1.5} />
                                    <span className="text-[10px] tracking-[1px] text-[#fabc4d] uppercase">
                                      {poll.title}
                                    </span>
                                  </div>
                                  <span className="text-[9px] text-[#a88a83] uppercase">
                                    {poll.totalVotes} VOTES
                                  </span>
                                </div>

                                <div className="flex flex-col gap-2">
                                  {poll.options.map((opt) => (
                                    <button
                                      key={opt.id}
                                      type="button"
                                      onClick={() => void handleVotePoll(poll.id, opt.id)}
                                      className={`flex w-full items-center justify-between border p-2.5 text-left transition-colors ${
                                        opt.isSelected
                                          ? "border-[#fabc4d]/40 bg-[#211f1e]"
                                          : "border-white/5 bg-[#211f1e]/50 hover:border-white/15"
                                      }`}
                                    >
                                      <div className="flex items-center gap-2">
                                        <span
                                          className={`flex size-3.5 items-center justify-center rounded-full border bg-white ${
                                            opt.isSelected ? "border-[#ffb4a1]" : "border-[#767676]"
                                          }`}
                                        >
                                          {opt.isSelected && (
                                            <span className="size-2 rounded-full bg-[#ffb4a1]" />
                                          )}
                                        </span>
                                        <span className="text-[12px] text-[#e6e1df]">
                                          {opt.label}
                                        </span>
                                      </div>
                                      <span
                                        className={`text-[10px] ${
                                          opt.isSelected
                                            ? "font-bold text-[#fabc4d]"
                                            : "text-[#a88a83]"
                                        }`}
                                      >
                                        {opt.isSelected
                                          ? `Selected ${opt.percentage}%`
                                          : `${opt.percentage}%`}
                                      </span>
                                    </button>
                                  ))}
                                </div>
                              </div>
                            </div>
                          );
                        }

                        if (msg.attachment?.type === "voice_note") {
                          const voice = msg.attachment;
                          const activeBars = Math.round(
                            voice.waveformHeights.length * (voice.playedRatio ?? 0.5)
                          );
                          return (
                            <div key={msg.id} className="flex w-full max-w-[min(436px,100%)] items-start gap-3">
                              <button
                                type="button"
                                aria-label={`Open ${msg.senderName}'s profile`}
                                onClick={() => openUserProfile(navigate, msg.senderId ?? (msg.isOwn ? user?.id : activeThreadId))}
                                className="shrink-0"
                              >
                                <Avatar
                                  name={msg.senderName}
                                  src={profileImage(msg.senderAvatarUrl)}
                                  size="sm"
                                />
                              </button>
                              <div className="flex flex-1 flex-col gap-1">
                                <div className="flex items-baseline gap-2">
                                  <button
                                    type="button"
                                    onClick={() => openUserProfile(navigate, msg.senderId ?? (msg.isOwn ? user?.id : activeThreadId))}
                                    className="text-[12px] font-bold text-[#e6e1df] transition-colors hover:text-[#fabc4d]"
                                  >
                                    {msg.senderName}
                                  </button>
                                  <span className="text-[9px] text-[#a88a83]">{msg.timestamp}</span>
                                </div>
                                <div className="flex items-center gap-3 border border-white/5 bg-[#1d1b1a] p-3">
                                  <button
                                    type="button"
                                    aria-label={t("chat.playVoiceNote")}
                                    className="flex size-8 shrink-0 items-center justify-center bg-[#ffb4a1]"
                                  >
                                    <Play aria-hidden="true" className="size-3.5 text-[#611300]" fill="currentColor" strokeWidth={1.5} />
                                  </button>
                                  <div className="flex flex-1 flex-col gap-1.5">
                                    <div className="flex items-center justify-between">
                                      <span className="text-[9px] tracking-[0.9px] text-[#fabc4d] uppercase">
                                        {voice.label}
                                      </span>
                                      <span className="text-[9px] text-[#a88a83]">
                                        {voice.duration}
                                      </span>
                                    </div>
                                    <div className="flex h-4 items-center gap-0.5">
                                      {voice.waveformHeights.map((h, idx) => (
                                        <span
                                          key={idx}
                                          style={{ height: `${h}px` }}
                                          className={`w-1 rounded-full ${
                                            idx < activeBars ? "bg-[#fabc4d]" : "bg-white/20"
                                          }`}
                                        />
                                      ))}
                                    </div>
                                  </div>
                                </div>
                                <span className="pl-1 text-[9px] text-[#a88a83]">
                                  {voice.caption}
                                </span>
                              </div>
                            </div>
                          );
                        }

                        return (
                          <div
                            key={msg.id}
                            className={`flex w-full max-w-[min(436px,100%)] items-start gap-3 ${
                              msg.isOwn ? "ml-auto flex-row-reverse" : ""
                            }`}
                          >
                            <button
                              type="button"
                              aria-label={`Open ${msg.senderName}'s profile`}
                              onClick={() => openUserProfile(navigate, msg.senderId ?? (msg.isOwn ? user?.id : activeThreadId))}
                              className="relative shrink-0"
                            >
                              <Avatar
                                name={msg.senderName}
                                src={profileImage(msg.senderAvatarUrl)}
                                size="sm"
                              />
                              {msg.isChefVerified && (
                                <BadgeCheck
                                  aria-label={t("chat.verifiedChef")}
                                  className="absolute -right-1 -bottom-1 size-3.5"
                                  strokeWidth={2}
                                />
                              )}
                            </button>

                            <div
                              className={`flex flex-col gap-1 ${
                                msg.isOwn ? "items-end" : "items-start"
                              }`}
                            >
                              <div className="flex items-baseline gap-2">
                                {msg.isOwn ? (
                                  <>
                                    <span className="text-[9px] text-[#a88a83]">
                                      {msg.timestamp}
                                    </span>
                                    {msg.senderRole && (
                                      <span className="text-[9px] tracking-[0.45px] text-[#ffb4a1] uppercase">
                                        {msg.senderRole}
                                      </span>
                                    )}
                                    <button
                                      type="button"
                                      onClick={() => openUserProfile(navigate, msg.senderId ?? user?.id)}
                                      className="text-[12px] font-bold text-[#e6e1df] transition-colors hover:text-[#fabc4d]"
                                    >
                                      {msg.senderName}
                                    </button>
                                  </>
                                ) : (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => openUserProfile(navigate, msg.senderId ?? activeThreadId)}
                                      className="text-[12px] font-bold text-[#e6e1df] transition-colors hover:text-[#fabc4d]"
                                    >
                                      {msg.senderName}
                                    </button>
                                    {msg.senderRole && (
                                      <span className="text-[9px] tracking-[0.45px] text-[#fabc4d] uppercase">
                                        {msg.senderRole}
                                      </span>
                                    )}
                                    <span className="text-[9px] text-[#a88a83]">
                                      {msg.timestamp}
                                    </span>
                                  </>
                                )}
                              </div>

                              <div
                                className={`border p-4 text-[15px] leading-[24.38px] text-[#e6e1df] shadow-md ${
                                  msg.isOwn
                                    ? "border-[#ef6540]/30 bg-[#ef6540]/15"
                                    : "border-white/5 bg-[#1d1b1a]"
                                }`}
                              >
                                <p>{msg.text}</p>
                                {msg.isOwn && msg.deliveryStatus && (
                                  <span className="mt-1 block text-right text-[9px] tracking-[0.5px] text-[#a88a83] uppercase">
                                    {msg.deliveryStatus}
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                      <div ref={messagesEndRef} />
                    </>
                  )}
                </div>

                <form
                  onSubmit={(e) => void handleSendMessage(e)}
                  className="shrink-0 border-t border-white/5 bg-[#0f0e0d]/90 p-3 backdrop-blur-sm sm:p-4"
                >
                  <div className="flex flex-col gap-2 border border-white/5 bg-[#211f1e] p-2.5">
                    <div className="flex items-center justify-between px-2 pt-1">
                      <div className="flex items-center gap-2">
                        <span className="size-1.5 rounded-full bg-[#fabc4d]" />
                        <span className="text-[9px] tracking-[0.9px] text-[#fabc4d] uppercase">
                          NEW MESSAGE
                        </span>
                      </div>

                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          aria-label={t("chat.voiceNote")}
                          onClick={handleVoiceNote}
                          className="hover:opacity-80"
                        >
                          <Mic aria-hidden="true" className="size-3.5" strokeWidth={1.5} />
                        </button>
                        <button
                          type="button"
                          aria-label={t("chat.attachImage")}
                          onClick={() => imageInputRef.current?.click()}
                          className="hover:opacity-80"
                        >
                          <Image aria-hidden="true" className="size-3.5" strokeWidth={1.5} />
                        </button>
                        <button
                          type="button"
                          aria-label={t("chat.attachFile")}
                          onClick={() => fileInputRef.current?.click()}
                          className="hover:opacity-80"
                        >
                          <Paperclip aria-hidden="true" className="size-3.5" strokeWidth={1.5} />
                        </button>
                      </div>
                    </div>
                    <input
                      ref={imageInputRef}
                      type="file"
                      className="hidden"
                      onChange={handleAttachment}
                    />
                    <input
                      ref={fileInputRef}
                      type="file"
                      className="hidden"
                      onChange={handleAttachment}
                    />

                    <textarea
                      rows={2}
                      aria-label={t("chat.typeMessage")}
                      placeholder={t("chat.typeMessage")}
                      value={draft}
                      onChange={(e) => {
                        const nextDraft = e.target.value;
                        setDraft(nextDraft);

                        if (!activeThreadId) return;
                        sendMessage({
                          event: "chat:typing",
                          data: { receiverId: activeThreadId, isTyping: nextDraft.trim().length > 0 },
                        });
                      }}
                      onKeyDown={(e) => {
                        if (e.key !== "Enter" || e.shiftKey) return;
                        e.preventDefault();
                        if (!isSending && draft.trim()) void handleSendMessage();
                      }}
                      onBlur={() => {
                        if (activeThreadId) {
                          sendMessage({
                            event: "chat:typing",
                            data: { receiverId: activeThreadId, isTyping: false },
                          });
                        }
                      }}
                      className="w-full resize-none bg-transparent px-2 py-1 text-[13px] leading-5 text-[#e6e1df] outline-none placeholder:text-[#a88a83]/70"
                    />

                    <div className="flex items-center justify-between gap-2 border-t border-white/5 pt-2">
                      <span className="hidden pl-2 text-[9px] tracking-[0.45px] text-[#a88a83] uppercase sm:inline">
                        {isTyping ? "TYPING..." : "ACTIVE CHAT"}
                      </span>
                      <span className="pl-2 text-[9px] tracking-[0.45px] text-[#a88a83] uppercase sm:hidden">
                        {isTyping ? "TYPING..." : ""}
                      </span>

                      <button
                        type="submit"
                        disabled={isSending || !draft.trim()}
                        className="flex items-center gap-2 bg-[#ef6540] px-3 py-1.5 text-[13px] tracking-[0.35px] text-[#611300] shadow-[0_2px_6px_rgba(239,101,64,0.3)] transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50 sm:px-4 sm:text-[14px]"
                      >
                        <span className="hidden sm:inline">{t("chat.sendMessage")}</span>
                        <span className="sm:hidden">{t("chat.send")}</span>
                        <Send aria-hidden="true" className="size-3.5" strokeWidth={1.75} />
                      </button>
                    </div>
                  </div>
                </form>
              </>
            )}
          </section>
        </main>
    </AppLayout>
  );
}