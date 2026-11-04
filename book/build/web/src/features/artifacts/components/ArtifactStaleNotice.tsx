import { AlertTriangle } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

export function ArtifactStaleNotice({ isStale }: { isStale?: boolean }) {
  if (!isStale) return null;
  return (
    <Alert variant="warning" className="flex items-start gap-2 [&>svg]:static [&>svg]:left-auto [&>svg]:top-auto [&>svg+div]:translate-y-0">
      <AlertTriangle className="size-4 shrink-0" />
      <div className="space-y-0.5">
        <AlertTitle>当前阶段待更新</AlertTitle>
        <AlertDescription className="text-muted-foreground text-[11px]">
          采用版本的来源与当前上游不一致。可查看旧稿，或在上方「更多」菜单中进行返工、确认有效或重新拼装。
        </AlertDescription>
      </div>
    </Alert>
  );
}
