import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import axios from "axios";
import { Loader } from "../components/Loader";

type HealthStatus = {
  status: string;
  checkedAt: string;
  uptimeSeconds: number;
  services: { api: string; database: string };
  backups: {
    available: boolean;
    latestFile: string | null;
    latestTimestamp: string | null;
    count: number;
  };
  disasterRecovery: {
    backupCommand: string;
    restoreCommand: string;
    procedure: string[];
  };
};

export default function Status() {
  const [data, setData] = useState<HealthStatus | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    axios
      .get<HealthStatus>("/api/health/status", { signal: controller.signal })
      .then((response) => {
        setData(response.data);
        setError(null);
      })
      .catch((err) => {
        if (!axios.isCancel(err)) {
          setError("Unable to load system status.");
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, []);

  return (
    <main className="mx-auto flex min-h-screen max-w-3xl flex-col gap-6 px-6 py-10 text-text">
      <header className="space-y-2">
        <p className="text-xs uppercase tracking-[0.2em] text-muted">TasteSync</p>
        <h1 className="text-3xl font-normal">System status</h1>
        <p className="text-sm text-muted">
          Public health check, backup availability, and disaster recovery steps.
        </p>
      </header>

      {loading && <Loader label="Loading status..." />}
      {error && <p className="text-sm text-red-400">{error}</p>}

      {data && (
        <section className="space-y-4 rounded-card border border-border bg-surface-raised p-5">
          <div className="flex items-center justify-between gap-4">
            <h2 className="text-lg">Overall</h2>
            <span className="text-sm uppercase tracking-wide text-secondary">{data.status}</span>
          </div>
          <dl className="grid gap-3 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-muted">API</dt>
              <dd>{data.services.api}</dd>
            </div>
            <div>
              <dt className="text-muted">Database</dt>
              <dd>{data.services.database}</dd>
            </div>
            <div>
              <dt className="text-muted">Uptime</dt>
              <dd>{data.uptimeSeconds}s</dd>
            </div>
            <div>
              <dt className="text-muted">Checked at</dt>
              <dd>{new Date(data.checkedAt).toLocaleString()}</dd>
            </div>
          </dl>

          <div className="border-t border-border pt-4">
            <h3 className="mb-2 text-base">Backups</h3>
            <p className="text-sm text-muted">
              {data.backups.available
                ? `Latest: ${data.backups.latestFile} (${data.backups.latestTimestamp ?? "unknown"}) · ${data.backups.count} kept`
                : "No backups detected yet. Run `make backup` or wait for the automated backup service."}
            </p>
          </div>

          <div className="border-t border-border pt-4">
            <h3 className="mb-2 text-base">Disaster recovery</h3>
            <p className="mb-2 text-sm text-muted">
              Backup: <code>{data.disasterRecovery.backupCommand}</code>
            </p>
            <p className="mb-3 text-sm text-muted">
              Restore: <code>{data.disasterRecovery.restoreCommand}</code>
            </p>
            <ol className="list-decimal space-y-1 pl-5 text-sm text-muted">
              {data.disasterRecovery.procedure.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ol>
          </div>
        </section>
      )}

      <Link to="/login" className="text-sm text-secondary hover:underline">
        Back to login
      </Link>
    </main>
  );
}
