import { Badge } from "./Badge";
import type { DatabaseStatus } from "../../services/api";

export interface StatusPillProps {
  database?: DatabaseStatus | null;
  loading?: boolean;
  error?: string | null;
}

export function StatusPill({ database, loading = false, error = null }: StatusPillProps) {
  if (loading) {
    return (
      <Badge variant="cyan" pulse>
        SYNCING TELEMETRY
      </Badge>
    );
  }

  if (error || !database) {
    return (
      <Badge variant="rose" pulse>
        API OFFLINE
      </Badge>
    );
  }

  if (database.backend === "postgresql" && database.postgis_enabled) {
    return (
      <Badge variant="emerald" pulse>
        POSTGRES + POSTGIS {database.postgis_version || ""}
      </Badge>
    );
  }

  if (database.fallback_active) {
    return (
      <Badge variant="amber" pulse>
        SQLITE FALLBACK ACTIVE
      </Badge>
    );
  }

  return (
    <Badge variant="cyan" pulse>
      {database.backend.toUpperCase()} READY
    </Badge>
  );
}
