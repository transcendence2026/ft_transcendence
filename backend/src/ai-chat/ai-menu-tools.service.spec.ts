import { jest } from '@jest/globals';
import { PrismaService } from '../prisma/prisma.service.js';
import { AiMenuToolsService } from './ai-menu-tools.service.js';

describe('AiMenuToolsService', () => {
  it('searches for an exact tag without matching unrelated tag names', async () => {
    const findMany = jest.fn(() =>
      Promise.resolve([
        {
          id: 'dish-1',
          name: 'Falafel Wrap',
          description: 'Falafel with vegetables',
          price: 12,
          restaurant: { name: 'Olive & Thyme' },
          tags: [{ name: 'Vegan' }],
        },
      ]),
    );
    const groupBy = jest.fn(() => Promise.resolve([]));
    const prisma = {
      dish: { findMany },
      review: { groupBy },
    } as unknown as PrismaService;
    const service = new AiMenuToolsService(prisma);

    const result = await service.searchMenuByTag('Vegan', 10);

    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          tags: { some: { name: { equals: 'Vegan', mode: 'insensitive' } } },
        },
        take: 10,
      }),
    );
    expect(result.dishes).toHaveLength(1);
    expect(result.dishes[0]?.tags).toEqual(['Vegan']);
  });
});
