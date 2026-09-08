import * as React from "react";

type Role = "user" | "assistant";

const ROLE_CLASSES: Record<Role, string> = {
  user: "ml-6 bg-accent text-accent-contrast",
  assistant: "mr-6 bg-surface-nested text-text-primary",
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
    className={`max-w-full rounded-lg px-2.5 py-1.5 text-[13px] ${ROLE_CLASSES[role]} ${className}`}
    {...props}
  />
));
MessageBubble.displayName = "MessageBubble";
