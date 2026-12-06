import type { ProcessFileChange, ProcessRunEntry } from "./timeline-types";
import type { OpenFileTabRequest } from "./labels";

type FileChangeRow = Pick<ProcessFileChange, "path" | "beforeHash" | "afterHash" | "validations"> & {
  diff: OpenFileTabRequest;
};

export function groupProcessFileChanges(run: ProcessRunEntry): FileChangeRow[] {
  const rows = new Map<string, FileChangeRow>();
  for (const change of run.fileChanges) {
    const previous = rows.get(change.path);
    const beforeHash = previous ? previous.beforeHash : change.beforeHash;
    const afterHash = change.afterHash;
    // In-progress rounds and files created then deleted have no usable pair of run versions.
    const version = run.status === "finished" && (beforeHash !== null || afterHash !== null)
      ? `run:${run.runId}` as const
      : `change:${change.changeId}` as const;
    rows.set(change.path, {
      path: change.path,
      beforeHash,
      afterHash,
      validations: [...(previous?.validations ?? []), ...change.validations],
      diff: { path: change.path, mode: "diff", base: `${version}:before`, target: `${version}:after` },
    });
  }
  return [...rows.values()];
}

export type { FileChangeRow };
