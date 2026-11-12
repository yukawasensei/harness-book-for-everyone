import type { ReactNode } from "react";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";

/** <1024 会话 / 产物 Sheet；栏宽与断点行为保持 AppShell 现状。 */
export function ShellSheets({
  sessionsOpen,
  onSessionsOpenChange,
  sessionsContent,
  hasProject,
  artifactsOpen,
  onArtifactsOpenChange,
  artifactsContent,
}: {
  sessionsOpen: boolean;
  onSessionsOpenChange: (open: boolean) => void;
  sessionsContent: ReactNode;
  hasProject: boolean;
  artifactsOpen: boolean;
  onArtifactsOpenChange: (open: boolean) => void;
  artifactsContent: ReactNode;
}) {
  return (
    <>
      <Sheet open={sessionsOpen} onOpenChange={onSessionsOpenChange}>
        <SheetContent side="left" className="bg-sidebar flex w-[min(20rem,90vw)] flex-col p-0">
          <SheetHeader className="border-b px-4 py-3">
            <SheetTitle className="text-sm">会话</SheetTitle>
          </SheetHeader>
          <div className="min-h-0 flex-1 overflow-hidden">{sessionsContent}</div>
        </SheetContent>
      </Sheet>
      {hasProject ? (
        <Sheet open={artifactsOpen} onOpenChange={onArtifactsOpenChange}>
          <SheetContent side="right" className="flex w-[min(28rem,95vw)] flex-col p-0">
            <SheetHeader className="border-b px-4 py-3">
              <SheetTitle className="text-sm">产物</SheetTitle>
            </SheetHeader>
            <div className="min-h-0 flex-1 overflow-y-auto">{artifactsContent}</div>
          </SheetContent>
        </Sheet>
      ) : null}
    </>
  );
}
