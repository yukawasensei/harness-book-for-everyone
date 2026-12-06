import type { Stage, VersionMetadata } from "../contracts/index.js";
import type { Workflow } from "../workflow/index.js";
import type { BibleChange, Provenance } from "./provenance.js";
import type { DirectionVersions } from "./directions.js";
import type { Ratings } from "./ratings.js";

export interface Project {
  brief?: { current_version: number; versions: number[] };
  directions?: DirectionVersions;
  format_version: 2;
  id: string;
  title: string;
  stages: Workflow;
  version_metadata?: Partial<Record<Stage, Record<number, VersionMetadata>>>;
  provenance?: Provenance;
  ratings?: Ratings;
}


// 旧 Web 与共享协议的类型引用。
export interface ProjectStore {
  bibleImpact(id: string, version?: number): {
    unknown: boolean;
    from: number | null;
    to: number | null;
    changes: BibleChange[];
    shots: string[];
  };
}
