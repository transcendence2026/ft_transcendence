import { Link } from "react-router-dom";
import { Badge } from "./Badge";
import { CUISINE_LABELS } from "../api/explore";
import { useTranslation } from "react-i18next";

export type RestaurantCardData = {
	id: string;
	name: string;
	cuisine: string;
	priceRange: number;
	avgRating?: number | null;
	reviewCount?: number;
};

export function RestaurantCard({ restaurant }: { restaurant: RestaurantCardData }) {
	const { t } = useTranslation();
	const { id, name, cuisine, priceRange, avgRating, reviewCount } = restaurant;
	const cuisineLabel = t(`cuisines.${cuisine}`, { defaultValue: CUISINE_LABELS[cuisine] ?? cuisine });
	const priceLabel = "€".repeat(Math.max(1, Math.min(priceRange, 4)));
	const hasRating = avgRating !== undefined;

	return (
		<article className="group relative flex h-full min-h-[148px] flex-col justify-between border border-white/5 bg-[#1d1b1a] p-5 transition-colors hover:border-[#fabc4d]/40 hover:bg-[#211f1e]">
			<div className="flex items-start justify-between gap-3">
				<div className="min-w-0 flex-1">
					<p className="text-[10px] font-bold tracking-[1.6px] text-[#fabc4d] uppercase">
						{cuisineLabel}
					</p>
					<h3 className="mt-2 line-clamp-2 text-[18px] leading-snug tracking-[-0.02em] text-[#e6e1df] transition-colors group-hover:text-[#fabc4d]">
						<Link
							to={`/restaurants/${id}`}
							className="after:absolute after:inset-0 focus-visible:outline focus-visible:outline-1 focus-visible:outline-[#fabc4d]"
						>
							{name}
						</Link>
					</h3>
				</div>
				<span
					aria-label={t("restaurant.priceRange", { count: priceRange })}
					className="shrink-0 border border-[#fabc4d]/20 bg-[#141312] px-2 py-1 text-[12px] tracking-[1px] text-[#fabc4d]"
				>
					{priceLabel}
				</span>
			</div>

			<div className="mt-5 flex items-center justify-between gap-3 border-t border-white/5 pt-3">
				{hasRating ? (
					avgRating === null ? (
						<Badge tone="muted">{t("restaurant.noReviews")}</Badge>
					) : (
						<div className="flex min-w-0 items-baseline gap-2">
							<span className="text-[14px] text-[#fabc4d]">★ {avgRating.toFixed(1)}</span>
							<span className="truncate text-[11px] text-[#a88a83]">
								{reviewCount ?? 0} {t((reviewCount ?? 0) === 1 ? "restaurant.reviewCountOne" : "restaurant.reviewCountOther", { count: reviewCount ?? 0 })}
							</span>
						</div>
					)
				) : (
					<span className="text-[11px] text-[#a88a83]">{t("restaurant.savedPlace")}</span>
				)}
				<span className="shrink-0 text-[10px] tracking-[1px] text-[#a88a83] uppercase transition-colors group-hover:text-[#fabc4d]">
					{t("restaurant.view")} →
				</span>
			</div>
		</article>
	);
}
