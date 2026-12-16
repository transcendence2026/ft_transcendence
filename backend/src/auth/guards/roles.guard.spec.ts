import { ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Role } from '@prisma/client';
import { RolesGuard } from './roles.guard.js';
import { ROLES_KEY } from '../decorators/roles.decorator.js';

function mockContext(user: { role?: string } | undefined) {
  return {
    getHandler: () => ({}),
    getClass: () => ({}),
    switchToHttp: () => ({
      getRequest: () => ({ user }),
    }),
  } as any;
}

function mockReflector(roles: Role[] | undefined): Reflector {
  return {
    getAllAndOverride: () => roles,
  } as unknown as Reflector;
}

describe('RolesGuard', () => {
  it('allows when no roles metadata is set', () => {
    const guard = new RolesGuard(mockReflector(undefined));
    expect(guard.canActivate(mockContext({ role: Role.USER }))).toBe(true);
  });

  it('allows matching admin role', () => {
    const guard = new RolesGuard(mockReflector([Role.ADMIN]));
    expect(guard.canActivate(mockContext({ role: Role.ADMIN }))).toBe(true);
  });

  it('allows moderator when listed', () => {
    const guard = new RolesGuard(mockReflector([Role.ADMIN, Role.MODERATOR]));
    expect(guard.canActivate(mockContext({ role: Role.MODERATOR }))).toBe(true);
  });

  it('rejects user without required role', () => {
    const guard = new RolesGuard(mockReflector([Role.ADMIN, Role.MODERATOR]));
    expect(() => guard.canActivate(mockContext({ role: Role.USER }))).toThrow(ForbiddenException);
  });

  it('rejects missing user', () => {
    const guard = new RolesGuard(mockReflector([Role.ADMIN]));
    expect(() => guard.canActivate(mockContext(undefined))).toThrow(ForbiddenException);
  });

  it('uses ROLES_KEY constant', () => {
    expect(ROLES_KEY).toBe('roles');
  });
});
