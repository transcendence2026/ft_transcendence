import { BadRequestException } from '@nestjs/common';
import { jest } from '@jest/globals';
import type { ArgumentsHost } from '@nestjs/common';
import { LocalizedHttpExceptionFilter } from './localized-http-exception.filter.js';

function createHost(languageHeader?: string, languageCookie?: string) {
  const json = jest.fn();
  const status = jest.fn(() => ({ json }));
  const request = {
    headers: languageHeader ? { 'accept-language': languageHeader } : {},
    cookies: languageCookie ? { 'tastesync-language': languageCookie } : {},
  };
  const host = {
    getType: () => 'http',
    switchToHttp: () => ({
      getRequest: () => request,
      getResponse: () => ({ status }),
    }),
  } as unknown as ArgumentsHost;

  return { host, status, json };
}

describe('LocalizedHttpExceptionFilter', () => {
  it('localizes a domain error using the selected language header', () => {
    const { host, status, json } = createHost('fr-CA,fr;q=0.9');

    new LocalizedHttpExceptionFilter().catch(
      new BadRequestException('Invalid cursor'),
      host,
    );

    expect(status).toHaveBeenCalledWith(400);
    expect(json).toHaveBeenCalledWith({
      statusCode: 400,
      message: 'Curseur invalide.',
      error: 'Requête incorrecte',
    });
  });

  it('localizes validation messages and uses the language cookie as a fallback', () => {
    const { host, json } = createHost(undefined, 'es');

    new LocalizedHttpExceptionFilter().catch(
      new BadRequestException({
        statusCode: 400,
        message: ['email must be a valid email address', 'username must be longer than or equal to 3 characters'],
        error: 'Bad Request',
      }),
      host,
    );

    expect(json).toHaveBeenCalledWith({
      statusCode: 400,
      message: [
        'email debe ser una dirección de correo electrónico válida.',
        'username debe tener al menos 3 caracteres.',
      ],
      error: 'Solicitud incorrecta',
    });
  });

  it('preserves the original message when English is selected', () => {
    const { host, json } = createHost('en');

    new LocalizedHttpExceptionFilter().catch(
      new BadRequestException('Invalid cursor'),
      host,
    );

    expect(json).toHaveBeenCalledWith({
      statusCode: 400,
      message: 'Invalid cursor',
      error: 'Bad Request',
    });
  });

  it('keeps WebSocket exceptions on the WebSocket response path', () => {
    const socket = { readyState: 1, language: 'es', send: jest.fn() };
    const host = {
      getType: () => 'ws',
      switchToWs: () => ({
        getClient: () => socket,
        getPattern: () => 'chat:message',
        getData: () => ({ text: 'hello' }),
      }),
    } as unknown as ArgumentsHost;

    new LocalizedHttpExceptionFilter().catch(
      new BadRequestException('Invalid cursor'),
      host,
    );

    expect(socket.send).toHaveBeenCalledWith(JSON.stringify({
      event: 'exception',
      data: {
        status: 'error',
        message: 'Error interno del servidor.',
        cause: { pattern: 'chat:message', data: { text: 'hello' } },
      },
    }));
  });
});
