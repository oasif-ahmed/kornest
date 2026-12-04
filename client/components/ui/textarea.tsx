import * as React from "react";

import { cn } from "@/lib/utils";
import { UI_CONTROL_FIELD } from "@/lib/ui-layers";

export interface TextareaProps
  extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {}

const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, ...props }, ref) => {
    return (
      <textarea
        className={cn(
          UI_CONTROL_FIELD,
          "flex min-h-[80px] w-full",
          className,
        )}
        ref={ref}
        {...props}
      />
    );
  },
);
Textarea.displayName = "Textarea";

export { Textarea };
