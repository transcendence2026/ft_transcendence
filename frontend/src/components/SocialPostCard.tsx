import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Avatar } from './Avatar';
//import { Badge } from './Badge';
import { Button } from './Button';
import { useAuth } from '../../context/AuthContext';
import { useTranslation } from 'react-i18next';
import { fetchWithLanguage as fetch } from '../api/fetchWithLanguage';
import type { TFunction } from 'i18next';
import { Heart, MessageCircle, Share2 } from 'lucide-react';

const API_BASE_URL = import.meta.env.VITE_API_URL ?? '';

export interface SocialPost {
  id: string;
  title: string;
  content: string;
  createdAt: string;
  author: { id: string; username: string; profile?: { avatarUrl: string | null } | null };
  images: { id: string; url: string }[];
  friendship: { status: string; requestId: string | null };
  commentCount?: number;
  likeCount?: number;
  likedByViewer?: boolean;
}

interface PostComment {
  id: string;
  content: string;
  createdAt: string;
  author: { id: string; username: string };
}

function imageUrl(url: string) {
  return url.startsWith('http') ? url : `${API_BASE_URL}${url.startsWith('/') ? '' : '/'}${url}`;
}

function formatDate(value: string, locale: string, t: TFunction) {
  const minutes = Math.floor((Date.now() - new Date(value).getTime()) / 60000);
  if (minutes < 1) return t('dashboard.justNow');
  if (minutes < 60) return t('dashboard.minutesAgo', { count: minutes });
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return t('dashboard.hoursAgo', { count: hours });
  return new Date(value).toLocaleDateString(locale, { month: 'short', day: 'numeric' });
}

interface SocialPostCardProps {
  post: SocialPost;
  highlighted?: boolean;
  onPostUpdated?: (post: SocialPost) => void;
  onPostDeleted?: (postId: string) => void;
}

export function SocialPostCard({ post, highlighted = false, onPostUpdated, onPostDeleted }: SocialPostCardProps) {
  const [liked, setLiked] = useState(post.likedByViewer ?? false);
  const [likeCount, setLikeCount] = useState(post.likeCount ?? 0);
  const [isEditing, setIsEditing] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [editTitle, setEditTitle] = useState(post.title);
  const [editContent, setEditContent] = useState(post.content);
  const [actionError, setActionError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [comments, setComments] = useState<PostComment[]>([]);
  const [commentCount, setCommentCount] = useState(post.commentCount ?? 0);
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [commentsLoaded, setCommentsLoaded] = useState(false);
  const [commentsLoading, setCommentsLoading] = useState(false);
  const [commentDraft, setCommentDraft] = useState('');
  const [commentError, setCommentError] = useState<string | null>(null);
  const [commentSubmitting, setCommentSubmitting] = useState(false);
  const [shareStatus, setShareStatus] = useState<string | null>(null);
  const { user } = useAuth();
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const isPlaceholder = post.id.startsWith('placeholder-');
  const isAuthor = Boolean(user?.id && user.id === post.author.id);

  useEffect(() => {
    setCommentCount(post.commentCount ?? 0);
  }, [post.commentCount]);

  useEffect(() => {
    if (post.likedByViewer !== undefined) setLiked(post.likedByViewer);
    if (post.likeCount !== undefined) setLikeCount(post.likeCount);
  }, [post.likedByViewer, post.likeCount]);

  useEffect(() => {
    if (window.location.hash === `#post-${post.id}`) {
      document.getElementById(`post-${post.id}`)?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [post.id]);

  const handleLike = async () => {
    try {
      const response = await fetch(`/api/posts/${post.id}/like`, { method: liked ? 'DELETE' : 'POST', credentials: 'include' });
      if (!response.ok) throw new Error('Failed to update like status');
      const nextLiked = !liked;
      const nextLikeCount = Math.max(0, likeCount + (nextLiked ? 1 : -1));
      setLiked(nextLiked);
      setLikeCount(nextLikeCount);
      onPostUpdated?.({ ...post, likedByViewer: nextLiked, likeCount: nextLikeCount });
    } catch (error) {
      console.error(error);
    }
  };

  const startEditing = () => {
    setEditTitle(post.title);
    setEditContent(post.content);
    setActionError(null);
    setIsEditing(true);
  };

  const cancelEditing = () => {
    setEditTitle(post.title);
    setEditContent(post.content);
    setActionError(null);
    setIsEditing(false);
  };

  const savePost = async () => {
    const title = editTitle.trim();
    const content = editContent.trim();
    if (!title || !content) {
      setActionError(t('social.emptyPost'));
      return;
    }

    setIsSaving(true);
    setActionError(null);
    try {
      const response = await fetch(`${API_BASE_URL}/api/posts/${post.id}`, {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title, content }),
      });
      if (!response.ok) {
        const data = await response.json().catch(() => null);
        throw new Error(data?.message || t('social.updateFailed'));
      }
      const updated = await response.json();
      onPostUpdated?.({
        ...post,
        ...updated,
        likedByViewer: updated.likedByViewer ?? post.likedByViewer,
        likeCount: updated.likeCount ?? post.likeCount,
        title,
        content,
      });
      setIsEditing(false);
    } catch (error) {
      setActionError(error instanceof Error ? error.message : t('social.updateFailed'));
    } finally {
      setIsSaving(false);
    }
  };

  const deletePost = async () => {
    setIsDeleting(true);
    setActionError(null);
    try {
      const response = await fetch(`${API_BASE_URL}/api/posts/${post.id}`, {
        method: 'DELETE',
        credentials: 'include',
      });
      if (!response.ok) {
        const data = await response.json().catch(() => null);
        throw new Error(data?.message || t('social.deleteFailed'));
      }
      onPostDeleted?.(post.id);
    } catch (error) {
      setActionError(error instanceof Error ? error.message : t('social.deleteFailed'));
      setShowDeleteConfirm(false);
    } finally {
      setIsDeleting(false);
    }
  };

  const toggleComments = async () => {
    if (commentsOpen) {
      setCommentsOpen(false);
      return;
    }

    setCommentsOpen(true);
    if (commentsLoaded || isPlaceholder) return;

    setCommentsLoading(true);
    setCommentError(null);
    try {
      const response = await fetch(`${API_BASE_URL}/api/posts/${post.id}/comments`, {
        credentials: 'include',
      });
      if (!response.ok) {
        const data = await response.json().catch(() => null);
        throw new Error(data?.message || t('social.loadCommentsFailed'));
      }
      const loadedComments: PostComment[] = await response.json();
      setComments(loadedComments);
      setCommentsLoaded(true);
    } catch (error) {
      setCommentError(error instanceof Error ? error.message : t('social.loadCommentsFailed'));
    } finally {
      setCommentsLoading(false);
    }
  };

  const submitComment = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const content = commentDraft.trim();
    if (!content) {
      setCommentError(t('social.commentRequired'));
      return;
    }

    setCommentSubmitting(true);
    setCommentError(null);
    try {
      const response = await fetch(`${API_BASE_URL}/api/posts/${post.id}/comments`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content }),
      });
      if (!response.ok) {
        const data = await response.json().catch(() => null);
        throw new Error(data?.message || t('social.postCommentFailed'));
      }
      const createdComment: PostComment = await response.json();
      setComments((current) => [...current, createdComment]);
      setCommentCount((count) => count + 1);
      setCommentDraft('');
    } catch (error) {
      setCommentError(error instanceof Error ? error.message : t('social.postCommentFailed'));
    } finally {
      setCommentSubmitting(false);
    }
  };

  const sharePost = async () => {
    const url = new URL('/dashboard', window.location.origin);
    url.hash = `post-${post.id}`;
    setShareStatus(null);
    setActionError(null);
    try {
      if (navigator.share) {
        try {
          await navigator.share({ title: post.title, text: post.content, url: url.toString() });
          setShareStatus(t('social.postShared'));
          return;
        } catch (error) {
          if (error instanceof DOMException && error.name === 'AbortError') return;
        }
      }
      await navigator.clipboard.writeText(url.toString());
      setShareStatus(t('social.postLinkCopied'));
    } catch {
      setActionError(t('social.shareFailed'));
    }
  };

  return (
    <article id={`post-${post.id}`} className={`feed-post rounded border bg-surface p-5 ${highlighted ? 'border-[#fabc4d]' : 'border-border'}`}>
      <div className="flex items-start justify-between gap-4">
        <div className="flex min-w-0 gap-3">
          <Avatar name={post.author.username} src={post.author.profile?.avatarUrl ? imageUrl(post.author.profile.avatarUrl) : null} size="sm" />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" className="truncate text-left text-sm font-semibold text-text-strong hover:text-primary-soft" onClick={() => navigate(`/profile/${post.author.id}`)}>{post.author.username}</button>
              {/* <Badge tone="muted">{isPlaceholder ? 'welcome' : post.title.split(' ')[0]}</Badge> */}
            </div>
            <p className="mt-1 text-xs text-muted">@{post.author.username} <span className="px-1">·</span> {formatDate(post.createdAt, i18n.resolvedLanguage ?? 'en', t)}</p>
          </div>
        </div>
        {isAuthor && !isPlaceholder && (
          <div className="flex shrink-0 gap-2">
            <Button type="button" variant="ghost" onClick={startEditing} className="px-2 py-1 text-xs text-muted hover:text-primary-soft">{t('social.edit')}</Button>
            <Button type="button" variant="ghost" onClick={() => setShowDeleteConfirm(true)} className="px-2 py-1 text-xs text-muted hover:text-red-400">{t('social.delete')}</Button>
          </div>
        )}
      </div>
      {isEditing ? (
        <div className="post-copy mt-5 space-y-3">
          <input
            value={editTitle}
            onChange={(event) => setEditTitle(event.target.value)}
            maxLength={200}
            aria-label={t('dashboard.postTitle')}
            className="w-full rounded border border-border bg-surface-raised px-3 py-2 text-sm font-semibold text-text-strong focus:border-primary focus:outline-none"
          />
          <textarea
            value={editContent}
            onChange={(event) => setEditContent(event.target.value)}
            maxLength={10000}
            rows={4}
            aria-label={t('dashboard.postContent')}
            className="w-full resize-y rounded border border-border bg-surface-raised px-3 py-2 text-sm text-text focus:border-primary focus:outline-none"
          />
          {actionError && <p role="alert" className="text-xs text-red-400">{actionError}</p>}
          <div className="flex gap-2">
            <Button type="button" onClick={() => void savePost()} disabled={isSaving} className="px-3 py-1.5 text-xs">{isSaving ? t('social.saving') : t('social.save')}</Button>
            <Button type="button" variant="ghost" onClick={cancelEditing} disabled={isSaving} className="border border-border px-3 py-1.5 text-xs text-muted">{t('common.cancel')}</Button>
          </div>
        </div>
      ) : (
        <div className="post-copy mt-5"><h2 className="font-serif text-xl text-text-strong">{post.title}</h2><p className="mt-2 whitespace-pre-line text-sm leading-7 text-text">{post.content}</p></div>
      )}
      {showDeleteConfirm && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded border border-red-500/30 bg-red-500/5 px-3 py-2">
          <p className="text-xs text-text">{t('social.deleteConfirm')}</p>
          <div className="flex gap-2">
            <Button type="button" variant="danger" onClick={() => void deletePost()} disabled={isDeleting} className="px-3 py-1.5 text-xs">{isDeleting ? t('social.deleting') : t('social.delete')}</Button>
            <Button type="button" variant="ghost" onClick={() => { setShowDeleteConfirm(false); setActionError(null); }} disabled={isDeleting} className="border border-border px-3 py-1.5 text-xs text-muted">{t('common.cancel')}</Button>
          </div>
        </div>
      )}
      {!isEditing && actionError && <p role="alert" className="mt-3 text-xs text-red-400">{actionError}</p>}
      {post.images.length > 0 && <div className={`post-gallery mt-5 grid gap-2 ${post.images.length > 1 ? 'grid-cols-2' : 'grid-cols-1'}`}>{post.images.slice(0, 4).map((image) => <img key={image.id} src={imageUrl(image.url)} alt={t('dashboard.dishSharedBy', { name: post.author.username })} className="aspect-[4/3] w-1/2 rounded object-cover" />)}</div>}
      <div className="post-actions mt-5 flex items-center gap-5 border-t border-border pt-4 text-xs text-muted">
        <Button type="button" variant="ghost" aria-pressed={liked} onClick={handleLike} className={`px-0 py-0 text-xs ${liked ? 'text-primary-soft' : 'text-muted'}`}>
          <Heart size={14} aria-hidden="true" className={liked ? "fill-current" : ""} /> {likeCount}
        </Button>
        <Button
          type="button"
          variant="ghost"
          aria-expanded={commentsOpen}
          onClick={() => void toggleComments()}
          disabled={isPlaceholder}
          className="px-0 py-0 text-xs text-muted"
        >
          <MessageCircle size={14} aria-hidden="true" /> {commentCount}
        </Button>
        <Button type="button" variant="ghost" onClick={() => void sharePost()} disabled={isPlaceholder} className="px-0 py-0 text-xs text-muted"><Share2 size={14} aria-hidden="true" /> {t('dashboard.share')}</Button>
      </div>
      {shareStatus && <p role="status" className="mt-2 text-xs text-muted">{shareStatus}</p>}
      {commentsOpen && (
        <section aria-label={t('social.commentsOn', { title: post.title })} className="mt-4 border-t border-border pt-4">
          {commentsLoading ? (
            <p className="text-sm text-muted">{t('social.loadingComments')}</p>
          ) : comments.length ? (
            <ul className="space-y-3">
              {comments.map((comment) => (
                <li key={comment.id} className="rounded bg-surface-raised px-3 py-2">
                  <button
                    type="button"
                    onClick={() => navigate(`/profile/${comment.author.id}`)}
                    className="text-xs font-semibold text-text-strong hover:text-primary-soft"
                  >
                    {comment.author.username}
                  </button>
                  <p className="mt-1 whitespace-pre-line text-sm text-text">{comment.content}</p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted">{t('social.noComments')}</p>
          )}
          {commentError && <p role="alert" className="mt-3 text-xs text-red-400">{commentError}</p>}
          <form onSubmit={(event) => void submitComment(event)} className="mt-3 flex flex-col gap-2 sm:flex-row">
            <textarea
              value={commentDraft}
              onChange={(event) => setCommentDraft(event.target.value)}
              maxLength={2000}
              rows={2}
              aria-label={t('social.writeComment')}
              placeholder={t('social.writeComment')}
              className="min-w-0 flex-1 resize-y rounded border border-border bg-surface-raised px-3 py-2 text-sm text-text focus:border-primary focus:outline-none"
            />
            <Button type="submit" disabled={commentSubmitting || !commentDraft.trim()} className="self-end px-3 py-2 text-xs">
              {commentSubmitting ? t('social.posting') : t('social.comment')}
            </Button>
          </form>
        </section>
      )}
    </article>
  );
}
