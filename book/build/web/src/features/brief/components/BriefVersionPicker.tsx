import { ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

/** 简报版本下拉；风格对齐产物 VersionPicker compact。 */
export function BriefVersionPicker({
  versions,
  version,
  currentVersion,
  onVersionChange,
}: {
  versions: number[];
  version: number | null;
  currentVersion: number | null;
  onVersionChange: (version: number | null) => void;
}) {
  const viewing = version ?? currentVersion;
  if (!versions.length || viewing == null) {
    return (
      <Button variant="outline" size="sm" disabled className="h-8 text-xs">
        暂无简报
      </Button>
    );
  }
  const isCurrent = currentVersion != null && viewing === currentVersion;
  return (
    <div className="flex items-center gap-2">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button type="button" variant="outline" size="sm" className="h-8 gap-1.5 text-xs font-medium" aria-label="选择简报版本">
            <span>v{viewing}</span>
            <ChevronDown className="size-3.5 opacity-60" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="min-w-36">
          {versions.map(v => (
            <DropdownMenuItem key={v} onClick={() => onVersionChange(v)} className="justify-between text-xs">
              <span className={v === viewing ? "font-semibold" : undefined}>v{v}</span>
              {v === currentVersion && <span className="text-primary text-2xs">当前</span>}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
      {isCurrent && (
        <Badge variant="secondary" className="bg-primary/10 text-primary border-primary/20 text-2xs">
          当前
        </Badge>
      )}
    </div>
  );
}
