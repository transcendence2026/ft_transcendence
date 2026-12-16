import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import axios from 'axios';
import { Avatar } from '../components/Avatar';
import { Badge } from '../components/Badge';
import { Button } from '../components/Button';
import { Input } from '../components/Input';
import { Tabs } from '../components/Tabs';
import { Loader } from '../components/Loader';
import { SocialPostCard, type SocialPost } from '../components/SocialPostCard';
import { useAuth } from '../../context/AuthContext';
import { useWebSocket } from '../../context/WebSocketContext';
import { ImageDropzone } from '../components/ImageDropzone';
import { RgpdSettings } from '../components/RgpdSettings';
import { RestaurantCard } from '../components/RestaurantCard';
import { TwoFactorSettings } from '../components/TwoFactorSettings';
import AppLayout from '../components/AppLayout';
import { GastronomicPreferences } from '../components/GastronomicPreferences';
import { CUISINE_LABELS } from '../api/explore';
import { useTranslation } from 'react-i18next';

const API_BASE_URL = import.meta.env.VITE_API_URL !== undefined
  ? import.meta.env.VITE_API_URL
  : (import.meta.env.DEV ? 'http://localhost:3000' : '');

interface DishReview {
  id: string;
  name: string;
  restaurantId: string;
  restaurant: string;
  cuisine: string;
  rating: number;
  comment: string | null;
}

interface FavoriteRestaurant {
  id: string;
  name: string;
  cuisine: string;
  priceRange: number;
}

interface ProfileData {
  id: string;
  username: string;
  email: string;
  status: 'ONLINE' | 'OFFLINE' | 'INGAME';
  createdAt: string;
  isPrivate?: boolean;
  isBlocked?: boolean;
  message?: string | null;
  profile: { avatarUrl?: string | null; bio?: string | null } | null;
  dishReviews: DishReview[];
  favoriteRestaurants: FavoriteRestaurant[];
  stats: { recipesRated: number; averageRecipeRating: number; favoriteIngredients: string[] | null; } | null;
  friendship: { status: 'SELF' | 'NONE' | 'OUTGOING_PENDING' | 'INCOMING_PENDING' | 'ACCEPTED' | 'DECLINED'; requestId: string | null };
}

interface BlockedUserItem {
  blockId: string;
  user: {
    id: string;
    username: string;
    email: string;
    avatarUrl: string | null;
  };
}

interface FriendRequest {
  id: string;
  sender: { id: string; username: string; profile?: { avatarUrl: string | null } | null };
}

interface FriendSummary {
  id: string;
  username: string;
  profile?: { avatarUrl: string | null } | null;
}

interface FriendListResponse {
  friends: FriendSummary[];
  incomingRequests: FriendRequest[];
  outgoingRequests: { id: string; receiver: FriendSummary }[];
}

interface SocialPostsResponse {
  items: SocialPost[];
  nextCursor: string | null;
  hasMore: boolean;
}

function profileImage(url?: string | null) {
  if (!url || url === 'default-avatar.png') return null;
  return url.startsWith('http') ? url : `${API_BASE_URL}${url}`;
}

function getPresenceStatus(message: string, userId: string): ProfileData['status'] | null {
  try {
    const event = JSON.parse(message) as { event?: string; data?: { userId?: string } };
    if (event.data?.userId !== userId) return null;
    if (event.event === 'ws:ready' || event.event === 'user:online') return 'ONLINE';
    if (event.event === 'user:offline') return 'OFFLINE';
  } catch {
    return null;
  }
  return null;
}

type FriendshipState = ProfileData['friendship'];

function getFriendshipUpdate(
  message: string,
  profileUserId: string,
): FriendshipState | null {
  try {
    const event = JSON.parse(message) as {
      event?: string;
      data?: { type?: string; senderId?: string; requestId?: string | null };
    };
    if (event.event !== 'notification' || !event.data?.type || event.data.senderId !== profileUserId) {
      return null;
    }

    switch (event.data.type) {
      case 'friend_accepted':
        return { status: 'ACCEPTED', requestId: event.data.requestId ?? null };
      case 'friend_rejected':
        return { status: 'DECLINED', requestId: event.data.requestId ?? null };
      case 'friend_request':
        return { status: 'INCOMING_PENDING', requestId: event.data.requestId ?? null };
      case 'friend_request_cancelled':
      case 'friend_removed':
        return { status: 'NONE', requestId: null };
      default:
        return null;
    }
  } catch {
    return null;
  }
}

function ProfileContent() {
  const { t, i18n } = useTranslation();
  const { id } = useParams<{ id: string }>();
  const { user, loading: authLoading, refreshUser } = useAuth();
  const { messages } = useWebSocket();
  const navigate = useNavigate();
  const isOwnProfile = !id || id === user?.id;
  const profileId = id ?? user?.id;
  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [activeTab, setActiveTab] = useState('overview');
  const [isEditing, setIsEditing] = useState(false);
  const [form, setForm] = useState({ username: '', email: '', bio: '' });
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const [pendingAvatar, setPendingAvatar] = useState<File | null>(null);
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [friendship, setFriendship] = useState<ProfileData['friendship'] | null>(null);
  const [incomingRequests, setIncomingRequests] = useState<FriendRequest[]>([]);
  const [friends, setFriends] = useState<FriendSummary[]>([]);
  const [removingFriendId, setRemovingFriendId] = useState<string | null>(null);
  const [outgoingRequests, setOutgoingRequests] = useState<FriendListResponse['outgoingRequests']>([]);
  const [profilePosts, setProfilePosts] = useState<SocialPost[]>([]);
  const [profilePostsCursor, setProfilePostsCursor] = useState<string | null>(null);
  const [profilePostsHasMore, setProfilePostsHasMore] = useState(true);
  const [profilePostsLoading, setProfilePostsLoading] = useState(false);
  const profilePostsEndRef = useRef<HTMLDivElement>(null);
  const [likedPosts, setLikedPosts] = useState<SocialPost[]>([]);
  const [likedPostsCursor, setLikedPostsCursor] = useState<string | null>(null);
  const [likedPostsHasMore, setLikedPostsHasMore] = useState(true);
  const [likedPostsLoading, setLikedPostsLoading] = useState(false);
  const likedPostsEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isAvatarDropzoneVisible, setIsAvatarDropzoneVisible] = useState(false);
  const [isExportingJournal, setIsExportingJournal] = useState(false);
  const [isPrivate, setIsPrivate] = useState<boolean>(false);
  const [blockedUsers, setBlockedUsers] = useState<BlockedUserItem[]>([]);


  useEffect(() => {
    if (!avatarPreview) return;
    return () => URL.revokeObjectURL(avatarPreview);
  }, [avatarPreview]);

  useEffect(() => {
    if (!profile || !profileId) return;
    const latestStatus = [...messages]
      .reverse()
      .map(({ data }) => getPresenceStatus(data, profileId))
      .find((status) => status !== null);
    if (!latestStatus) return;
    setProfile((current) => current && current.status !== latestStatus
      ? { ...current, status: latestStatus }
      : current);
  }, [messages, profile, profileId]);

  const processedFriendshipMessages = useRef(new WeakSet<object>());

  useEffect(() => {
    if (!profileId || isOwnProfile || messages.length === 0) return;

    for (const frame of messages) {
      if (processedFriendshipMessages.current.has(frame)) continue;
      processedFriendshipMessages.current.add(frame);

      const update = getFriendshipUpdate(frame.data, profileId);
      if (!update) continue;

      setFriendship(update);
      if (update.status === 'ACCEPTED') {
        void axios
          .get<ProfileData>(`${API_BASE_URL}/api/users/${profileId}`)
          .then(({ data }) => {
            setProfile(data);
            setFriendship(data.friendship);
          })
          .catch(() => undefined);
      }
    }
  }, [messages, profileId, isOwnProfile]);

  useEffect(() => {
    if (authLoading || (!id && !user?.id)) return;

    const endpoint = isOwnProfile
      ? `${API_BASE_URL}/api/users/me`
      : `${API_BASE_URL}/api/users/${profileId}`;
    let active = true;

    void axios.get<ProfileData>(endpoint).then(async ({ data }) => {
      if (!active) return;
      setProfile(data);
      setIsPrivate(Boolean(data.isPrivate));
      setFriendship(data.friendship);
      setForm({ username: data.username, email: data.email, bio: data.profile?.bio ?? '' });
      if (isOwnProfile) {
        const friendsResponse = await axios.get<FriendListResponse>(`${API_BASE_URL}/api/friends`);
        if (!active) return;
        setFriends(friendsResponse.data.friends);
        setIncomingRequests(friendsResponse.data.incomingRequests);
        setOutgoingRequests(friendsResponse.data.outgoingRequests);
        try {
          const blockedRes = await axios.get<BlockedUserItem[] | { blockedUsers?: BlockedUserItem[]; data?: BlockedUserItem[] }>(
            `${API_BASE_URL}/api/users/blocked`,
            { withCredentials: true }
          );
          const data = blockedRes.data;
          const list = Array.isArray(data) ? data : (data?.blockedUsers ?? data?.data ?? []);
          if (!active) return;
          setBlockedUsers(list);
        } catch (blockedError) {
          console.error('Could not load blocked users:', blockedError);
          if (active) setBlockedUsers([]);
        }
      }
    }).catch((loadError) => {
      if (active) {
        console.error('Could not load profile:', loadError);
        setError(t('profile.loadError'));
      }
    });

    return () => {
      active = false;
    };
  }, [authLoading, id, user?.id, isOwnProfile, profileId]);

  // If it is a locked private profile, do not attempt to fetch posts.
  const isLockedPrivateProfile = !isOwnProfile && Boolean(profile?.isPrivate) && !profile?.stats;

  useEffect(() => {
    if (activeTab !== 'posts' || !profileId || isLockedPrivateProfile) return;
    setProfilePostsLoading(true);
    void axios.get<SocialPostsResponse>(`${API_BASE_URL}/api/social/feed?authorId=${profileId}&limit=8`)
      .then(({ data }) => { setProfilePosts(data.items); setProfilePostsCursor(data.nextCursor); setProfilePostsHasMore(data.hasMore); })
      .catch(() => setError(t('profile.postsLoadError')))
      .finally(() => setProfilePostsLoading(false));
  }, [activeTab, profileId, isLockedPrivateProfile]);

  useEffect(() => {
    if (activeTab !== 'liked-posts' || !isOwnProfile || !profileId) return;
    setLikedPostsLoading(true);
    void axios.get<SocialPostsResponse>(`${API_BASE_URL}/api/posts/liked?limit=8`)
      .then(({ data }) => {
        setLikedPosts(data.items);
        setLikedPostsCursor(data.nextCursor);
        setLikedPostsHasMore(data.hasMore);
      })
      .catch(() => setError(t('profile.likedPostsLoadError')))
      .finally(() => setLikedPostsLoading(false));
  }, [activeTab, isOwnProfile, profileId]);

  useEffect(() => {
    const sentinel = likedPostsEndRef.current;
    if (activeTab !== 'liked-posts' || !isOwnProfile || !sentinel || !likedPostsHasMore || !likedPostsCursor || likedPostsLoading) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      setLikedPostsLoading(true);
      void axios.get<SocialPostsResponse>(
        `${API_BASE_URL}/api/posts/liked?limit=8&cursor=${encodeURIComponent(likedPostsCursor)}`
      )
        .then(({ data }) => {
          setLikedPosts((current) => [...current, ...data.items]);
          setLikedPostsCursor(data.nextCursor);
          setLikedPostsHasMore(data.hasMore);
        })
        .catch(() => setError(t('profile.moreLikedPostsLoadError')))
        .finally(() => setLikedPostsLoading(false));
    }, { rootMargin: '320px' });
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [activeTab, isOwnProfile, likedPostsCursor, likedPostsHasMore, likedPostsLoading]);

  useEffect(() => {
    const sentinel = profilePostsEndRef.current;
    if (activeTab !== 'posts' || !sentinel || !profilePostsHasMore || !profilePostsCursor || profilePostsLoading || isLockedPrivateProfile) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting || !profileId) return;
      setProfilePostsLoading(true);
      void axios.get<SocialPostsResponse>(`${API_BASE_URL}/api/social/feed?authorId=${profileId}&limit=8&cursor=${encodeURIComponent(profilePostsCursor)}`)
        .then(({ data }) => { setProfilePosts((current) => [...current, ...data.items]); setProfilePostsCursor(data.nextCursor); setProfilePostsHasMore(data.hasMore); })
        .catch(() => setError(t('profile.morePostsLoadError')))
        .finally(() => setProfilePostsLoading(false));
    }, { rootMargin: '320px' });
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [activeTab, profileId, profilePostsCursor, profilePostsHasMore, profilePostsLoading, isLockedPrivateProfile]);

  const saveProfile = async () => {
    setIsSavingProfile(true);
    setError(null);
    try {
      const { data } = await axios.patch<ProfileData>(`${API_BASE_URL}/api/users/me`, form);
      setProfile(data);

      if (pendingAvatar) {
        try {
          const updatedAvatarProfile = await uploadAvatar(pendingAvatar);
          setProfile((current) => current
            ? { ...current, profile: updatedAvatarProfile ?? current.profile }
            : current);
          await refreshUser();
          setPendingAvatar(null);
          setAvatarPreview(null);
          setIsAvatarDropzoneVisible(false);
        } catch {
          setError(t('profile.avatarUploadAfterSaveError'));
          return;
        }
      }

      setIsEditing(false);
      setMessage(t(pendingAvatar ? 'profile.profileAndAvatarUpdated' : 'profile.profileUpdated'));
    } catch (saveError) {
      setError(axios.isAxiosError(saveError)
        ? saveError.response?.data?.message ?? t('profile.profileUpdateError')
        : t('profile.profileUpdateError'));
    } finally {
      setIsSavingProfile(false);
    }
  };

  const uploadAvatar = async (file: File): Promise<ProfileData['profile'] | null> => {
    const data = new FormData();
    data.append('file', file);

    const response = await axios.post<{ user?: { profile?: ProfileData['profile'] }; profile?: ProfileData['profile'] }>(`${API_BASE_URL}/api/users/avatar`, data);
    return response.data.user?.profile ?? response.data.profile ?? null;
  };

  const deleteAvatar = async () => {
    try {
        const response = await axios.delete<{
        user?: { profile?: ProfileData['profile'] };
        profile?: ProfileData['profile'];
        }>(`${API_BASE_URL}/api/users/avatar`);

        const updatedProfile = response.data.user?.profile ?? response.data.profile;
        setProfile((current) =>
        current ? { ...current, profile: updatedProfile ?? current.profile } : current
        );
        await refreshUser();
        setAvatarPreview(null);
        setIsAvatarDropzoneVisible(false);
        setMessage(t('profile.avatarRemoved'));
        setError(null);
        } catch (deleteError) {
            const responseMessage = axios.isAxiosError(deleteError)
              ? deleteError.response?.data?.message
              : undefined;
            setError(typeof responseMessage === 'string'
              ? responseMessage
              : t('profile.avatarRemoveError'));
        }
    };

  const sendFriendRequest = async () => {
    if (!profileId) return;
    await axios.post(`${API_BASE_URL}/api/friends/requests/${profileId}`);
    setFriendship({ status: 'OUTGOING_PENDING', requestId: null });
    setMessage(t('profile.friendRequestSent'));
  };

  const respondToFriendRequest = async (action: 'accept' | 'reject', requestId = friendship?.requestId) => {
    if (!requestId) return;
    await axios.patch(`${API_BASE_URL}/api/friends/requests/${requestId}/${action}`);
    navigate('/dashboard');
  };

  const cancelFriendRequest = async (requestId: string) => {
    await axios.delete(`${API_BASE_URL}/api/friends/requests/${requestId}`);
    setOutgoingRequests((current) => current.filter((request) => request.id !== requestId));
    setMessage(t('profile.friendRequestCancelled'));
  };

  const removeFriend = async (friend: FriendSummary) => {
    if (!window.confirm(t('profile.confirmRemoveFriend', { username: friend.username }))) return;

    setRemovingFriendId(friend.id);
    setError(null);
    setMessage(null);
    try {
      await axios.delete(`${API_BASE_URL}/api/friends/${friend.id}`);
      setFriends((current) => current.filter((item) => item.id !== friend.id));
      setMessage(t('profile.friendRemoved', { username: friend.username }));
    } catch {
      setError(t('profile.removeFriendError'));
    } finally {
      setRemovingFriendId(null);
    }
  };

  const downloadJournal = async () => {
    setIsExportingJournal(true);
    try {
      const response = await axios.get<Blob>(`${API_BASE_URL}/api/users/export/pdf`, { responseType: 'blob' });
      const url = URL.createObjectURL(response.data);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'gastronomic-journal.pdf';
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      setError(null);
      setMessage(t('profile.journalReady'));
    } catch {
      setError(t('profile.journalExportError'));
    } finally {
      setIsExportingJournal(false);
    }
  };

  // Toggle privacy
  const togglePrivacy = async () => {
    try {
      const nextState = !isPrivate;
      await axios.patch(`${API_BASE_URL}/api/auth/privacy`, { isPrivate: nextState });
      setIsPrivate(nextState);
      setMessage(t(nextState ? 'profile.setPrivate' : 'profile.setPublic'));
      setError(null);
    } catch {
      setError(t('profile.privacyUpdateError'));
    }
  };

  // Block other user
  const blockUser = async () => {
    if (!profileId || !profile) return;
    if (!window.confirm(t('profile.confirmBlockUser', { username: profile.username }))) return;
    try {
      await axios.post(
		`${API_BASE_URL}/api/users/block/${profileId}`,
		{},
		{ withCredentials: true }
	  );
      setMessage(t('profile.userBlocked', { username: profile.username }));
      navigate('/dashboard'); // Redirect away from the blocked profile
    } catch (err) {
		console.error('Error blocking user:', err);
      setError(t('profile.blockUserError'));
    }
  };

  // Unblock user from the list or from their profile
  const unblockUser = async (targetId: string) => {
    try {
      await axios.delete(
        `${API_BASE_URL}/api/users/block/${targetId}`,
        { withCredentials: true }
      );
      setBlockedUsers((current) => current.filter((item) => item.user.id !== targetId));
      setProfile((current) => current && current.id === targetId ? { ...current, isBlocked: false } : current); 
	  setMessage(t('profile.userUnblocked'));
    } catch (err) {
      console.error('Error unblocking user:', err);
      setError(t('profile.unblockUserError'));
    }
  };
  if (authLoading) return <main className="flex min-h-screen items-center justify-center bg-background font-sans text-sm text-muted">{t('app.loadingSession')}</main>;
  if (error && !profile) return <main className="min-h-screen bg-background p-8 text-text"><p>{error}</p></main>;
  if (!profile) return <main className="min-h-screen bg-background p-8 text-muted">{t('profile.loading')}</main>;
  const presence = profile?.status === 'ONLINE' ? 'online' : profile?.status === 'INGAME' ? 'ingame' : 'offline';
  const memberSince = profile?.createdAt ? new Date(profile.createdAt).toLocaleDateString(i18n.resolvedLanguage, { month: 'long', year: 'numeric' }) : '';

  return (
    <AppLayout>
      <main className="profile-page min-w-0 flex-1 overflow-x-hidden bg-[#100f0e] font-sans text-[#e6e1df]">
        <div className="profile-shell mx-auto w-full max-w-[1180px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <section className="profile-hero">
            <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div className="flex min-w-0 items-center gap-4 sm:gap-5">
              <Avatar name={profile.username} src={avatarPreview ?? profileImage(profile.profile?.avatarUrl)} presence={presence} size="xl" />
              <div className="min-w-0">
                <div className="mb-2 flex flex-wrap items-center gap-2"><Badge tone={profile.status === 'ONLINE' ? 'success' : 'muted'}>{t(`profile.presence.${profile.status.toLowerCase()}`)}</Badge><span className="profile-eyebrow">{t('profile.personalProfile')}</span></div>
                <h1 className="break-words font-serif text-3xl tracking-[-0.04em] text-[#f2e5d2] sm:text-4xl">{profile.username}</h1>
                <p className="mt-1 text-sm text-[#a88a83]">{t('profile.memberSince', { date: memberSince })}</p>
              </div>
            </div>
            {isOwnProfile && <div className="flex flex-wrap gap-2">
              <Button type="button" variant="secondary" onClick={() => void downloadJournal()} disabled={isExportingJournal}>
                {isExportingJournal ? t('profile.preparingJournal') : t('profile.downloadJournal')}
              </Button>
              <Button type="button" onClick={() => setIsEditing((current) => !current)}>{isEditing ? t('profile.closeEditor') : t('profile.editProfile')}</Button>
            </div>}
            {!isOwnProfile && (friendship?.status === 'NONE' || friendship?.status === 'DECLINED') && <Button type="button" onClick={() => void sendFriendRequest()}>{t('profile.addFriend')}</Button>}
            {!isOwnProfile && friendship?.status === 'OUTGOING_PENDING' && <Badge tone="muted">{t('profile.requestSent')}</Badge>}
            {!isOwnProfile && friendship?.status === 'ACCEPTED' && <Badge tone="success">{t('profile.friends')}</Badge>}
            {!isOwnProfile && friendship?.status === 'INCOMING_PENDING' && <div className="flex gap-2"><Button type="button" onClick={() => void respondToFriendRequest('accept')}>{t('notifications.accept')}</Button><Button type="button" variant="ghost" onClick={() => void respondToFriendRequest('reject')}>{t('notifications.reject')}</Button></div>}
			{!isOwnProfile && (profile.isBlocked ? <Button type="button" variant="ghost" className="text-amber-400 hover:text-amber-300" onClick={() => void unblockUser(profile.id)}>{t('profile.unblockUser')}</Button> : <Button type="button" variant="ghost" className="text-red-400 hover:text-red-300" onClick={() => void blockUser()}>{t('profile.blockUser')}</Button>)}
          </div>
            <p className="mt-6 max-w-2xl text-base leading-relaxed text-[#e0bfb7]">{profile.profile?.bio || (isLockedPrivateProfile ? '' : t('profile.noBioPrompt'))}</p>
          </section>

          <div className="profile-grid">
            <div className="min-w-0">
        {isEditing && <section className="my-8 max-w-2xl border-b border-border pb-8">
          <div className="grid gap-5 sm:grid-cols-2">
            <Input label={t('auth.username')} value={form.username} onChange={(event) => setForm({ ...form, username: event.target.value })} />
            <Input label={t('auth.email')} type="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} />
          </div>
          <label className="mt-5 block text-xs font-medium text-text-soft">{t('profile.bio')}
            <textarea value={form.bio} onChange={(event) => setForm({ ...form, bio: event.target.value })} rows={4} className="mt-1.5 w-full resize-y rounded-control border border-border bg-surface-raised px-4 py-2.5 text-sm text-text focus:border-primary focus:outline-none" />
          </label>
		  {/* PUBLIC/PRIVATE PROFILE BUTTON GOES HERE */}
		  <div className="mt-5 flex items-center justify-between rounded-control border border-border bg-surface-raised p-4">
            <div>
              <p className="text-sm font-medium text-text">{t('profile.privateAccount')}</p>
              <p className="text-xs text-muted">{t('profile.privateAccountDescription')}</p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={isPrivate}
              onClick={() => void togglePrivacy()}
              className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                isPrivate ? 'bg-primary' : 'bg-border'
              }`}
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full bg-background transition-transform ${
                  isPrivate ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>

            <div className={`mt-5 max-w-md ${isAvatarDropzoneVisible ? '' : 'hidden'}`}>
              <ImageDropzone
                currentImageUrl={avatarPreview ?? profileImage(profile.profile?.avatarUrl) ?? undefined}
                onFileSelect={(file) => {
                  setPendingAvatar(file);
                  setAvatarPreview(URL.createObjectURL(file));
                }}
                onFileClear={() => {
                  setPendingAvatar(null);
                  setAvatarPreview(null);
                }}
                variant="avatar"
              />
            </div>
            <div className="mt-5 flex flex-wrap gap-3">
                <Button type="button" onClick={() => void saveProfile()} disabled={isSavingProfile}>
                  {isSavingProfile ? t('profile.saving') : t('profile.saveChanges')}
                </Button>
                <Button
                    type="button"
                    variant="secondary"
                    onClick={() => setIsAvatarDropzoneVisible((current) => !current)}
                >
                    {isAvatarDropzoneVisible ? t('profile.closeAvatarPicker') : t('profile.changeAvatar')}
                </Button>
                {profile?.profile?.avatarUrl?.startsWith('/uploads/') && (
                    <Button
                    type="button"
                    variant="secondary"
                    onClick={() => void deleteAvatar()}
                    >
                    {t('profile.removeAvatar')}
                    </Button>
                )}
            </div>
          </section>}

          {message && <p className="mt-5 text-sm text-emerald-300" role="status">{message}</p>}
          {error && <p className="mt-5 text-sm text-red-300" role="alert">{error}</p>}
          {isOwnProfile && <GastronomicPreferences />}
          {isOwnProfile && <section className="mt-8 max-w-2xl space-y-8 border-y border-border py-6">
            {/* 1. Friends */}
			<div>
              <div className="flex items-center justify-between"><h2 className="font-serif text-2xl">{t('profile.friends')}</h2><Badge tone="success">{friends.length}</Badge></div>
              <div className="mt-4 space-y-3">
                {friends.length ? friends.map((friend) => (
                  <div key={friend.id} className="flex items-center justify-between gap-3 border border-border bg-surface p-3">
                    <button
                      type="button"
                      onClick={() => navigate(`/profile/${friend.id}`)}
                      className="flex min-w-0 items-center gap-3 text-left hover:text-primary"
                    >
                      <Avatar name={friend.username} src={profileImage(friend.profile?.avatarUrl)} size="sm" />
                      <span className="truncate text-sm font-semibold">{friend.username}</span>
                    </button>
                    <Button
                      type="button"
                      variant="ghost"
                      disabled={removingFriendId === friend.id}
                      onClick={() => void removeFriend(friend)}
                      className="shrink-0 px-3 py-1 text-xs text-red-400 hover:bg-red-500/10"
                    >
                      {removingFriendId === friend.id ? t('profile.removing') : t('profile.remove')}
                    </Button>
                  </div>
                )) : <p className="text-sm text-muted">{t('profile.friendsEmpty')}</p>}
              </div>
            </div>
			{/* 2. Requests */}
            <div>
              <div className="flex items-center justify-between"><h2 className="font-serif text-2xl">{t('profile.friendRequests')}</h2><Badge tone="accent">{t('profile.pendingCount', { count: incomingRequests.length + outgoingRequests.length })}</Badge></div>
              <div className="mt-4 space-y-3">{incomingRequests.map((request) => <div key={request.id} className="flex items-center justify-between gap-3 border border-border bg-surface p-3"><div className="flex items-center gap-3"><Avatar name={request.sender.username} src={profileImage(request.sender.profile?.avatarUrl)} size="sm" /><span className="text-sm font-semibold">{request.sender.username}</span></div><div className="flex gap-2"><Button type="button" onClick={() => void respondToFriendRequest('accept', request.id)} className="px-3 py-1 text-xs">{t('notifications.accept')}</Button><Button type="button" variant="ghost" onClick={() => void respondToFriendRequest('reject', request.id)} className="px-3 py-1 text-xs">{t('notifications.reject')}</Button></div></div>)}{outgoingRequests.map((request) => <div key={request.id} className="flex items-center justify-between gap-3 border border-border bg-surface p-3"><div className="flex items-center gap-3"><Avatar name={request.receiver.username} src={profileImage(request.receiver.profile?.avatarUrl)} size="sm" /><span className="text-sm text-muted">{t('profile.waitingFor', { username: request.receiver.username })}</span></div><Button type="button" variant="ghost" onClick={() => void cancelFriendRequest(request.id)} className="px-3 py-1 text-xs text-primary-soft">{t('common.cancel')}</Button></div>)}{!incomingRequests.length && !outgoingRequests.length && <p className="text-sm text-muted">{t('profile.noPendingRequests')}</p>}</div>
            </div>
			<div>
              <div className="flex items-center justify-between">
                <h2 className="font-serif text-2xl">{t('profile.blockedUsers')}</h2>
                <Badge tone="muted">{blockedUsers.length}</Badge>
              </div>
              <div className="mt-4 space-y-3">
                {blockedUsers.length ? (
                  blockedUsers.map((item) => (
                    <div key={item.blockId} className="flex items-center justify-between gap-3 border border-border bg-surface p-3">
                      <div className="flex items-center gap-3">
                        <Avatar name={item.user.username} src={profileImage(item.user.avatarUrl)} size="sm" />
                        <span className="text-sm font-semibold">{item.user.username}</span>
                      </div>
                      <Button
                        type="button"
                        variant="ghost"
                        onClick={() => void unblockUser(item.user.id)}
                        className="px-3 py-1 text-xs text-red-400 hover:text-red-300"
                      >
                        {t('profile.unblockUser')}
                      </Button>
                    </div>
                  ))
                ) : (
                  <p className="text-sm text-muted">{t('profile.noBlockedUsers')}</p>
                )}
              </div>
            </div>
          </section>}

		  {/* PROFILE CONTENT: PRIVACY CARD OR TABS */}
          <section className="profile-content mt-8">
		    {isLockedPrivateProfile ? (
              <div className="flex flex-col items-center justify-center rounded-control border border-border bg-surface p-12 text-center">
                <span className="flex h-14 w-14 items-center justify-center rounded-full bg-surface-raised text-2xl border border-border">
                  🔒
				</span>
                <h2 className="mt-4 font-serif text-2xl tracking-tight">{t('profile.privateTitle')}</h2>
                <p className="mt-2 max-w-md text-sm text-muted">
                  {profile.message || t('profile.privateDescription')}
                </p>
                {friendship?.status === 'NONE' && (
                  <div className="mt-6">
                    <Button type="button" onClick={() => void sendFriendRequest()}>
                      {t('profile.sendFriendRequest')}
                    </Button>
                  </div>
                )}
              </div>
            ) : (
              <>
        	    <Tabs 
					tabs={[
						{ id: 'overview', label: t('profile.tabs.overview') },
						{ id: 'dish-reviews', label: t('profile.tabs.dishReviews') },
            { id: 'favorite-restaurants', label: t('profile.tabs.favoriteRestaurants') },
						{ id: 'posts', label: t('profile.tabs.posts') },
            ...(isOwnProfile ? [{ id: 'liked-posts', label: t('profile.tabs.likedPosts') }] : []),
						...(isOwnProfile ? [{ id: 'privacy', label: t('profile.tabs.securityPrivacy') }] : [])
					]} 
					activeTab={activeTab} 
					onChange={setActiveTab} 
					/>
          	    {activeTab === 'overview' && profile.stats ? (
				  <div className="mt-8 grid gap-6 md:grid-cols-3">
				    <div className="border-l-2 border-primary px-5">
					  <p className="text-sm text-muted">{t('profile.recipesRated')}</p>
					  <p className="mt-2 font-serif text-3xl text-text">{profile.stats.recipesRated}</p>
				    </div>
				    <div className="border-l-2 border-primary px-5">
				      <p className="text-sm text-muted">{t('profile.averageRecipeRating')}</p>
					  <p className="mt-2 font-serif text-3xl text-text">{profile.stats.averageRecipeRating || '--'}<span className="ml-1 text-base text-muted">/ 5</span></p>
				    </div>
				    <div className="border-l-2 border-primary px-5">
					  <p className="text-sm text-muted">{t('profile.favoriteIngredients')}</p>
				      <div className="mt-2 flex flex-wrap gap-2">
						{profile.stats.favoriteIngredients?.length ? (
						  profile.stats.favoriteIngredients.map((ingredient) => <Badge key={ingredient} tone="accent">{ingredient}</Badge>)
						) : (
						  <span className="font-serif text-lg text-text">{t('profile.notRatedYet')}</span>
					    )}
					  </div>
				    </div>
			      </div>
		      ) : activeTab === 'dish-reviews' ? (
			    <div className="mt-8 grid grid-cols-1 items-stretch gap-4 sm:grid-cols-2 xl:grid-cols-3">
				  {profile.dishReviews.length ?  (
				    profile.dishReviews.map((review) => (
					  <article key={review.id} className="group relative flex h-full min-h-[148px] flex-col justify-between border border-white/5 bg-[#1d1b1a] p-5 transition-colors hover:border-[#fabc4d]/40 hover:bg-[#211f1e]">
						<div className="flex items-start justify-between gap-3">
							<div className="min-w-0 flex-1">
								<p className="text-[10px] font-bold tracking-[1.6px] text-[#fabc4d] uppercase">
									{t(`cuisines.${review.cuisine}`, { defaultValue: CUISINE_LABELS[review.cuisine] ?? review.cuisine })}
								</p>
								<h2 className="mt-2 line-clamp-2 text-[18px] leading-snug tracking-[-0.02em] text-[#e6e1df] transition-colors group-hover:text-[#fabc4d]">
									{review.name}
								</h2>
								<p className="mt-1 truncate text-[12px] text-[#a88a83]">
									<Link
										to={`/restaurants/${review.restaurantId}`}
										className="relative z-10 hover:text-[#fabc4d] focus-visible:outline focus-visible:outline-1 focus-visible:outline-[#fabc4d]"
									>
										{review.restaurant}
									</Link>
								</p>
							</div>
							<span className="shrink-0 border border-[#fabc4d]/20 bg-[#141312] px-2 py-1 text-[12px] tracking-[1px] text-[#fabc4d]">
								★ {review.rating}
							</span>
						</div>
						{review.comment && (
							<p className="mt-4 line-clamp-2 text-[13px] leading-5 text-[#a88a83]">{review.comment}</p>
						)}
						<div className="mt-5 flex items-center justify-between gap-3 border-t border-white/5 pt-3">
							<span className="text-[11px] text-[#a88a83]">{t('profile.dishReview')}</span>
							<span className="text-[10px] tracking-[1px] text-[#a88a83] uppercase transition-colors group-hover:text-[#fabc4d]">
								{t('profile.rated')}
							</span>
						</div>
					  </article>
				    ))
				  ) : (
				    <p className="text-[#a88a83]">{t('profile.dishReviewsEmpty')}</p>
				  )}
			    </div>
          ) : activeTab === 'favorite-restaurants' ? (
            <div className="mt-8 grid grid-cols-1 items-stretch gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {profile.favoriteRestaurants.length ? (
                profile.favoriteRestaurants.map((restaurant) => (
                  <RestaurantCard key={restaurant.id} restaurant={restaurant} />
                ))
              ) : (
                <p className="text-[#a88a83]">
                  {t('profile.favoriteRestaurantsEmpty')}
                </p>
              )}
            </div>
			  ) : activeTab === 'posts' ? (
			    <div className="mt-8 space-y-4">
				  {profilePostsLoading && !profilePosts.length ? (
					<Loader label={t('profile.loadingPosts')} />
				  ) : profilePosts.length ? (
					profilePosts.map((post) => (
						<SocialPostCard
							key={post.id}
							post={post}
							onPostUpdated={(updatedPost) => setProfilePosts((current) => current.map((item) =>
								item.id === updatedPost.id
									? { ...item, ...updatedPost, likedByViewer: updatedPost.likedByViewer ?? item.likedByViewer, likeCount: updatedPost.likeCount ?? item.likeCount }
									: item
							))}
							onPostDeleted={(postId) => setProfilePosts((current) => current.filter((item) => item.id !== postId))}
						/>
					))
				  ) : ( 
				    <p className="text-muted">{t('profile.noVisiblePosts')}</p>
				  )}
				  <div ref={profilePostsEndRef} className="min-h-16">
					{profilePostsLoading && <Loader label={t('profile.loadingMorePosts')} />}
				  </div>
			    </div>
		      ) : activeTab === 'liked-posts' && isOwnProfile ? (
			    <div className="mt-8 space-y-4">
				  {likedPostsLoading && !likedPosts.length ? (
					<Loader label={t('profile.loadingLikedPosts')} />
				  ) : likedPosts.length ? (
					likedPosts.map((post) => (
						<SocialPostCard
							key={post.id}
							post={post}
							onPostUpdated={(updatedPost) => setLikedPosts((current) =>
								updatedPost.likedByViewer === false
									? current.filter((item) => item.id !== updatedPost.id)
									: current.map((item) => item.id === updatedPost.id
										? { ...item, ...updatedPost, likedByViewer: updatedPost.likedByViewer ?? item.likedByViewer, likeCount: updatedPost.likeCount ?? item.likeCount }
										: item
									)
							)}
							onPostDeleted={(postId) => setLikedPosts((current) => current.filter((item) => item.id !== postId))}
						/>
					))
				  ) : (
				    <p className="text-muted">{t('profile.likedPostsEmpty')}</p>
				  )}
				  <div ref={likedPostsEndRef} className="min-h-16">
					{likedPostsLoading && <Loader label={t('profile.loadingMoreLikedPosts')} />}
				  </div>
			    </div>
		      ) : activeTab === 'privacy' && isOwnProfile ? (
                <div className="mt-8 space-y-6">
                  <TwoFactorSettings />
                  <RgpdSettings />
                </div>
			  ) : null}
		    </>
	      )}
          </section>
            </div>

            <aside className="profile-aside">
              <section className="profile-panel">
                <div className="profile-panel-heading">
                  <p className="profile-eyebrow">{t('profile.details')}</p>
                  <span className={`profile-status-dot ${presence}`} />
                </div>
                <dl className="profile-details">
                  <div><dt>{t('auth.username').toUpperCase()}</dt><dd>@{profile.username}</dd></div>
                  <div><dt>{t(isPrivate ? 'profile.private' : 'profile.public').toUpperCase()}</dt><dd>{t(isPrivate ? 'profile.private' : 'profile.public')}</dd></div>
                  <div><dt>{t('profile.memberSinceLabel').toUpperCase()}</dt><dd>{memberSince}</dd></div>
                </dl>
              </section>
              <section className="profile-panel">
                <div className="profile-panel-heading">
                  <p className="profile-eyebrow">{t('profile.culinaryStats')}</p>
                  <span className="text-xs text-[#a88a83]">{t('profile.allTime')}</span>
                </div>
                <div className="profile-stat-list">
                  <div><span>{t('profile.recipesRated')}</span><strong>{profile.stats?.recipesRated ?? 0}</strong></div>
                  <div><span>{t('profile.averageRating')}</span><strong>{profile.stats?.averageRecipeRating || '--'}<small>/5</small></strong></div>
                </div>
                <p className="mt-5 text-[10px] font-bold tracking-[1.6px] text-[#a88a83] uppercase">{t('profile.favoriteIngredients')}</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {profile.stats?.favoriteIngredients?.length ? profile.stats.favoriteIngredients.map((ingredient) => <Badge key={ingredient} tone="accent">{ingredient}</Badge>) : <span className="text-sm text-[#a88a83]">{t('profile.notRatedYet')}</span>}
                </div>
              </section>
              <section className="profile-panel profile-panel-accent">
                <p className="profile-eyebrow">{t('profile.yourSpace')}</p>
                <h2 className="mt-2 font-serif text-2xl text-[#f2e5d2]">{t(isOwnProfile ? 'profile.ownSpaceTitle' : 'profile.otherSpaceTitle', { username: profile.username })}</h2>
                <p className="mt-3 text-xs leading-5 text-[#bfa99b]">{t(isOwnProfile ? 'profile.ownSpaceDescription' : 'profile.otherSpaceDescription')}</p>
              </section>
            </aside>
          </div>
        </div>
      </main>
    </AppLayout>
  );
}

export default function Profile() {
  return <ProfileContent />;
}