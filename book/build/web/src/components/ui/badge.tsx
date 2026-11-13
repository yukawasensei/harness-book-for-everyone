import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center rounded-md border px-2 py-0.5 text-ui font-medium transition-colors",
  {
    variants: {
      variant: {
        default: "border-transparent bg-primary text-primary-foreground",
        secondary: "border-transparent bg-secondary text-secondary-foreground",
        outline: "text-foreground",
        success: "border-transparent bg-success-subtle text-success-text",
        warning: "border-transparent bg-warning-subtle text-warning-text",
        destructive: "border-transparent bg-destructive-subtle text-destructive-text",
        info: "border-transparent bg-info-subtle text-info-text",
        adopted: "border-adopted-border bg-adopted-subtle text-adopted-text",
        pending: "border-pending-border bg-pending-subtle text-pending-text",
        running: "border-running-border bg-running-subtle text-running-text",
        error: "border-error-border bg-error-subtle text-error-text",
      },
    },
    defaultVariants: { variant: "default" },
  },
);

function Badge({ className, variant, ...props }: React.ComponentProps<"span"> & VariantProps<typeof badgeVariants>) {
  return <span data-slot="badge" className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export { Badge, badgeVariants };
