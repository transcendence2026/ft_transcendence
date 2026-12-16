import { useEffect, useRef, useState } from "react";
import axios from 'axios';
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Badge } from "./Badge";
import { Button } from "./Button";
import { Loader } from "./Loader";
import {
	CUISINE_LABELS,
	getDishRecommendations,
	type DishRecommendation,
} from "../api/explore";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";

export function DishCarousel({ onTagClick }: { onTagClick?: (tag: string) => void }) {
	const { t } = useTranslation();
	const [dishes, setDishes] = useState<DishRecommendation[]>([]);
	const [selectedTag, setSelectedTag] = useState<string | null>(null);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState(false);
	const [attempt, setAttempt] = useState(0);
	const trackRef = useRef<HTMLUListElement>(null);

	const visibleDishes = selectedTag
		? dishes.filter((dish) => dish.tags.includes(selectedTag))
		: dishes;

	useEffect(() => {
		const controller = new AbortController();
		setLoading(true);
		setError(false);

		getDishRecommendations(10, controller.signal)
			.then(setDishes)
			.catch((err) => {
				if (!axios.isCancel(err)) setError(true);
			})
			.finally(() => {
				if (!controller.signal.aborted) setLoading(false);
			});

		return () => controller.abort();
	}, [attempt]);

	const scroll = (direction: 1 | -1) => {
		const track = trackRef.current;
		if (track) track.scrollBy({ left: direction * track.clientWidth * 0.8, behavior: 'smooth' });
	};

	const topRated = dishes[0]?.source === 'top-rated';

	return (
		<section aria-labelledby="recommendations-title" className="border border-white/5 bg-[#211f1e] p-5">
			<div className="flex items-end justify-between gap-4">
				<div>
					<p className="text-[10px] font-bold tracking-[2px] text-[#fabc4d] uppercase">
						{topRated ? t('recommendations.topRated') : t('recommendations.eyebrow')}
					</p>
					<h2 id="recommendations-title" className="mt-1 text-[20px] text-[#e6e1df]">
						{topRated ? t('recommendations.popularDishes') : t('recommendations.topPicks')}
					</h2>
				</div>
				{dishes.length > 1 && (
					<div className="flex gap-2">
						<Button type="button" variant="ghost" aria-label={t('common.previous')} onClick={() => scroll(-1)}>
							<ChevronLeft aria-hidden="true" className="size-4" />
						</Button>
						<Button type="button" variant="ghost" aria-label={t('common.next')} onClick={() => scroll(1)}>
							<ChevronRight aria-hidden="true" className="size-4" />
						</Button>
					</div>
				)}
			</div>

			<div className="mt-4">
				{loading ? (
					<Loader label={t('recommendations.loading')} />
				) : error ? (
					<div className="flex items-center gap-3 text-sm text-[#ffb4a1]">
						<span>{t('recommendations.loadError')}</span>
						<Button type="button" variant="secondary" onClick={() => setAttempt((n) => n + 1)}>
							{t('search.tryAgain')}
						</Button>
					</div>
				) : dishes.length === 0 ? (
					<p className="text-sm text-[#a88a83]">
						{t('recommendations.empty')}
					</p>
				) : (
					// tabIndex makes the track focusable so arrow keys scroll it
					<ul
						ref={trackRef}
						tabIndex={0}
						aria-label={t('recommendations.list')}
						className="flex snap-x snap-mandatory gap-4 overflow-x-auto pb-2 focus-visible:outline focus-visible:outline-1 focus-visible:outline-[#fabc4d]"
					>
						{visibleDishes.map((dish) => (
							<li
								key={dish.id}
								className="group flex w-72 shrink-0 snap-start flex-col justify-between border border-white/5 bg-[#1d1b1a] p-5 transition-colors hover:border-[#fabc4d]/40 hover:bg-[#211f1e]"
							>
								<div className="flex items-start justify-between gap-3">
									<div className="min-w-0 flex-1">
										<p className="text-[10px] font-bold tracking-[1.6px] text-[#fabc4d] uppercase">
											{t(`cuisines.${dish.restaurant.cuisine}`, { defaultValue: CUISINE_LABELS[dish.restaurant.cuisine] ?? dish.restaurant.cuisine })}
										</p>
										<h3 className="mt-2 line-clamp-2 text-[18px] leading-snug tracking-[-0.02em] text-[#e6e1df] transition-colors group-hover:text-[#fabc4d]">
											{dish.name}
										</h3>
										<p className="mt-1 truncate text-[12px] text-[#a88a83]">
											<Link
												to={`/restaurants/${dish.restaurant.id}`}
												className="hover:text-[#fabc4d] focus-visible:outline focus-visible:outline-1 focus-visible:outline-[#fabc4d]"
											>
												{dish.restaurant.name}
											</Link>
										</p>
									</div>
									<span className="shrink-0 border border-[#fabc4d]/20 bg-[#141312] px-2 py-1 text-[12px] tracking-[1px] text-[#fabc4d]">
										{dish.price.toFixed(2)} €
									</span>
								</div>
								<div className="mt-5 flex flex-wrap items-center gap-2 border-t border-white/5 pt-3">
									{dish.tags.slice(0, 3).map((tag) => (
										<button
											key={tag}
											type="button"
											aria-label={t('recommendations.filterBy', { tag })}
											aria-pressed={selectedTag === tag}
											onClick={() => {
												setSelectedTag((currentTag) => (currentTag === tag ? null : tag));
												onTagClick?.(tag);
											}}
											className="focus-visible:outline focus-visible:outline-1 focus-visible:outline-[#fabc4d]"
										>
											<Badge tone={selectedTag === tag ? "accent" : "muted"}>{tag}</Badge>
										</button>
									))}
									<span className="ml-auto text-[11px] text-[#fabc4d]">
										{dish.source === 'top-rated'
											? `★ ${(dish.score * 5).toFixed(1)}`
											: t('recommendations.match', { percent: Math.round(dish.score * 100) })}
									</span>
								</div>
							</li>
						))}
					</ul>
				)}
			</div>
		</section>
	);
}