import { useEffect, useState, type FormEvent } from "react";
import { Link, useParams } from 'react-router-dom';
import AppLayout, { SidebarAccount } from "../components/AppLayout";
import { Badge } from "../components/Badge";
import { Loader } from '../components/Loader';
import { useAuth } from "@/context/AuthContext";
import { CUISINE_LABELS } from "../api/explore";
import { useTranslation } from "react-i18next";
import { fetchWithLanguage as fetch } from "../api/fetchWithLanguage";

interface Dish {
	id: string;
	name: string;
	description: string | null;
	price: number;
	tags: { id: string; name: string }[];
	avgRating: number | null;
	reviewCount: number;
}

interface RecentReview {
	id: string;
	rating: number;
	comment: string | null;
	createdAt: string;
	dishName: string;
	author: { id: string; username: string };
}

interface Restaurant {
	id:string;
	name: string;
	cuisine: string;
	priceRange: number;
	avgRating: number | null;
	reviewCount: number;
	dishes: Dish[];
	recentReviews: RecentReview[];
}

type State =
	| { status: 'loading' }
	| { status: 'error'; message: string }
	| { status: 'notFound' }
	| { status: 'ok'; data: Restaurant };

export default function RestaurantDetail() {
	const { t } = useTranslation();
	const { id } = useParams<{ id: string }>();
	const { token, logout } = useAuth();
	const [state, setState] = useState<State>({ status: 'loading' });
	const [isFavorite, setIsFavorite] = useState(false);
	const [favoriteLoading, setFavoriteLoading] = useState(false);
	const [reviewDishId, setReviewDishId] = useState('');
	const [reviewRating, setReviewRating] = useState(5);
	const [reviewComment, setReviewComment] = useState('');
	const [reviewSubmitting, setReviewSubmitting] = useState(false);
	const [reviewError, setReviewError] = useState<string | null>(null);
	const [reviewVersion, setReviewVersion] = useState(0);

	useEffect(() => {
		// Cancel the request if the user navigates away or the id changes
		const controller = new AbortController();
		setState({ status: 'loading' });

		fetch(`/api/restaurants/${id}`, {
			headers: { Authorization: `Bearer ${token}` },
			signal: controller.signal,
		})
			.then(async (res) => {
				if (res.status === 404 || res.status === 400) {
					setState({ status: 'notFound' });
					return;
				}
				if (!res.ok) throw new Error(`HTTP ${res.status}`);
				setState({ status: 'ok', data: await res.json() });
			})
			.catch((err) => {
				if (err.name === 'AbortError') return;
				setState({ status: 'error', message: err.message });
			});
		return () => controller.abort();
	}, [id, token, reviewVersion]);

	useEffect(() => {
		if (state.status !== 'ok' || window.location.hash !== '#reviews-title') return;
		document.getElementById('reviews-title')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
	}, [state.status]);

		useEffect(() => {
		if (!id || !token) return;

		const controller = new AbortController();

		fetch(`/api/restaurants/${id}/favorite`, {
			headers: { Authorization: `Bearer ${token}` },
			signal: controller.signal,
		})
		.then(async (res) => {
			if (!res.ok) throw new Error(`HTTP ${res.status}`);
			const data = await res.json();
			setIsFavorite(data.favorite);
		})
		.catch((err) => {
			if (err.name !== 'AbortError') {
				console.error('Could not load favorite status', err);
			}
		});

		return () => controller.abort();
	}, [id, token]);

	async function toggleFavorite() {
		if (!id || !token || favoriteLoading) return;

		setFavoriteLoading(true);

		try {
			const response = await fetch(`/api/restaurants/${id}/favorite`, {
				method: isFavorite ? 'DELETE' : 'POST',
				headers: {
					Authorization: `Bearer ${token}`,
				},
			});

			if (!response.ok) {
				throw new Error(`HTTP ${response.status}`);
			}

			const data = await response.json();
			setIsFavorite(data.favorite);
		} catch (error) {
			console.error('Could not update favorite status', error);
		} finally {
			setFavoriteLoading(false);
		}
	}

	async function submitReview(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();

		if (!reviewDishId || !token) return;

		setReviewSubmitting(true);
		setReviewError(null);

		try {
			const response = await fetch('/api/reviews', {
				method: 'POST',
				credentials: 'include',
				headers: {
					'Content-Type': 'application/json',
					Authorization: `Bearer ${token}`,
				},
				body: JSON.stringify({
					dishId: reviewDishId,
					rating: reviewRating,
					comment: reviewComment.trim() || undefined,
				})
			});

			if (!response.ok) {
				const data = await response.json().catch(() => null);
				throw new Error(data?.message ?? `HTTP ${response.status}`);
			}

			setReviewDishId('');
			setReviewRating(5);
			setReviewComment('');
			setReviewVersion((current) => current + 1);
		} catch (error) {
			setReviewError(
				error instanceof Error ? error.message : 'Could not submit review',
			);
		} finally {
			setReviewSubmitting(false);
		}
	}

	return (
		<AppLayout sidebarFooter={<SidebarAccount onLogout={() => void logout()} />}>
			<main className="flex-1 bg-[#0f0e0d] p-6">
				<div className="mx-auto flex max-w-4xl flex-col gap-6">
					<Link
						to="/discover"
						className="text-xs text-[#a88a83] hover:text-[#fabc4d] focus-visible:outline focus-visible:outline-1 focus-visible:outline-[#fabc4d]"
					>
						{t('restaurant.backToDiscover')}
					</Link>

					{state.status === 'loading' && <Loader label={t('restaurant.loading')} />}

					{state.status === 'notFound' && (
						<p role="alert" className="border border-white/5 bg-[#1d1b1a] p-6 text-center text-sm text-[#a88a83]">
							{t('restaurant.notFound')}
						</p>
					)}

					{state.status === 'error' && (
						<p role="alert" className="border border-[#ef6540]/30 bg-[#ef6540]/15 px-4 py-3 text-sm text-[#ffb4a1]">
							{t('restaurant.loadError', { message: state.message })}
						</p>
					)}

					{state.status === 'ok' && (
						<Content
							r={state.data}
							isFavorite={isFavorite}
							favoriteLoading={favoriteLoading}
							onToggleFavorite={() => void toggleFavorite()}
							reviewDishId={reviewDishId}
							reviewRating={reviewRating}
							reviewComment={reviewComment}
							reviewSubmitting={reviewSubmitting}
							reviewError={reviewError}
							onReviewDishChange={setReviewDishId}
							onReviewRatingChange={setReviewRating}
							onReviewCommentChange={setReviewComment}
							onSubmitReview={submitReview}
						/>
					)}
				</div>
			</main>
		</AppLayout>
	);
}

function Content({ 
	r,
	isFavorite,
	favoriteLoading,
	onToggleFavorite,
	reviewDishId,
	reviewRating,
	reviewComment,
	reviewSubmitting,
	reviewError,
	onReviewDishChange,
	onReviewRatingChange,
	onReviewCommentChange,
	onSubmitReview,
 }: { 
	r: Restaurant;
	isFavorite: boolean;
	favoriteLoading: boolean;
	onToggleFavorite: () => void;
	reviewDishId: string;
	reviewRating: number;
	reviewComment: string;
	reviewSubmitting: boolean;
	reviewError: string | null;
	onReviewDishChange: (value: string) => void;
	onReviewRatingChange: (value: number) => void;
	onReviewCommentChange: (value: string) => void;
	onSubmitReview: (event: FormEvent<HTMLFormElement>) => void;
}) {
	const { t: translate } = useTranslation();
	const [selectedTag, setSelectedTag] = useState<string | null>(null);

	const visibleDishes = selectedTag
		? r.dishes.filter((dish) =>
				dish.tags.some((tag) => tag.name === selectedTag),
			)
		: r.dishes;

	return (
		<article className="flex flex-col gap-6">
			<header className="border-b border-white/5 pb-5">
				<p className="text-[11px] font-bold tracking-[2.75px] text-[#fabc4d] uppercase">
					{translate(`cuisines.${r.cuisine}`, { defaultValue: CUISINE_LABELS[r.cuisine] ?? r.cuisine })}
				</p>
				<h1 className="mt-1 text-[28px] tracking-[-0.5px] text-[#e6e1df]">{r.name}</h1>
				<button
					type="button"
					onClick={onToggleFavorite}
					disabled={favoriteLoading}
					aria-pressed={isFavorite}
					className="mt-4 inline-flex items-center gap-2 border border-[#fabc4d]/40 px-4 py-2 text-sm text-[#fabc4d] hover:bg-[#fabc4d]/10 disabled:opacity-50"
				>
					{isFavorite ? translate('restaurant.removeFavorite') : translate('restaurant.addFavorite')}
				</button>
				<p className="mt-2 text-sm text-[#a88a83]">
					<span className="text-[#fabc4d]">{'€'.repeat(r.priceRange)}</span> ·{' '}
					{r.avgRating !== null
						? `★ ${r.avgRating.toFixed(1)} (${translate(r.reviewCount === 1 ? 'restaurant.reviewCountOne' : 'restaurant.reviewCountOther', { count: r.reviewCount })})`
						: translate('restaurant.noReviews')}
				</p>
			</header>

			<section aria-labelledby="dishes-title" className="border border-white/5 bg-[#211f1e] p-5">
				<h2 id="dishes-title" className="text-[20px] text-[#e6e1df]">{translate('restaurant.dishes')}</h2>
				{r.dishes.length === 0 ? (
					<p className="mt-3 text-sm text-[#a88a83]">{translate('restaurant.noDishes')}</p>
				) : (
					<>
						{selectedTag && (
							<button
								type="button"
								onClick={() => setSelectedTag(null)}
								className="mt-3 text-xs text-[#fabc4d] hover:underline"
							>
								{translate('restaurant.viewAllDishes')}
							</button>
						)}
						<ul className="mt-4 grid grid-cols-1 items-stretch gap-4 sm:grid-cols-2">
							{visibleDishes.map((d) => (
								<li
									key={d.id}
									className="group flex h-full min-h-[148px] flex-col justify-between border border-white/5 bg-[#1d1b1a] p-5 transition-colors hover:border-[#fabc4d]/40 hover:bg-[#211f1e]"
								>
									<div className="flex items-start justify-between gap-3">
										<div className="min-w-0 flex-1">
											<p className="text-[10px] font-bold tracking-[1.6px] text-[#fabc4d] uppercase">
												{translate('restaurant.dish')}
											</p>
											<h3 className="mt-2 line-clamp-2 text-[18px] leading-snug tracking-[-0.02em] text-[#e6e1df] transition-colors group-hover:text-[#fabc4d]">
												{d.name}
											</h3>
											{d.description && (
												<p className="mt-2 line-clamp-2 text-[13px] leading-5 text-[#a88a83]">
													{d.description}
												</p>
											)}
										</div>
										<span className="shrink-0 border border-[#fabc4d]/20 bg-[#141312] px-2 py-1 text-[12px] tracking-[1px] text-[#fabc4d]">
											{d.price.toFixed(2)} €
										</span>
									</div>
									<div className="mt-5 flex flex-wrap items-center gap-2 border-t border-white/5 pt-3">
										{d.tags.map((t) => (
											<button
												key={t.id}
												type="button"
												onClick={() =>
													setSelectedTag((current) =>
														current === t.name ? null : t.name,
													)
												}
												aria-pressed={selectedTag === t.name}
												className="focus-visible:outline focus-visible:outline-1 focus-visible:outline-[#fabc4d]"
											>
												<Badge tone={selectedTag === t.name ? 'accent' : 'muted'}>
													{t.name}
												</Badge>
											</button>
										))}
										<span className="ml-auto text-[12px] text-[#fabc4d]">
											{d.avgRating !== null ? `★ ${d.avgRating.toFixed(1)} (${d.reviewCount})` : translate('restaurant.noReviews')}
										</span>
									</div>
								</li>
							))}
						</ul>
					</>
				)}
			</section>

			<section className="border border-white/5 bg-[#211f1e] p-5">
				<h2 className="text-[20px] text-[#e6e1df]">{translate('restaurant.writeReview')}</h2>

				<form onSubmit={onSubmitReview} className="mt-4 flex flex-col gap-4">
					<label className="flex flex-col gap-1 text-sm text-[#a88a83]">
						{translate('restaurant.dish')}
						<select
							value={reviewDishId}
							onChange={(event) => onReviewDishChange(event.target.value)}
							required
							className="border border-white/10 bg-[#1d1b1a] px-3 py-2 text-[#e6e1df]"
						>
							<option value="">{translate('restaurant.chooseDish')}</option>
								{r.dishes.map((dish) => (
									<option key={dish.id} value={dish.id}>
										{dish.name}
									</option>
								))}
						</select>
					</label>

					<label className="flex flex-col gap-1 text-sm text-[#a88a83]">
						{translate('restaurant.rating')}
						<select
							value={reviewRating}
							onChange={(event) => onReviewRatingChange(Number(event.target.value))}
							className="border border-white/10 bg-[#1d1b1a] px-3 py-2 text-[#e6e1df]"
						>
							{[5, 4, 3, 2, 1].map((rating) => (
								<option key={rating} value={rating}>
									{'★'.repeat(rating)} ({rating}/5)
								</option>
							))}
						</select>
					</label>

					<label className="flex flex-col gap-1 text-sm text-[#a88a83]">
						{translate('restaurant.comment')}
						<textarea
							value={reviewComment}
							onChange={(event) => onReviewCommentChange(event.target.value)}
							maxLength={2000}
							rows={4}
							placeholder={translate('restaurant.reviewPlaceholder')}
							className="resize-y border border-white/10 bg-[#1d1b1a] px-3 py-2 text-[#e6e1df]"
						></textarea>
					</label>

					{reviewError && (
						<p role="alert" className="text-sm text-[#ffb4a1]">
							{reviewError}
						</p>
					)}

					<button
						type="submit"
						disabled={reviewSubmitting || !r.dishes.length}
						className="inline-flex w-fit border border-[#fabc4d]/40 px-4 py-2 text-sm text-[#fabc4d] hover:bg-[#fabc4d]/10 disabled:opacity-50"
					>
						{reviewSubmitting ? translate('restaurant.submittingReview') : translate('restaurant.submitReview')}
					</button>
				</form>
			</section>

			<section aria-labelledby="reviews-title" className="border border-white/5 bg-[#211f1e] p-5">
				<h2 id="reviews-title" className="text-[20px] text-[#e6e1df]">{translate('restaurant.recentReviews')}</h2>
				{r.recentReviews.length === 0 ? (
					<p className="mt-3 text-sm text-[#a88a83]">{translate('restaurant.noRecentReviews')}</p>
				) : (
					<ul className="mt-4 flex flex-col gap-3">
						{r.recentReviews.map((rev) => (
							<li key={rev.id} className="border border-white/5 bg-[#1d1b1a] p-4">
								<p className="text-sm">
									<Link to={`/profile/${rev.author.id}`} className="text-[#e6e1df] hover:text-[#fabc4d] hover:underline">
										{rev.author.username}
									</Link>{' '}
									<span className="text-[#a88a83]">
										{translate('restaurant.reviewAbout', { dish: rev.dishName })} · <span className="text-[#fabc4d]">★ {rev.rating}</span>
									</span>
								</p>
								{rev.comment && <p className="mt-1 text-sm text-[#e6e1df]">{rev.comment}</p>}
							</li>
						))}
					</ul>
				)}
			</section>
		</article>
	);
}