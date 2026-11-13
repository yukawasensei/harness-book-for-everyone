import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";

export function BibleRoleContext({ role, personality }: { role: string; personality: string }) {
  const [open, setOpen] = useState(false);
  return (
    <Collapsible open={open} onOpenChange={setOpen} className="mt-auto border-t border-dashed border-border pt-2.5 text-xs">
      <CollapsibleTrigger className="flex w-full items-center justify-between py-0.5 text-xs font-medium text-secondary-foreground transition-colors duration-fast hover:text-foreground">
        <span>叙事定位与性格</span>
        <ChevronDown className={`size-3.5 text-muted-foreground transition-transform duration-moderate ease-fluid ${open ? "rotate-180" : ""}`} />
      </CollapsibleTrigger>
      <CollapsibleContent className="mt-2 space-y-1 text-ui leading-relaxed text-secondary-foreground">
        <p><span className="text-muted-foreground mr-1">定位：</span>{role}</p>
        <p><span className="text-muted-foreground mr-1">性格：</span>{personality}</p>
      </CollapsibleContent>
    </Collapsible>
  );
}
