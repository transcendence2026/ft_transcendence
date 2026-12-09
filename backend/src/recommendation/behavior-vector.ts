const NEUTRAL_RATING = 3;
//Number of reviews at which behavior weighs as much as the declared taste
const PRIOR_REVIEWS = 5;

export interface RatedDishVector {
	rating: number; // 1..5
	vector: number[]; // output of PreferenceVectorizer.toDishVector()
}

function normalize(vector: number[]): number[] {
	const norm = Math.sqrt(vector.reduce((sum, x) => sum + x * x, 0));
	return norm === 0 ? vector : vector.map((x) => x / norm);
}

/**
 * Declared taste nudged towards liked dishes and away from disliked ones.
 * With no reviews the declared vector is returned unchanged.
 */
export function blendWithReviews(
	declared: number[],
	reviews: RatedDishVector[],
): number[] {
	const behavior = new Array<number>(declared.length).fill(0);
	let totalWeight = 0;

	for (const { rating, vector } of reviews) {
		const weight = (rating - NEUTRAL_RATING) / 2; // 1..5 -> -1..1
		if (weight === 0) continue;
		totalWeight += Math.abs(weight);
		for (let i = 0; i < behavior.length; i++) {
			behavior[i] += weight * vector[i];
		}
	}
	if (totalWeight === 0) return declared;

	// Grows from 0 towards 1 as the user reviews more dishes
	const alpha = reviews.length / (reviews.length + PRIOR_REVIEWS);

	// Both parts are unit-scale, so alpha really means "how much behavior counts"
	return normalize(declared).map(
		(x, i) => x + alpha * (behavior[i] / totalWeight),
	);
}