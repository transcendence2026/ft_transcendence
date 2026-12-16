import { Link } from "react-router-dom";
import { Avatar } from "./Avatar";
import { Badge } from "./Badge";
import type { UserResult } from "../api/explore";
import { useTranslation } from "react-i18next";

const API_BASE_URL =
	import.meta.env.VITE_API_URL !== undefined
		? import.meta.env.VITE_API_URL
		: import.meta.env.DEV
			? "http://localhost:3000"
			: "";

const FRIEND_LABELS: Record<UserResult["friendshipStatus"], string | null> = {
	NONE: null,
	PENDING_SENT: "users.requestSent",
	PENDING_RECEIVED: "users.sentRequest",
	ACCEPTED: "users.friends",
};

function profileImage(url?: string | null) {
	if (!url || url === "default-avatar.png") return null;
	return url.startsWith("http") ? url : `${API_BASE_URL}${url}`;
}

export function UserCard({ user }: { user: UserResult }) {
	const { t } = useTranslation();
	const { id, username, firstName, lastName, bio, isPrivate, friendshipStatus, avatarUrl } = user;
	const fullName = [firstName, lastName].filter(Boolean).join(" ");
	const friendLabel = FRIEND_LABELS[friendshipStatus];

	const trimmedBio = bio?.trim();

	return (
		<article className="group relative flex h-full flex-col border border-white/5 bg-[#1d1b1a] p-5 transition-colors hover:border-[#fabc4d]/40 hover:bg-[#211f1e]">
			<div className="flex items-start gap-3">
				<Avatar name={username} src={profileImage(avatarUrl)} size="sm" />
				<div className="min-w-0 flex-1">
					<p className="text-[10px] font-bold tracking-[1.6px] text-[#fabc4d] uppercase">
						{t(isPrivate ? "users.privateProfile" : "users.foodie")}
					</p>
					<h3 className="mt-2 truncate text-[18px] leading-snug tracking-[-0.02em] text-[#e6e1df] transition-colors group-hover:text-[#fabc4d]">
						<Link
							to={`/profile/${id}`}
							className="after:absolute after:inset-0 focus-visible:outline focus-visible:outline-1 focus-visible:outline-[#fabc4d]"
						>
							@{username}
						</Link>
					</h3>
					{fullName && <p className="mt-1 truncate text-[12px] text-[#a88a83]">{fullName}</p>}
				</div>
			</div>

			<p className={`mt-4 line-clamp-2 text-[13px] leading-5 ${trimmedBio ? 'text-[#a88a83]' : 'text-[#a88a83]/50 italic'}`}>
				{trimmedBio || t('users.noBio')}
			</p>

			<div className="mt-auto flex items-center justify-between gap-3 border-t border-white/5 pt-3 mt-5">
				<div className="flex min-w-0 flex-wrap gap-2">
					{friendLabel ? <Badge tone="muted">{t(friendLabel)}</Badge> : <span className="text-[11px] text-[#a88a83]">{t('users.discoverProfile')}</span>}
				</div>
				<span className="shrink-0 text-[10px] tracking-[1px] text-[#a88a83] uppercase transition-colors group-hover:text-[#fabc4d]">
					{t('restaurant.view')} →
				</span>
			</div>
		</article>
	);
}
