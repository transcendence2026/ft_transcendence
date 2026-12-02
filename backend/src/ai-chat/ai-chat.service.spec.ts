import { jest } from '@jest/globals';
import { ConfigService } from '@nestjs/config';
import {
  BadGatewayException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { AiChatService } from './ai-chat.service.js';
import { AiMenuToolsService } from './ai-menu-tools.service.js';

const userMessage = {
  messages: [{ role: 'user' as const, content: 'Suggest a lunch idea.' }],
};

function makeMenuTools() {
  return {
    searchMenu: jest.fn(async () => ({ currency: 'EUR', dishes: [] })),
    searchMenuByTag: jest.fn(async () => ({ currency: 'EUR', dishes: [] })),
    getCheapestDishes: jest.fn(async () => ({ currency: 'EUR', dishes: [] })),
    getTopRatedDishes: jest.fn(async () => ({ currency: 'EUR', dishes: [] })),
    getMostReviewedDishes: jest.fn(async () => ({ currency: 'EUR', dishes: [] })),
  } as unknown as AiMenuToolsService;
}

describe('AiChatService', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('reports an explicit configuration error when no provider URL is set', async () => {
    const config = { get: () => undefined } as unknown as ConfigService;
    const service = new AiChatService(config, makeMenuTools());

    await expect(service.chat(userMessage)).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });

  it('forwards the conversation to the configured OpenAI-compatible provider', async () => {
    const configValues: Record<string, string> = {
      AI_PROVIDER_URL: 'https://provider.example/v1/',
      AI_MODEL: 'test-model',
      AI_API_KEY: 'test-key',
    };
    const config = {
      get: (key: string) => configValues[key],
    } as unknown as ConfigService;
    const fetchMock = jest.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({ choices: [{ message: { content: 'A sample reply' } }] }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );
    const service = new AiChatService(config, makeMenuTools());

    await expect(service.chat(userMessage)).resolves.toEqual({
      reply: 'A sample reply',
    });

    const [url, options] = fetchMock.mock.calls[0]!;
    expect(url.toString()).toBe('https://provider.example/v1/chat/completions');
    expect(options?.headers).toMatchObject({ Authorization: 'Bearer test-key' });
    const requestBody = JSON.parse(String(options?.body));
    expect(requestBody).toMatchObject({
      model: 'test-model',
      messages: [
        { role: 'system' },
        { role: 'user', content: 'Suggest a lunch idea.' },
      ],
      tools: expect.arrayContaining([
        expect.objectContaining({
          function: expect.objectContaining({ name: 'get_cheapest_dishes' }),
        }),
      ]),
      stream: false,
    });
    expect(requestBody).not.toHaveProperty('max_tokens');
    expect(requestBody.messages[0].content).toContain(
      'Answer general questions, including basic math and everyday knowledge',
    );
    expect(requestBody.messages[0].content).toContain(
      'this restriction applies to live menu information, not general knowledge',
    );
    expect(requestBody.messages[0].content).toContain(
      'When a menu tool can answer, call the most relevant tool immediately without narrating the lookup or your reasoning',
    );
    expect(requestBody.messages[0].content).toContain('Keep replies concise.');
    expect(requestBody.messages[0].content).not.toContain('120 words');
  });

  it('uses Ollama chat, disables Qwen3 thinking, and leaves output uncapped', async () => {
    const configValues: Record<string, string> = {
      AI_PROVIDER_URL: 'http://ollama:11434/v1',
      AI_MODEL: 'qwen3:4b',
    };
    const config = {
      get: (key: string) => configValues[key],
    } as unknown as ConfigService;
    const fetchMock = jest.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          message: {
            content: 'A concise reply',
            thinking: 'Private reasoning must not be returned.',
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );
    const service = new AiChatService(config, makeMenuTools());

    await expect(service.chat(userMessage)).resolves.toEqual({
      reply: 'A concise reply',
    });

    const [, options] = fetchMock.mock.calls[0]!;
    expect(fetchMock.mock.calls[0]?.[0]?.toString()).toBe(
      'http://ollama:11434/api/chat',
    );
    expect(JSON.parse(String(options?.body))).toMatchObject({
      model: 'qwen3:4b',
      options: { num_predict: -1 },
      think: false,
      stream: false,
    });
  });

  it('answers basic general questions without enabling menu tools', async () => {
    const config = {
      get: (key: string) =>
        ({ AI_PROVIDER_URL: 'http://ollama:11434/v1', AI_MODEL: 'qwen3:4b' })[key],
    } as unknown as ConfigService;
    const menuTools = makeMenuTools();
    const fetchMock = jest.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          message: {
            content: JSON.stringify({ reply: 'La derivada es 2x.' }),
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );
    const service = new AiChatService(config, menuTools);

    await expect(
      service.chat({
        messages: [{ role: 'user', content: 'Cual es la derivada de x al cuadrado?' }],
      }),
    ).resolves.toEqual({ reply: 'La derivada es 2x.' });

    const requestBody = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body));
    expect(requestBody.tools).toBeUndefined();
    expect(requestBody.format).toMatchObject({
      type: 'object',
      properties: {
        reply: { type: 'string', maxLength: 4000 },
      },
    });
    expect(menuTools.searchMenu).not.toHaveBeenCalled();
    expect(menuTools.getCheapestDishes).not.toHaveBeenCalled();
    expect(menuTools.getTopRatedDishes).not.toHaveBeenCalled();
    expect(menuTools.getMostReviewedDishes).not.toHaveBeenCalled();
  });

  it('executes a bounded menu tool and returns its result to the provider', async () => {
    const config = {
      get: (key: string) =>
        ({ AI_PROVIDER_URL: 'https://provider.example/v1', AI_MODEL: 'test-model' })[key],
    } as unknown as ConfigService;
    const menuTools = makeMenuTools();
    const fetchMock = jest
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            choices: [{
              message: {
                role: 'assistant',
                content: null,
                tool_calls: [{
                  id: 'call-cheapest',
                  type: 'function',
                  function: {
                    name: 'get_cheapest_dishes',
                    arguments: '{"limit":1}',
                  },
                }],
              },
            }],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            choices: [{ message: { content: 'The cheapest dish is soup for €4.' } }],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      );
    const service = new AiChatService(config, menuTools);

    await expect(service.chat(userMessage)).resolves.toEqual({
      reply: 'The cheapest dish is soup for €4.',
    });

    expect(menuTools.getCheapestDishes).toHaveBeenCalledWith(1);
    const secondRequest = JSON.parse(String(fetchMock.mock.calls[1]?.[1]?.body));
    expect(secondRequest.messages).toContainEqual(
      expect.objectContaining({
        role: 'tool',
        tool_call_id: 'call-cheapest',
      }),
    );
  });

  it('uses Ollama tool-call message format when returning menu results', async () => {
    const config = {
      get: (key: string) =>
        ({ AI_PROVIDER_URL: 'http://ollama:11434/v1', AI_MODEL: 'qwen3:4b' })[key],
    } as unknown as ConfigService;
    const fetchMock = jest
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            message: {
              role: 'assistant',
              content: '',
              tool_calls: [{
                function: {
                  name: 'get_cheapest_dishes',
                  arguments: { limit: 1 },
                },
              }],
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            message: { role: 'assistant', content: 'The cheapest dish is soup.' },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      );
    const service = new AiChatService(config, makeMenuTools());

    await expect(service.chat(userMessage)).resolves.toEqual({
      reply: 'The cheapest dish is soup.',
    });

    const secondRequest = JSON.parse(String(fetchMock.mock.calls[1]?.[1]?.body));
    expect(secondRequest.messages).toContainEqual(
      expect.objectContaining({
        role: 'tool',
        tool_name: 'get_cheapest_dishes',
      }),
    );
  });

  it('adds live menu results to the prompt and returns the model response', async () => {
    const config = {
      get: (key: string) =>
        ({ AI_PROVIDER_URL: 'http://ollama:11434/v1', AI_MODEL: 'qwen3:4b' })[key],
    } as unknown as ConfigService;
    const menuTools = makeMenuTools();
    jest.spyOn(menuTools, 'getCheapestDishes').mockResolvedValue({
      sort: 'lowest_price',
      currency: 'EUR',
      dishes: [
        {
          name: 'BBQ Pulled Pork Sandwich',
          description: 'Pulled pork sandwich',
          price: 6.5,
          restaurant: 'Smokehouse BBQ Co.',
          tags: [],
          averageRating: null,
          reviewCount: 0,
        },
        {
          name: 'Pad Thai',
          description: 'Thai noodle dish',
          price: 6.5,
          restaurant: 'Golden Lotus Thai',
          tags: [],
          averageRating: null,
          reviewCount: 0,
        },
      ],
    });
    const fetchMock = jest.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          message: {
            content: JSON.stringify({
              reply: 'The pulled pork sandwich is a good-value option.',
            }),
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );
    const service = new AiChatService(config, menuTools);

    await expect(
      service.chat({
        messages: [{ role: 'user', content: 'What is the cheapest dish?' }],
      }),
    ).resolves.toEqual({
      reply: 'The pulled pork sandwich is a good-value option.',
    });

    expect(menuTools.getCheapestDishes).toHaveBeenCalledWith(3);
    expect(fetchMock.mock.calls[0]?.[0]?.toString()).toBe(
      'http://ollama:11434/api/chat',
    );
    const requestBody = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body));
    expect(requestBody.messages).toContainEqual(
      expect.objectContaining({
        role: 'system',
        content: expect.stringContaining('"name":"BBQ Pulled Pork Sandwich"'),
      }),
    );
    expect(requestBody.tools).toBeUndefined();
    expect(requestBody.format).toMatchObject({
      type: 'object',
      required: ['reply'],
    });
  });

  it('uses descriptions and tags to find dishes matching a food preference', async () => {
    const config = {
      get: (key: string) =>
        ({ AI_PROVIDER_URL: 'http://ollama:11434/v1', AI_MODEL: 'qwen3:4b' })[key],
    } as unknown as ConfigService;
    const menuTools = makeMenuTools();
    const searchMenu = jest.spyOn(menuTools, 'searchMenu').mockResolvedValue({
      sort: 'menu_search',
      currency: 'EUR',
      dishes: [
        {
          name: 'Salmon Nigiri',
          description: 'Fresh salmon over seasoned rice',
          price: 12,
          restaurant: 'Sushi House',
          tags: ['Popular', "Chef's Special"],
          averageRating: null,
          reviewCount: 0,
        },
      ],
    });
    const fetchMock = jest.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          message: {
            content: JSON.stringify({
              reply: 'Salmon Nigiri is a close match for your fish preference.',
            }),
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );
    const service = new AiChatService(config, menuTools);

    await expect(
      service.chat({
        messages: [
          { role: 'user', content: 'What is the cheapest dish?' },
          {
            role: 'assistant',
            content: 'The cheapest dishes are tied at €6.50.',
          },
          { role: 'user', content: 'Can you recommend one?' },
          {
            role: 'assistant',
            content: 'All three have 0 reviews, so I cannot recommend one.',
          },
          { role: 'user', content: 'I like fish' },
        ],
      }),
    ).resolves.toEqual({
      reply: 'Salmon Nigiri is a close match for your fish preference.',
    });

    expect(searchMenu).toHaveBeenCalledWith('fish', 10);
    const requestBody = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body));
    expect(requestBody.messages).toContainEqual(
      expect.objectContaining({
        role: 'system',
        content: expect.stringContaining('"tags":["Popular","Chef\'s Special"]'),
      }),
    );
    expect(requestBody.messages).toContainEqual({
      role: 'user',
      content: 'I like fish',
    });
    expect(requestBody.messages).not.toContainEqual(
      expect.objectContaining({
        role: 'assistant',
        content: expect.stringContaining('0 reviews'),
      }),
    );
    expect(requestBody.tools).toBeUndefined();
    expect(requestBody.format).toMatchObject({
      type: 'object',
      required: ['reply'],
    });
  });

  it.each([
    ['What vegan dish do you recommend?', 'Vegan', 'A vegan dish is Falafel Wrap.'],
    ['¿Qué platos veganos me recomiendas?', 'Vegan', 'Te recomiendo Falafel Wrap.'],
    ['¿Qué comida vegetariana recomiendas?', 'Vegetarian', 'Te recomiendo Falafel Wrap.'],
  ])('searches the exact menu tag for English and Spanish requests', async (
    content,
    tag,
    reply,
  ) => {
    const config = {
      get: (key: string) =>
        ({ AI_PROVIDER_URL: 'http://ollama:11434/v1', AI_MODEL: 'qwen3:4b' })[key],
    } as unknown as ConfigService;
    const menuTools = makeMenuTools();
    const searchMenuByTag = jest
      .spyOn(menuTools, 'searchMenuByTag')
      .mockResolvedValue({
        sort: 'menu_search',
        currency: 'EUR',
        dishes: [
          {
            name: 'Falafel Wrap',
            description: 'Falafel with vegetables',
            price: 12,
            restaurant: 'Olive & Thyme',
            tags: [tag],
            averageRating: null,
            reviewCount: 0,
          },
        ],
      });
    const fetchMock = jest.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          message: { content: JSON.stringify({ reply }) },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );
    const service = new AiChatService(config, menuTools);

    await expect(
      service.chat({ messages: [{ role: 'user', content }] }),
    ).resolves.toEqual({ reply });

    expect(searchMenuByTag).toHaveBeenCalledWith(tag, 10);
    const requestBody = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body));
    expect(requestBody.tools).toBeUndefined();
    expect(requestBody.messages).toContainEqual(
      expect.objectContaining({ role: 'user', content }),
    );
    expect(requestBody.format).toMatchObject({ type: 'object' });
  });

  it('uses database context for direct fish-dish recommendations', async () => {
    const config = {
      get: (key: string) =>
        ({ AI_PROVIDER_URL: 'http://ollama:11434/v1', AI_MODEL: 'qwen3:4b' })[key],
    } as unknown as ConfigService;
    const menuTools = makeMenuTools();
    const searchMenu = jest.spyOn(menuTools, 'searchMenu').mockResolvedValue({
      sort: 'menu_search',
      currency: 'EUR',
      dishes: [
        {
          name: 'Salmon Nigiri',
          description: 'Fresh salmon over seasoned rice',
          price: 12,
          restaurant: 'Sushi House',
          tags: ['Popular'],
          averageRating: null,
          reviewCount: 0,
        },
      ],
    });
    const fetchMock = jest.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          message: {
            content: JSON.stringify({
              reply: 'Salmon Nigiri is a close match because its description says it contains fresh salmon.',
            }),
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );
    const service = new AiChatService(config, menuTools);

    await expect(
      service.chat({
        messages: [{ role: 'user', content: 'Can you recommend a fish dish?' }],
      }),
    ).resolves.toEqual({
      reply: 'Salmon Nigiri is a close match because its description says it contains fresh salmon.',
    });

    expect(searchMenu).toHaveBeenCalledWith('fish', 10);
    const requestBody = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body));
    expect(requestBody.tools).toBeUndefined();
    expect(requestBody.format).toMatchObject({
      type: 'object',
      required: ['reply'],
    });
  });

  it('answers Spanish capability questions without calling the model', async () => {
    const config = { get: () => undefined } as unknown as ConfigService;
    const fetchMock = jest.spyOn(globalThis, 'fetch');
    const service = new AiChatService(config, makeMenuTools());

    await expect(
      service.chat({
        messages: [{ role: 'user', content: 'hablas spanish?' }],
      }),
    ).resolves.toEqual({
      reply: 'Sí, puedo hablar español. ¿En qué puedo ayudarte?',
    });

    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('uses the top-rated database route for Spanish rating questions', async () => {
    const config = {
      get: (key: string) =>
        ({ AI_PROVIDER_URL: 'http://ollama:11434/v1', AI_MODEL: 'qwen3:4b' })[key],
    } as unknown as ConfigService;
    const menuTools = makeMenuTools();
    const getTopRatedDishes = jest
      .spyOn(menuTools, 'getTopRatedDishes')
      .mockResolvedValue({
        sort: 'highest_average_rating',
        currency: 'EUR',
        dishes: [
          {
            name: 'Salmon Nigiri',
            description: 'Fresh salmon over seasoned rice',
            price: 18.5,
            restaurant: 'Ichiban Ramen House',
            tags: ['Popular'],
            averageRating: 4.8,
            reviewCount: 3,
          },
        ],
      });
    const fetchMock = jest.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          message: {
            content: JSON.stringify({
              reply: 'El plato mejor valorado es Salmon Nigiri, con una valoración media de 4.8.',
            }),
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );
    const service = new AiChatService(config, menuTools);

    await expect(
      service.chat({
        messages: [
          { role: 'user', content: 'What is the cheapest dish?' },
          { role: 'assistant', content: 'The lowest-priced dishes are tied.' },
          { role: 'user', content: 'Cual es el plato con mejor rating?' },
        ],
      }),
    ).resolves.toEqual({
      reply: 'El plato mejor valorado es Salmon Nigiri, con una valoración media de 4.8.',
    });

    expect(getTopRatedDishes).toHaveBeenCalledWith(3);
    const requestBody = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body));
    expect(requestBody.tools).toBeUndefined();
    expect(requestBody.messages.at(-1)).toEqual({
      role: 'user',
      content: 'Cual es el plato con mejor rating?',
    });
  });

  it('uses the ranking result for Spanish second-best follow-ups', async () => {
    const config = {
      get: (key: string) =>
        ({ AI_PROVIDER_URL: 'http://ollama:11434/v1', AI_MODEL: 'qwen3:4b' })[key],
    } as unknown as ConfigService;
    const menuTools = makeMenuTools();
    const getTopRatedDishes = jest
      .spyOn(menuTools, 'getTopRatedDishes')
      .mockResolvedValue({
        sort: 'highest_average_rating',
        currency: 'EUR',
        dishes: [
          {
            name: 'Tonkotsu Ramen',
            description: 'Pork broth ramen',
            price: 16,
            restaurant: 'Sakura Sushi Bar',
            tags: [],
            averageRating: 5,
            reviewCount: 2,
          },
          {
            name: 'Salmon Nigiri',
            description: 'Fresh salmon over seasoned rice',
            price: 18.5,
            restaurant: 'Ichiban Ramen House',
            tags: ['Popular'],
            averageRating: 4.8,
            reviewCount: 3,
          },
        ],
      });
    const fetchMock = jest.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          message: {
            content: JSON.stringify({
              reply: 'El segundo mejor valorado es Salmon Nigiri, con 4.8 estrellas.',
            }),
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );
    const service = new AiChatService(config, menuTools);

    await expect(
      service.chat({
        messages: [
          { role: 'user', content: 'Cual es el plato con mejor rating?' },
          {
            role: 'assistant',
            content: 'El plato con mejor rating es Tonkotsu Ramen.',
          },
          { role: 'user', content: 'Cual es el segundo mejor?' },
        ],
      }),
    ).resolves.toEqual({
      reply: 'El segundo mejor valorado es Salmon Nigiri, con 4.8 estrellas.',
    });

    expect(getTopRatedDishes).toHaveBeenCalledWith(3);
    const requestBody = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body));
    expect(requestBody.tools).toBeUndefined();
    expect(requestBody.messages).toContainEqual(
      expect.objectContaining({
        role: 'system',
        content: expect.stringContaining('second highest-rated dish'),
      }),
    );
    expect(requestBody.messages.at(-1)).toEqual({
      role: 'user',
      content: 'Cual es el segundo mejor?',
    });
  });

  it('adds the previous ranking data to the prompt for a recommendation follow-up', async () => {
    const config = {
      get: (key: string) =>
        ({ AI_PROVIDER_URL: 'http://ollama:11434/v1', AI_MODEL: 'qwen3:4b' })[key],
    } as unknown as ConfigService;
    const menuTools = makeMenuTools();
    jest.spyOn(menuTools, 'getCheapestDishes').mockResolvedValue({
      sort: 'lowest_price',
      currency: 'EUR',
      dishes: [
        {
          name: 'BBQ Pulled Pork Sandwich',
          description: 'Pulled pork sandwich',
          price: 6.5,
          restaurant: 'Smokehouse BBQ Co.',
          tags: [],
          averageRating: null,
          reviewCount: 0,
        },
        {
          name: 'Kung Pao Chicken',
          description: 'Spicy chicken dish',
          price: 6.5,
          restaurant: 'Panda Wok',
          tags: [],
          averageRating: null,
          reviewCount: 0,
        },
      ],
    });
    const fetchMock = jest.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          message: {
            content: JSON.stringify({ reply: 'Try the pulled pork sandwich.' }),
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );
    const service = new AiChatService(config, menuTools);

    await expect(
      service.chat({
        messages: [
          { role: 'user', content: 'What is the cheapest dish?' },
          {
            role: 'assistant',
            content: 'I found three equally priced dishes.',
          },
          { role: 'user', content: 'Which of those would you recommend?' },
        ],
      }),
    ).resolves.toEqual({
      reply: 'Try the pulled pork sandwich.',
    });

    expect(menuTools.getCheapestDishes).toHaveBeenCalledWith(3);
    const requestBody = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body));
    expect(requestBody.messages).toContainEqual(
      expect.objectContaining({
        role: 'system',
        content: expect.stringContaining('"name":"Kung Pao Chicken"'),
      }),
    );
    expect(requestBody.tools).toBeUndefined();
  });

  it('uses review data when the user accepts an offer to check for reviews', async () => {
    const config = {
      get: (key: string) =>
        ({ AI_PROVIDER_URL: 'http://ollama:11434/v1', AI_MODEL: 'qwen3:4b' })[key],
    } as unknown as ConfigService;
    const menuTools = makeMenuTools();
    jest.spyOn(menuTools, 'getMostReviewedDishes').mockResolvedValue({
      sort: 'most_reviewed',
      currency: 'EUR',
      dishes: [
        {
          name: 'Margherita Pizza',
          description: 'Tomato, mozzarella, and basil',
          price: 10,
          restaurant: 'La Trattoria Nonna',
          tags: [],
          averageRating: 4.5,
          reviewCount: 4,
        },
      ],
    });
    const fetchMock = jest.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          message: {
            content: JSON.stringify({
              reply: 'Margherita Pizza has the most reviews, with four.',
            }),
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );
    const service = new AiChatService(config, menuTools);

    await expect(
      service.chat({
        messages: [
          { role: 'user', content: 'What is the cheapest dish?' },
          {
            role: 'assistant',
            content: 'The cheapest dishes are tied at €6.50: BBQ Pulled Pork Sandwich, Kung Pao Chicken, and Pad Thai.',
          },
          { role: 'user', content: 'What would you recommend?' },
          {
            role: 'assistant',
            content:
              "All dishes have 0 reviews, so I can't recommend based on ratings. Would you like me to check for dishes with reviews?",
          },
          { role: 'user', content: 'yes please' },
        ],
      }),
    ).resolves.toEqual({
      reply: 'Margherita Pizza has the most reviews, with four.',
    });

    expect(menuTools.getMostReviewedDishes).toHaveBeenCalledWith(3);
    const requestBody = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body));
    expect(requestBody.messages).toContainEqual(
      expect.objectContaining({
        role: 'system',
        content: expect.stringContaining('"name":"Margherita Pizza"'),
      }),
    );
    expect(requestBody.messages).toContainEqual({
      role: 'user',
      content: 'Please show me the dishes with the most reviews.',
    });
    expect(requestBody.messages).not.toContainEqual({
      role: 'user',
      content: 'What is the cheapest dish?',
    });
    expect(requestBody.tools).toBeUndefined();
  });

  it('extracts the final user-facing paragraph from planning-like text', async () => {
    const config = {
      get: (key: string) =>
        ({ AI_PROVIDER_URL: 'http://ollama:11434/v1', AI_MODEL: 'qwen3:4b' })[key],
    } as unknown as ConfigService;
    const planningText = [
      'Okay, the user is asking for a derivative. I should reason through the response.',
      'The tools provided are search_menu and get_cheapest_dishes, which are not relevant.',
      'La derivada de x al cuadrado es 2x.',
    ].join('\n\n');
    const fetchMock = jest.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({ message: { content: planningText } }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );
    const service = new AiChatService(config, makeMenuTools());

    await expect(service.chat(userMessage)).resolves.toEqual({
      reply: 'La derivada de x al cuadrado es 2x.',
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const requestBody = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body));
    expect(requestBody.think).toBe(false);
    expect(requestBody.messages[0].content).toContain(
      'Reply with the answer only.',
    );
    expect(requestBody.messages[0].content).toContain(
      'Do not include analysis or planning.',
    );
  });

  it('returns the full planning-like response when enabled in the chat request', async () => {
    const config = {
      get: (key: string) =>
        ({ AI_PROVIDER_URL: 'http://ollama:11434/v1', AI_MODEL: 'qwen3:4b' })[key],
    } as unknown as ConfigService;
    const planningText = [
      'Okay, the user is asking for a derivative.',
      'I should answer in Spanish and keep it concise.',
      'La derivada de x al cuadrado es 2x.',
    ].join('\n\n');
    const fetchMock = jest.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({ message: { content: planningText } }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );
    const service = new AiChatService(config, makeMenuTools());

    await expect(
      service.chat({ ...userMessage, showPlanning: true }),
    ).resolves.toEqual({ reply: planningText });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('retries planning-only output without exposing it in the reply', async () => {
    const config = {
      get: (key: string) =>
        ({ AI_PROVIDER_URL: 'http://ollama:11434/v1', AI_MODEL: 'qwen3:4b' })[key],
    } as unknown as ConfigService;
    const fetchMock = jest
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            message: {
              content:
                'Okay, the user is asking a question. I need to think about the best response.',
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            message: { content: 'La derivada es 2x.' },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      );
    const service = new AiChatService(config, makeMenuTools());

    await expect(service.chat(userMessage)).resolves.toEqual({
      reply: 'La derivada es 2x.',
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    const retryMessages = JSON.parse(
      String(fetchMock.mock.calls[1]?.[1]?.body),
    ).messages;
    expect(retryMessages).toContainEqual(
      expect.objectContaining({
        role: 'system',
        content: expect.stringContaining('Do not include analysis or planning.'),
      }),
    );
  });

  it('retries narration beginning with "The user asked" when planning is disabled', async () => {
    const config = {
      get: (key: string) =>
        ({ AI_PROVIDER_URL: 'http://ollama:11434/v1', AI_MODEL: 'qwen3:4b' })[key],
    } as unknown as ConfigService;
    const planningNarration =
      "The user asked about Spain's length. I should answer this general question. I'll respond in English.";
    const fetchMock = jest
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ message: { content: planningNarration } }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            message: { content: JSON.stringify({ reply: 'About 1,000 km east to west.' }) },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      );
    const service = new AiChatService(config, makeMenuTools());

    await expect(
      service.chat({
        messages: [{ role: 'user', content: 'What is the length of Spain?' }],
      }),
    ).resolves.toEqual({ reply: 'About 1,000 km east to west.' });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('retries an empty provider reply and returns an error if it stays empty', async () => {
    const config = {
      get: (key: string) =>
        ({ AI_PROVIDER_URL: 'http://ollama:11434/v1', AI_MODEL: 'qwen3:4b' })[key],
    } as unknown as ConfigService;
    const emptyResponse = () =>
      new Response(
        JSON.stringify({ message: { content: '' } }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    const fetchMock = jest
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(emptyResponse())
      .mockResolvedValueOnce(emptyResponse());
    const service = new AiChatService(config, makeMenuTools());

    await expect(service.chat(userMessage)).rejects.toBeInstanceOf(
      BadGatewayException,
    );
    expect(fetchMock).toHaveBeenCalledTimes(2);
    const retryMessages = JSON.parse(
      String(fetchMock.mock.calls[1]?.[1]?.body),
    ).messages;
    expect(retryMessages).toContainEqual(
      expect.objectContaining({
        role: 'system',
        content: expect.stringContaining(
          'previous response did not contain a direct answer',
        ),
      }),
    );
  });

  it.each([
    '<think>private reasoning</think>The cheapest dish is soup for €4.',
    '<thinking>private reasoning</thinking>The cheapest dish is soup for €4.',
  ])('removes private Qwen thinking tags from the user-facing reply', async (content) => {
    const config = {
      get: (key: string) =>
        ({ AI_PROVIDER_URL: 'https://provider.example/v1', AI_MODEL: 'test-model' })[key],
    } as unknown as ConfigService;
    jest.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          choices: [{
            message: { content },
          }],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );
    const service = new AiChatService(config, makeMenuTools());

    await expect(service.chat(userMessage)).resolves.toEqual({
      reply: 'The cheapest dish is soup for €4.',
    });
  });
});
