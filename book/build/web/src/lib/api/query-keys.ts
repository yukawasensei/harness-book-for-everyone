export const queryKeys = {
  config: ["config"] as const,
  skills: ["skills"] as const,
  projects: ["projects"] as const,
  project: (id: string) => ["project", id] as const,
  timeline: (id: string) => ["project", id, "timeline"] as const,
  files: (id: string) => ["project", id, "files"] as const,
  file: (id: string, path: string) => ["project", id, "file", path] as const,
  snapshots: (id: string) => ["project", id, "snapshots"] as const,
};
