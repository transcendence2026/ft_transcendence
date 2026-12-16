import { mkdir, writeFile, symlink, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { HealthService } from './health.service.js';

describe('HealthService', () => {
  it('reports backup availability from BACKUP_DIR', async () => {
    const dir = join(tmpdir(), `tastesync-backups-${Date.now()}`);
    await mkdir(dir, { recursive: true });
    const dumpName = 'transcendence-20260101T000000Z.sql.gz';
    await writeFile(join(dir, dumpName), 'fake');
    await writeFile(join(dir, 'latest.timestamp'), '20260101T000000Z\n');
    await symlink(dumpName, join(dir, 'latest.sql.gz'));

    process.env.BACKUP_DIR = dir;
    const prisma = { $queryRawUnsafe: async () => [{ '?column?': 1 }] };
    const service = new HealthService(prisma as never);

    const status = await service.getStatus();
    expect(status.status).toBe('ok');
    expect(status.services.database).toBe('up');
    expect(status.backups.available).toBe(true);
    expect(status.backups.latestFile).toBe(dumpName);
    expect(status.backups.latestTimestamp).toBe('20260101T000000Z');
    expect(status.disasterRecovery.restoreCommand).toContain('make restore');

    await rm(dir, { recursive: true, force: true });
    delete process.env.BACKUP_DIR;
  });

  it('marks database as down when ping fails', async () => {
    const prisma = {
      $queryRawUnsafe: async () => {
        throw new Error('db down');
      },
    };
    const service = new HealthService(prisma as never);
    const status = await service.getStatus();
    expect(status.status).toBe('degraded');
    expect(status.services.database).toBe('down');
  });
});
