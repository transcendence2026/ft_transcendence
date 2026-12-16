import { FormEvent, useEffect, useRef, useState } from "react";
import { Bot, LoaderCircle, MessageCircle, Send, Sparkles, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { fetchWithLanguage as fetch } from "../api/fetchWithLanguage";
import type { TFunction } from "i18next";

type ChatRole = "user" | "assistant";

interface ChatMessage {
  id: string;
  role: ChatRole;
  content: string;
}

interface AiChatRequest {
  messages: Array<{
    role: ChatRole;
    content: string;
  }>;
  showPlanning: boolean;
}

const suggestedQuestionKeys = [
  "ai.suggestions.cheapestDish",
  "ai.suggestions.highestRated",
  "ai.suggestions.mostPopular",
];

const CHAT_REQUEST_TIMEOUT_MS = 300_000;
const MAX_CHAT_MESSAGE_LENGTH = 2000;

function isAiChatResponse(value: unknown): value is { reply: string } {
  return (
    typeof value === "object" &&
    value !== null &&
    "reply" in value &&
    typeof value.reply === "string"
  );
}

async function postAiChat(request: AiChatRequest, t: TFunction): Promise<Response> {
  const options: RequestInit = {
    method: "POST",
    credentials: "include",
    signal: AbortSignal.timeout(CHAT_REQUEST_TIMEOUT_MS),
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(request),
  };
  let response = await fetch("/api/ai/chat", options);
  if (response.status !== 401) return response;

  const refreshResponse = await fetch("/api/auth/refresh", {
    method: "POST",
    credentials: "include",
  });
  if (refreshResponse.status === 401) {
    throw new Error(t("ai.errors.sessionExpired"));
  }
  if (!refreshResponse.ok) {
    throw new Error(
      t("ai.errors.refreshFailed", { status: refreshResponse.status }),
    );
  }

  response = await fetch("/api/ai/chat", options);
  if (response.status === 401) {
    throw new Error(t("ai.errors.sessionExpired"));
  }
  return response;
}

export function AiChatWidget() {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [showPlanning, setShowPlanning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isSending, isOpen]);

  useEffect(() => {
    if (isOpen) inputRef.current?.focus();
  }, [isOpen]);

  const sendMessage = async (content: string) => {
    const trimmedContent = content.trim();
    if (!trimmedContent || isSending) return;

    const userMessage: ChatMessage = {
      id: crypto.randomUUID(),
      role: "user",
      content: trimmedContent,
    };
    const conversation = [...messages, userMessage];
    setMessages(conversation);
    setDraft("");
    setError(null);
    setIsSending(true);

    try {
      const request: AiChatRequest = {
        messages: conversation.slice(-20).map(({ role, content: messageContent }) => ({
          role,
          content:
            role === "assistant"
              ? messageContent.slice(-MAX_CHAT_MESSAGE_LENGTH)
              : messageContent,
        })),
        showPlanning,
      };
      const response = await postAiChat(request, t);
      if (!response.ok) {
        if (response.status === 504) {
          throw new Error(t("ai.errors.timeout"));
        }
        throw new Error(t("ai.errors.serviceStatus", { status: response.status }));
      }

      const result: unknown = await response.json();
      if (!isAiChatResponse(result) || !result.reply.trim()) {
        throw new Error(t("ai.errors.invalidResponse"));
      }

      setMessages((current) => [
        ...current,
        {
          id: crypto.randomUUID(),
          role: "assistant",
          content: result.reply.trim(),
        },
      ]);
    } catch (sendError) {
      if (sendError instanceof Error && sendError.name === "TimeoutError") {
        setError(t("ai.errors.timeout"));
      } else {
        setError(
          sendError instanceof Error
            ? sendError.message
            : t("ai.errors.connection"),
        );
      }
    } finally {
      setIsSending(false);
    }
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void sendMessage(draft);
  };

  return (
    <div className="fixed right-5 bottom-5 z-40 flex flex-col items-end gap-3 sm:right-7 sm:bottom-7">
      {isOpen && (
        <section
          role="dialog"
          aria-label={t("ai.title")}
          className="flex h-[min(560px,calc(100dvh-7rem))] w-[min(380px,calc(100vw-2.5rem))] flex-col overflow-hidden border border-white/10 bg-[#171615] shadow-2xl shadow-black/50"
        >
          <header className="flex items-center justify-between border-b border-white/10 bg-[#211f1e] px-4 py-3">
            <div className="flex items-center gap-3">
              <span className="flex size-9 items-center justify-center border border-[#fabc4d]/30 bg-[#2b2a28] text-[#fabc4d]">
                <Bot aria-hidden="true" className="size-5" strokeWidth={1.5} />
              </span>
              <div>
                <h2 className="text-sm font-semibold text-[#e6e1df]">{t("ai.title")}</h2>
                <p className="text-[10px] tracking-[1px] text-[#a88a83] uppercase">
                  {t("ai.subtitle")}
                </p>
              </div>
            </div>
            <button
              type="button"
              aria-label={t("ai.close")}
              onClick={() => setIsOpen(false)}
              className="flex size-8 items-center justify-center text-[#a88a83] transition-colors hover:text-[#e6e1df]"
            >
              <X aria-hidden="true" className="size-4" />
            </button>
          </header>

          <div
            aria-live="polite"
            className="scrollbar-hidden flex-1 space-y-3 overflow-y-auto p-4"
          >
            {messages.length === 0 ? (
              <div className="flex h-full flex-col justify-center">
                <div className="mb-4 text-center">
                  <Sparkles aria-hidden="true" className="mx-auto mb-2 size-6 text-[#fabc4d]" />
                  <p className="text-sm text-[#e6e1df]">{t("ai.emptyTitle")}</p>
                  <p className="mt-1 text-xs leading-relaxed text-[#a88a83]">
                    {t("ai.emptyDescription")}
                  </p>
                </div>
                <div className="space-y-2">
                  {suggestedQuestionKeys.map((questionKey) => (
                    <button
                      key={questionKey}
                      type="button"
                      disabled={isSending}
                      onClick={() => void sendMessage(t(questionKey))}
                      className="w-full border border-white/10 bg-[#211f1e] px-3 py-2 text-left text-xs text-[#e6e1df] transition-colors hover:border-[#fabc4d]/40 hover:text-[#fabc4d] disabled:opacity-50"
                    >
                      {t(questionKey)}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((message) => (
                <div
                  key={message.id}
                  className={`flex ${message.role === "user" ? "justify-end" : "justify-start"}`}
                >
                  <p
                    className={`max-w-[85%] whitespace-pre-wrap px-3 py-2 text-sm leading-5 ${
                      message.role === "user"
                        ? "bg-[#fabc4d] text-[#211f1e]"
                        : "border border-white/10 bg-[#211f1e] text-[#e6e1df]"
                    }`}
                  >
                    {message.content}
                  </p>
                </div>
              ))
            )}
            {isSending && (
              <div className="flex items-center gap-2 text-xs text-[#a88a83]">
                <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
                {t("ai.preparing")}
              </div>
            )}
            {error && (
              <p role="alert" className="border border-red-400/20 bg-red-950/30 px-3 py-2 text-xs text-red-200">
                {error}
              </p>
            )}
            <div ref={messagesEndRef} />
          </div>

          <form onSubmit={handleSubmit} className="border-t border-white/10 p-3">
            <label className="mb-2 flex w-fit cursor-pointer items-center gap-2 text-[11px] text-[#a88a83]">
              <input
                type="checkbox"
                checked={showPlanning}
                onChange={(event) => setShowPlanning(event.target.checked)}
                className="accent-[#fabc4d]"
              />
              {t("ai.showPlanning")}
            </label>
            <label htmlFor="ai-chat-message" className="sr-only">
              {t("ai.enterQuestion")}
            </label>
            <div className="flex items-end gap-2 border border-white/10 bg-[#0f0e0d] p-2 focus-within:border-[#fabc4d]/50">
              <textarea
                ref={inputRef}
                id="ai-chat-message"
                rows={1}
                maxLength={MAX_CHAT_MESSAGE_LENGTH}
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.shiftKey) {
                    event.preventDefault();
                    event.currentTarget.form?.requestSubmit();
                  }
                }}
                placeholder={t("ai.placeholder")}
                className="max-h-24 min-h-8 flex-1 resize-y bg-transparent px-1 py-1 text-sm text-[#e6e1df] outline-none placeholder:text-[#756762]"
              />
              <button
                type="submit"
                aria-label={t("ai.sendQuestion")}
                disabled={isSending || !draft.trim()}
                className="flex size-8 shrink-0 items-center justify-center bg-[#fabc4d] text-[#211f1e] transition-opacity hover:opacity-80 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Send aria-hidden="true" className="size-4" />
              </button>
            </div>
            <p className="mt-2 text-[10px] text-[#756762]">
              {t("ai.keyboardHint")}
            </p>
          </form>
        </section>
      )}

      <button
        type="button"
        aria-label={t(isOpen ? "ai.close" : "ai.open")}
        aria-expanded={isOpen}
        onClick={() => setIsOpen((open) => !open)}
        className="flex size-14 items-center justify-center rounded-full border border-[#fabc4d]/50 bg-[#fabc4d] text-[#211f1e] shadow-lg shadow-black/40 transition-transform hover:scale-105"
      >
        {isOpen ? (
          <X aria-hidden="true" className="size-6" />
        ) : (
          <MessageCircle aria-hidden="true" className="size-6" />
        )}
      </button>
    </div>
  );
}
