import { lazy, Suspense, useEffect, useRef, useState } from "react";
import axios from "axios";
import { useLocation, useNavigate } from "react-router-dom";
import { Avatar } from "../components/Avatar";
import { Badge } from "../components/Badge";
import { Button } from "../components/Button";
import { ImageDropzone } from "../components/ImageDropzone";
import { Loader } from "../components/Loader";
import { SocialPostCard } from "../components/SocialPostCard";
import ProtectedRoute from "../components/ProtectedRoute";
import { TwoFactorSettings } from "../components/TwoFactorSettings";
import { useAuth } from "../../context/AuthContext";
import { useWebSocket } from "@/context/WebSocketContext";
import AppLayout, { SidebarAccount } from "../components/AppLayout";
import { useTranslation } from "react-i18next";
import type { TFunction } from "i18next";
import { Heart, MessageCircle, Share2 } from "lucide-react";

const AiChatWidget = lazy(() =>
  import("../components/AiChatWidget").then((module) => ({
    default: module.AiChatWidget,
  })),
);

const API_BASE_URL = import.meta.env.VITE_API_URL !== undefined 
  ? import.meta.env.VITE_API_URL 
  : (import.meta.env.DEV ? "http://localhost:3000" : "");

interface FeedPost {
  id: string;
  title: string;
  content: string;
  createdAt: string;
  author: { id: string; username: string; profile?: { avatarUrl: string | null } | null };
  images: { id: string; url: string }[];
  friendship: { status: string; requestId: string | null };
}

interface FeedResponse {
  items: FeedPost[];
  nextCursor: string | null;
  hasMore: boolean;
}

const placeholderPosts: FeedPost[] = [
  {
    id: "placeholder-1",
    title: "The feed is ready for your table",
    content:
      "No posts available yet. Share your next dish with the community and it will appear here.",
    createdAt: new Date().toISOString(),
    author: { id: "placeholder-author", username: "transcendence", profile: null },
    images: [],
    friendship: { status: "SELF", requestId: null },
  },
];
type CreatedPost = Omit<FeedPost, "friendship">;

function formatDate(value: string, locale: string, t: TFunction) {
  const minutes = Math.floor((Date.now() - new Date(value).getTime()) / 60000);
  if (minutes < 1) return t("dashboard.justNow");
  if (minutes < 60) return t("dashboard.minutesAgo", { count: minutes });
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return t("dashboard.hoursAgo", { count: hours });
  return new Date(value).toLocaleDateString(locale, { month: "short", day: "numeric" });
}

function imageUrl(url: string) {
  return url.startsWith("http") ? url : `${API_BASE_URL}${url.startsWith("/") ? "" : "/"}${url}`;
}

function isValidHttpImageUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return (url.protocol === "http:" || url.protocol === "https:") && Boolean(url.hostname);
  } catch {
    return false;
  }
}

export function PostCard({ post }: { post: FeedPost }) {
  const { t, i18n } = useTranslation();
  const [liked, setLiked] = useState(false);
  const [friendshipStatus, setFriendshipStatus] = useState(post.friendship?.status ?? "NONE");
  const [friendshipLoading, setFriendshipLoading] = useState(false);
  const navigate = useNavigate();
  const isPlaceholder = post.id.startsWith("placeholder-") || post.id === "placeholder-1";

  const addFriend = async () => {
    setFriendshipLoading(true);
    try {
      await axios.post(`${API_BASE_URL}/api/friends/requests/${post.author.id}`);
      setFriendshipStatus("PENDING");
    } finally {
      setFriendshipLoading(false);
    }
  };

  return (
    <article className="border border-white/5 bg-[#1d1b1a] p-5">
      <div className="flex items-start justify-between gap-4">
        <div className="flex min-w-0 gap-3">
          <Avatar
            name={post.author.username}
            src={post.author.profile?.avatarUrl ? imageUrl(post.author.profile.avatarUrl) : null}
            size="sm"
          />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                className="truncate text-left text-sm font-semibold text-[#e6e1df] hover:text-[#fabc4d]"
                onClick={() => navigate(`/profile/${post.author.id}`)}
              >
                {post.author.username}
              </button>
              {/*<Badge tone="muted">{isPlaceholder ? "welcome" : post.title.split(" ")[0]}</Badge>*/}
            </div>
            <p className="mt-1 text-xs text-[#a88a83]">
              @{post.author.username} <span className="px-1">·</span> {formatDate(post.createdAt, i18n.resolvedLanguage ?? "en", t)}
            </p>
          </div>
        </div>
        {(friendshipStatus === "NONE" || friendshipStatus === "DECLINED") && !isPlaceholder && (
          <Button
            type="button"
            variant="ghost"
            disabled={friendshipLoading}
            onClick={() => void addFriend()}
            className="px-2 py-1 text-xs text-[#ffb4a1]"
          >
            {friendshipLoading ? "..." : t("dashboard.addFriend")}
          </Button>
        )}
        {friendshipStatus === "PENDING" && <Badge tone="muted">{t("dashboard.requestSent")}</Badge>}
        {friendshipStatus === "ACCEPTED" && <Badge tone="success">{t("dashboard.friends")}</Badge>}
      </div>
      <div className="mt-5">
        <h2 className="text-xl text-[#e6e1df]">{isPlaceholder ? t("dashboard.placeholderTitle") : post.title}</h2>
        <p className="mt-2 whitespace-pre-line text-sm leading-7 text-[#a88a83]">{isPlaceholder ? t("dashboard.placeholderContent") : post.content}</p>
      </div>
      {post.images.length > 0 && (
        <div className={`mt-5 grid gap-2 ${post.images.length > 1 ? "grid-cols-2" : "grid-cols-1"}`}>
          {post.images.slice(0, 4).map((image) => (
            <img
              key={image.id}
              src={imageUrl(image.url)}
              alt={t("dashboard.dishSharedBy", { name: post.author.username })}
              className="aspect-[4/3] w-full object-cover"
            />
          ))}
        </div>
      )}
      <div className="mt-5 flex items-center gap-5 border-t border-white/5 pt-4 text-xs text-[#a88a83]">
        <Button
          type="button"
          variant="ghost"
          aria-pressed={liked}
          onClick={() => setLiked((value) => !value)}
          className={`px-0 py-0 text-xs ${liked ? "text-[#ffb4a1]" : "text-[#a88a83]"}`}
        >
          <Heart
            size={14}
            aria-hidden="true"
            className={liked ? "fill-current" : ""}
          />
          {liked ? 1 : 0}
        </Button>
        <Button type="button" variant="ghost" className="px-0 py-0 text-xs text-[#a88a83]">
          <MessageCircle size={14} aria-hidden="true" />
          0
        </Button>
        <Button type="button" variant="ghost" className="px-0 py-0 text-xs text-[#a88a83]">
          <Share2 size={14} aria-hidden="true" />
          {t("dashboard.share")}
        </Button>
      </div>
    </article>
  );
}

function DashboardContent() {
  const { t } = useTranslation();
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const { sendMessage, messages } = useWebSocket();
  void sendMessage;
  void messages;
  const username = user?.username ?? "User";

  const sentinelRef = useRef<HTMLDivElement>(null);
  const [posts, setPosts] = useState<FeedPost[]>(placeholderPosts);
  const [cursor, setCursor] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(true);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [usingPlaceholder, setUsingPlaceholder] = useState(false);
  const [postTitle, setPostTitle] = useState("");
  const [postContent, setPostContent] = useState("");
  const [postImage, setPostImage] = useState<File | null>(null);
  const [postImageUrl, setPostImageUrl] = useState("");
  const [imageSource, setImageSource] = useState<"upload" | "url">("upload");
  const [postImageKey, setPostImageKey] = useState(0);
  const [postImageProgress, setPostImageProgress] = useState(0);
  const [showPostComposer, setShowPostComposer] = useState(false);
  const [posting, setPosting] = useState(false);
  const [postError, setPostError] = useState<string | null>(null);
  const [highlightedPostId, setHighlightedPostId] = useState<string | null>(null);
  const ensuredPostId = useRef<string | null>(null);

  const handleLogout = async () => {
    await logout();
  };

  useEffect(() => {
    let cancelled = false;
    void axios
      .get<FeedResponse>(`${API_BASE_URL}/api/social/feed?limit=8`, {
        validateStatus: (status) => status < 500,
      })
      .then(({ data, status }) => {
        if (cancelled) return;
        if (status >= 400 || !data.items?.length) {
          setPosts(placeholderPosts);
          setUsingPlaceholder(true);
          setHasMore(false);
          return;
        }
        setPosts(data.items);
        setCursor(data.nextCursor);
        setHasMore(data.hasMore);
        setUsingPlaceholder(false);
      })
      .catch(() => {
        if (!cancelled) {
          setPosts(placeholderPosts);
          setUsingPlaceholder(true);
          setHasMore(false);
          setError(t("dashboard.feedUnavailable"));
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const targetPostId = location.hash.startsWith("#post-")
    ? decodeURIComponent(location.hash.slice("#post-".length))
    : null;

  useEffect(() => {
    if (!targetPostId || loading) return;

    const revealPost = () => {
      setHighlightedPostId(targetPostId);
      requestAnimationFrame(() => {
        document.getElementById(`post-${targetPostId}`)?.scrollIntoView({
          behavior: "smooth",
          block: "center",
        });
      });
    };

    if (posts.some((post) => post.id === targetPostId)) {
      if (ensuredPostId.current === `shown:${targetPostId}`) return;
      ensuredPostId.current = `shown:${targetPostId}`;
      revealPost();
      return;
    }

    if (
      ensuredPostId.current === targetPostId
      || ensuredPostId.current === `missing:${targetPostId}`
    ) {
      return;
    }

    ensuredPostId.current = targetPostId;
    let cancelled = false;
    void axios
      .get<Omit<FeedPost, "friendship">>(`${API_BASE_URL}/api/posts/${targetPostId}`, {
        validateStatus: (status) => status < 500,
      })
      .then(({ data, status }) => {
        if (cancelled) return;
        if (status >= 400 || !data?.id) {
          ensuredPostId.current = `missing:${targetPostId}`;
          setError(t("dashboard.postUnavailable"));
          return;
        }
        const post: FeedPost = {
          ...data,
          images: data.images ?? [],
          friendship: { status: "NONE", requestId: null },
        };
        setUsingPlaceholder(false);
        setPosts((current) => (
          current.some((item) => item.id === post.id)
            ? current
            : [post, ...current.filter((item) => !item.id.startsWith("placeholder-"))]
        ));
      })
      .catch(() => {
        if (cancelled) return;
        ensuredPostId.current = `missing:${targetPostId}`;
        setError(t("dashboard.postUnavailable"));
      });

    return () => {
      cancelled = true;
      if (ensuredPostId.current === targetPostId) ensuredPostId.current = null;
    };
  }, [targetPostId, loading, posts]);

  useEffect(() => {
    const sentinel = sentinelRef.current;
    if (!sentinel || !hasMore || loading || loadingMore || usingPlaceholder || !cursor) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        setLoadingMore(true);
        void axios
          .get<FeedResponse>(
            `${API_BASE_URL}/api/social/feed?limit=8&cursor=${encodeURIComponent(cursor)}`
          )
          .then(({ data }) => {
            setPosts((current) => {
              const seen = new Set(current.map((post) => post.id));
              return [...current, ...data.items.filter((post) => !seen.has(post.id))];
            });
            setCursor(data.nextCursor);
            setHasMore(data.hasMore);
          })
          .catch(() => setError(t("dashboard.loadMoreError")))
          .finally(() => setLoadingMore(false));
      },
      { rootMargin: "320px" }
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [cursor, hasMore, loading, loadingMore, usingPlaceholder]);

  const handleCreatePost = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const title = postTitle.trim();
    const content = postContent.trim();
    if (!title || !content) {
      setPostError(t("dashboard.postRequired"));
      return;
    }
    if (
      imageSource === "url" &&
      postImageUrl.trim() &&
      !isValidHttpImageUrl(postImageUrl.trim())
    ) {
      setPostError(t("dashboard.invalidImageUrl"));
      return;
    }

    setPosting(true);
    setPostError(null);
    try {
      let imageUrl: string | undefined;
      if (imageSource === "upload" && postImage) {
        const formData = new FormData();
        formData.append("file", postImage);
        const uploadResponse = await axios.post<{ url: string }>(
          `${API_BASE_URL}/api/files/post`,
          formData,
          {
            onUploadProgress: (progressEvent) => {
              if (progressEvent.total) {
                setPostImageProgress(Math.round((progressEvent.loaded * 100) / progressEvent.total));
              }
            },
          },
        );
        imageUrl = uploadResponse.data.url;
      } else if (imageSource === "url" && postImageUrl.trim()) {
        imageUrl = postImageUrl.trim();
      }

      const { data } = await axios.post<CreatedPost>(`${API_BASE_URL}/api/social/posts`, {
        title,
        content,
        ...(imageUrl ? { imageUrls: [imageUrl] } : {}),
      });
      const newPost: FeedPost = {
        ...data,
        friendship: { status: "SELF", requestId: null },
      };
      setPosts((current) => [newPost, ...current.filter((post) => !post.id.startsWith("placeholder-"))]);
      setUsingPlaceholder(false);
      setPostTitle("");
      setPostContent("");
      setPostImage(null);
      setPostImageUrl("");
      setImageSource("upload");
      setPostImageProgress(0);
      setPostImageKey((key) => key + 1);
      setShowPostComposer(false);
    } catch (requestError: any) {
      setPostError(requestError.response?.data?.message || t("dashboard.publishError"));
    } finally {
      setPosting(false);
    }
  };

  return (
    <AppLayout sidebarFooter={<SidebarAccount onLogout={() => void handleLogout()} />}>
        <main className="grid flex-1 grid-cols-12 bg-[#0f0e0d]">
          {/* CENTER COLUMN (8 cols): CULINARY FEED */}
          <section className="col-span-12 flex flex-col border-r border-white/5 bg-[#141312] p-6 lg:col-span-8">
            <div className="sticky top-[64px] z-20 -mx-6 mb-6 flex items-end justify-between border-b border-white/5 bg-[#141312]/95 px-6 pb-5 backdrop-blur-md sm:top-[80px]">
              <div>
                <p className="text-[11px] font-bold tracking-[2.75px] text-[#fabc4d] uppercase">
                  {t("dashboard.community")}
                </p>
                <h1 className="mt-1 text-[28px] tracking-[-0.5px] text-[#e6e1df]">
                  {t("dashboard.welcome", { username })}
                </h1>
              </div>
            </div>

          <div className="scrollbar-hidden min-h-0 flex-1 space-y-4 overflow-y-auto pb-8 pr-1">
            <div className="rounded border border-border bg-surface p-4">
              {!showPostComposer ? (
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => {
                    setPostError(null);
                    setShowPostComposer(true);
                  }}
                  className="w-full justify-start border border-border px-4 py-3 text-sm text-muted"
                >
                  {t("dashboard.sharePrompt")}
                </Button>
              ) : (
                <form onSubmit={handleCreatePost} noValidate className="space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-surface-raised text-xs font-bold text-primary-soft">{username.slice(0, 2).toUpperCase()}</div>
                    <Button
                      type="button"
                      variant="ghost"
                      onClick={() => {
                        if (!posting) {
                          setShowPostComposer(false);
                          setPostError(null);
                          setPostTitle("");
                          setPostContent("");
                          setPostImage(null);
                          setPostImageUrl("");
                          setImageSource("upload");
                          setPostImageProgress(0);
                          setPostImageKey((key) => key + 1);
                        }
                      }}
                      disabled={posting}
                      className="px-2 py-1 text-xs text-muted"
                    >
                      {t("common.cancel")}
                    </Button>
                  </div>
                  <input
                    type="text"
                    value={postTitle}
                    onChange={(event) => setPostTitle(event.target.value)}
                    maxLength={200}
                    placeholder={t("dashboard.postTitle")}
                    aria-label={t("dashboard.postTitle")}
                    className="w-full rounded border border-border bg-background px-4 py-2 text-sm text-text-strong placeholder-muted focus:border-primary focus:outline-none"
                  />
                  <textarea
                    value={postContent}
                    onChange={(event) => setPostContent(event.target.value)}
                    maxLength={10000}
                    placeholder={t("dashboard.sharePrompt")}
                    aria-label={t("dashboard.postContent")}
                    rows={3}
                    className="w-full resize-y rounded border border-border bg-background px-4 py-3 text-sm text-text placeholder-muted focus:border-primary focus:outline-none"
                  />
                  <div className="space-y-3 rounded border border-border bg-background p-3">
                    <div className="flex gap-2">
                      <Button
                        type="button"
                        variant={imageSource === "upload" ? "primary" : "ghost"}
                        onClick={() => {
                          setImageSource("upload");
                          setPostImageUrl("");
                        }}
                        className="px-3 py-1.5 text-xs"
                      >
                        {t("dashboard.uploadImage")}
                      </Button>
                      <Button
                        type="button"
                        variant={imageSource === "url" ? "primary" : "ghost"}
                        onClick={() => {
                          setImageSource("url");
                          setPostImage(null);
                          setPostImageKey((key) => key + 1);
                          setPostImageProgress(0);
                        }}
                        className="px-3 py-1.5 text-xs"
                      >
                        {t("dashboard.useImageUrl")}
                      </Button>
                    </div>
                    {imageSource === "upload" ? (
                      <ImageDropzone
                        key={postImageKey}
                        onFileSelect={(file) => {
                          setPostImage(file);
                          setPostImageUrl("");
                        }}
                        isUploading={posting && Boolean(postImage)}
                        uploadProgress={postImageProgress}
                        variant="post"
                      />
                    ) : (
                      <input
                        type="url"
                        value={postImageUrl}
                        onChange={(event) => {
                          setPostImageUrl(event.target.value);
                          setPostImage(null);
                        }}
                        placeholder={t("dashboard.imageUrlPlaceholder")}
                        aria-label={t("dashboard.imageUrl")}
                        className="w-full rounded border border-border bg-surface px-4 py-2 text-sm text-text-strong placeholder-muted focus:border-primary focus:outline-none"
                      />
                    )}
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    {postError ? <p role="alert" className="text-xs text-red-400">{postError}</p> : <span />}
                    <Button type="submit" disabled={posting} className="shrink-0 px-4 py-2 text-xs">
                      {posting ? t("dashboard.publishing") : t("dashboard.publishPost")}
                    </Button>
                  </div>
                </form>
              )}
            </div>

            {/* List of posts */}
            <div className="space-y-5 pb-8">
              {loading ? (
                <Loader label={t("dashboard.loadingPosts")} />
              ) : (
                posts.map((post) => (
                  <SocialPostCard
                    key={post.id}
                    post={post}
                    highlighted={post.id === highlightedPostId}
                    onPostUpdated={(updatedPost) => setPosts((current) => current.map((item) => item.id === updatedPost.id ? updatedPost : item))}
                    onPostDeleted={(postId) => setPosts((current) => current.filter((item) => item.id !== postId))}
                  />
                ))
              )}

              {error && (
                <p className="border border-[#ef6540]/30 bg-[#ef6540]/15 px-4 py-3 text-sm text-[#ffb4a1]">
                  {error}
                </p>
              )}

              {!loading && !usingPlaceholder && (
                <div ref={sentinelRef} className="min-h-20">
                  {loadingMore && <Loader label={t("dashboard.loadingMorePosts")} />}
                </div>
              )}
            </div>
          </div>
          </section>

          {/* RIGHT COLUMN (4 cols): 2FA SECURITY */}
          <aside className="col-span-12 flex flex-col gap-6 bg-[#1d1b1a]/95 p-6 lg:col-span-4">
            <TwoFactorSettings />
          </aside>
        </main>
        <Suspense fallback={null}>
          <AiChatWidget />
        </Suspense>
    </AppLayout>
  );
}

export default function Dashboard() {
  return (
    <ProtectedRoute>
      <DashboardContent />
    </ProtectedRoute>
  );
}