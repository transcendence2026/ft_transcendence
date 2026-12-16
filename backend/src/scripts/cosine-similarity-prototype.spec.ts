import { cosineSimilarity } from '../recommendation/cosine-similarity.js';

describe('cosineSimilarity', () => {
  test('identical vectors → similarity 1', () => {
    expect(cosineSimilarity([1, 1], [1, 1])).toBeCloseTo(1);
  });

  test('orthogonal vectors → similarity 0', () => {
    expect(cosineSimilarity([1, 0], [0, 1])).toBeCloseTo(0);
  });

  test('opposite vectors → similarity -1', () => {
    expect(cosineSimilarity([1, 1], [-1, -1])).toBeCloseTo(-1);
  });

  test('zero vector returns 0 (does not throw)', () => {
    expect(cosineSimilarity([0, 0, 0], [1, 2, 3])).toBe(0);
  });

  test('vectors of different lengths throw an error', () => {
    expect(() => cosineSimilarity([1, 2], [1, 2, 3])).toThrow(
      'Vectors must have the same dimension',
    );
  });

  test('similar profiles have high but not perfect similarity', () => {
    const userA = [5, 4, 1, 0];
    const userB = [4, 5, 1, 0];
    const similarity = cosineSimilarity(userA, userB);
    expect(similarity).toBeGreaterThan(0.9);
    expect(similarity).toBeLessThan(1);
  });

  test('profiles with opposite tastes have low similarity', () => {
    const userA = [5, 4, 1, 0];
    const userC = [0, 0, 5, 5];
    expect(cosineSimilarity(userA, userC)).toBeLessThan(0.3);
  });
});
