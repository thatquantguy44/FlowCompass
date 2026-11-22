/** Local, process-memory SXU run metadata. This is not a durable audit record. */
export interface RunLogEntry {
  model: "SXU";
  kind: "run" | "stress";
  recorded_at: string;
  http_status: number;
  run_id: string | null;
  status: string;
  verified: boolean | null;
  solve_ms: number | null;
  round_trip_ms: number;
  source: string | null;
  input_hash: string | null;
  model_version: string | null;
}

const entries: RunLogEntry[] = [];
export function recordRun(entry: RunLogEntry): void {
  entries.push(entry);
  if (entries.length > 200) entries.shift();
}
export function listRuns(): RunLogEntry[] {
  return [...entries].reverse();
}
