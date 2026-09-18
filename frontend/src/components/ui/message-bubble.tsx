import * as React from "react";

type Role = "user" | "assistant";

const ROLE_CLASSES: Record<Role, string> = {
  user: "ml-6 bg-primary text-primary-foreground",
  assistant: "mr-6 bg-muted text-foreground",
};

export interface MessageBubbleProps
  extends React.HTMLAttributes<HTMLDivElement> {
  role: Role;
}

export const MessageBubble = React.forwardRef<
  HTMLDivElement,
  MessageBubbleProps
>(({ className = "", role, ...props }, ref) => (
  <div
    ref={ref}
    className={`max-w-full rounded-lg px-3 py-2 text-sm ${ROLE_CLASSES[role]} ${className}`}
    {...props}
  />
));
MessageBubble.displayName = "MessageBubble";