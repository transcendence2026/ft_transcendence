import { Button } from './Button';
import { Loader } from './Loader';
import { UserCard } from './UserCard';
import { useUserSearch } from '../hooks/useUserSearch';
import { useTranslation } from 'react-i18next';

export function UserSearchPanel({ query }: { query: string }) {
	const { t } = useTranslation();
	const { results, loading, loadingMore, error, hasMore, loadMore, retry } =
		useUserSearch(query);

	return (
		<section aria-label={t('search.results')} aria-busy={loading}>
			<p aria-live="polite" className="mb-3 text-xs text-[#a88a83]">
				{loading
					? t('search.searching')
					: results.length === 0
						? t('search.noResults')
						: `${results.length} ${t(results.length === 1 ? 'search.user' : 'search.users')}${hasMore ? ` (${t('search.moreAvailable')})` : ''}`}
			</p>

			{error && (
				<div className="mb-4 flex items-center gap-3 border border-[#ef6540]/30 bg-[#ef6540]/15 px-4 py-3 text-sm text-[#ffb4a1]">
					<span>{error}</span>
					<Button type="button" variant="secondary" onClick={retry}>
						{t('search.tryAgain')}
					</Button>
				</div>
			)}

			{loading && results.length === 0 ? (
				<Loader label={t('search.searchingUsers')} />
			) : results.length === 0 && !error ? (
				<p className="border border-white/5 bg-[#1d1b1a] p-6 text-center text-sm text-[#a88a83]">
					{t('search.noUsersMatch')}
				</p>
			) : (
				<div
					className={`grid grid-cols-1 items-stretch gap-4 sm:grid-cols-2 xl:grid-cols-3 ${loading ? 'opacity-60' : ''}`}
				>
					{results.map((user) => (
						<UserCard key={user.id} user={user} />
					))}
				</div>
			)}

			{hasMore && !loading && (
				<div className="mt-6 flex justify-center">
					<Button
						type="button"
						variant="secondary"
						disabled={loadingMore}
						onClick={() => void loadMore()}
					>
						{loadingMore ? t('search.loading') : t('search.loadMore')}
					</Button>
				</div>
			)}
		</section>
	);
}