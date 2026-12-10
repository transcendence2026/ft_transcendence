import { Button } from './Button';
import { Loader } from './Loader';
import { UserCard } from './UserCard';
import { useUserSearch } from '../hooks/useUserSearch';

export function UserSearchPanel({ query }: { query: string }) {
	const { results, loading, loadingMore, error, hasMore, loadMore, retry } =
		useUserSearch(query);

	return (
		<section aria-label="Results" aria-busy={loading}>
			<p aria-live="polite" className="mb-3 text-xs text-[#a88a83]">
				{loading
					? 'Searching...'
					: results.length === 0
						? 'No results'
						: `${results.length} ${results.length === 1 ? 'user' : 'users'}${hasMore ? ' (more available)' : ''}`}
			</p>

			{error && (
				<div className="mb-4 flex items-center gap-3 border border-[#ef6540]/30 bg-[#ef6540]/15 px-4 py-3 text-sm text-[#ffb4a1]">
					<span>{error}</span>
					<Button type="button" variant="secondary" onClick={retry}>
						Retry
					</Button>
				</div>
			)}

			{loading && results.length === 0 ? (
				<Loader label="Searching for users..." />
			) : results.length === 0 && !error ? (
				<p className="border border-white/5 bg-[#1d1b1a] p-6 text-center text-sm text-[#a88a83]">
					No users match your search.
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
						{loadingMore ? 'Loading...' : 'Load more'}
					</Button>
				</div>
			)}
		</section>
	);
}