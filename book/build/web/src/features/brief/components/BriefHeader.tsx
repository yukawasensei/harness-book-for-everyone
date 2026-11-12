import { Button } from "@/components/ui/button";
import { BriefVersionPicker } from "./BriefVersionPicker";

export function BriefHeader({
  versions,
  version,
  currentVersion,
  editing,
  canEdit,
  saving,
  draftBusy,
  onVersionChange,
  onEdit,
  onCancel,
  onSave,
  onDraft,
}: {
  versions: number[];
  version: number | null;
  currentVersion: number | null;
  editing: boolean;
  canEdit: boolean;
  saving: boolean;
  draftBusy?: boolean;
  onVersionChange: (version: number | null) => void;
  onEdit: () => void;
  onCancel: () => void;
  onSave: () => void;
  onDraft?: () => void;
}) {
  return (
    <div className="border-border/70 flex h-9 items-center justify-between gap-2 border-b bg-card/30 px-3">
      <div className="flex min-w-0 items-center gap-2">
        <span className="text-ui font-medium truncate">项目简报</span>
        <BriefVersionPicker
          versions={versions}
          version={version}
          currentVersion={currentVersion}
          onVersionChange={onVersionChange}
        />
      </div>
      <div className="flex shrink-0 items-center gap-1.5">
        {editing ? (
          <>
            <Button type="button" size="sm" variant="ghost" className="h-7.5 text-ui font-medium" onClick={onCancel} disabled={saving}>
              取消
            </Button>
            <Button type="button" size="sm" className="h-7.5 text-ui font-medium" onClick={onSave} loading={saving}>
              保存
            </Button>
          </>
        ) : (
          <>
            {onDraft && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-7.5 text-ui font-medium"
                onClick={onDraft}
                disabled={draftBusy}
              >
                根据点子起草
              </Button>
            )}
            <Button
              type="button"
              size="sm"
              variant={currentVersion == null ? "default" : "outline"}
              className="h-7.5 text-ui font-medium"
              onClick={onEdit}
              disabled={!canEdit}
            >
              {currentVersion == null ? "填写" : "编辑"}
            </Button>
          </>
        )}
      </div>
    </div>
  );
}
