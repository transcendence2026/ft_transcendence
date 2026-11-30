import { Injectable } from '@nestjs/common';
import { readdir, readFile, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { PrismaService } from '../prisma/prisma.service.js';

const startedAt = new Date();

@Injectable()
export class HealthService {
  constructor(private readonly prisma: PrismaService) {}

  async pingDatabase(): Promise<boolean> {
    try {
      await this.prisma.$queryRawUnsafe('SELECT 1');
      return true;
    } catch {
      return false;
    }
  }

  async getStatus() {
    const databaseOk = await this.pingDatabase();
    const backup = await this.getLatestBackupInfo();

    return {
      status: databaseOk ? 'ok' : 'degraded',
      checkedAt: new Date().toISOString(),
      uptimeSeconds: Math.floor((Date.now() - startedAt.getTime()) / 1000),
      startedAt: startedAt.toISOString(),
      services: {
        api: 'up',
        database: databaseOk ? 'up' : 'down',
      },
      backups: backup,
      disasterRecovery: {
        backupCommand: 'make backup',
        restoreCommand: 'make restore BACKUP_FILE=backups/<file>.sql.gz',
        procedure: [
          '1. Stop write traffic if possible (make down or scale backend to 0).',
          '2. Choose a known-good dump from ./backups.',
          '3. Run make restore BACKUP_FILE=... to reload PostgreSQL.',
          '4. Run make restart and verify GET /api/health/status.',
          '5. Re-seed only if the restored dump lacks demo fixtures.',
        ],
      },
    };
  }

  private async getLatestBackupInfo() {
    const backupDir = process.env.BACKUP_DIR || join(process.cwd(), 'backups');

    try {
      const latestStampPath = join(backupDir, 'latest.timestamp');
      const latestLinkPath = join(backupDir, 'latest.sql.gz');
      const [stamp, latestStat] = await Promise.all([
        readFile(latestStampPath, 'utf8').catch(() => null),
        stat(latestLinkPath).catch(() => null),
      ]);

      const files = (await readdir(backupDir).catch(() => []))
        .filter((name) => /^transcendence-.*\.sql\.gz$/.test(name))
        .sort()
        .reverse();

      return {
        directory: backupDir,
        available: Boolean(latestStat || files.length),
        latestFile: files[0] ?? (latestStat ? 'latest.sql.gz' : null),
        latestTimestamp: stamp?.trim() || null,
        count: files.length,
      };
    } catch {
      return {
        directory: backupDir,
        available: false,
        latestFile: null,
        latestTimestamp: null,
        count: 0,
      };
    }
  }
}
