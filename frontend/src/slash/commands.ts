export interface SlashCommand {
  name: string;
  description: string;
  needsWidget: boolean;
  needsConnection: boolean;
  needsTarget: boolean;
}

// needsTarget groups commands that await a typed value (a dashboard name) and
// are handled as a free-text prompt rather than a list pick.

export const SLASH_COMMANDS: SlashCommand[] = [
  {
    name: "edit",
    description: "Edit widget",
    needsWidget: true,
    needsConnection: false,
    needsTarget: false,
  },
  {
    name: "remove",
    description: "Remove widget",
    needsWidget: true,
    needsConnection: false,
    needsTarget: false,
  },
  {
    name: "refresh",
    description: "Refresh data",
    needsWidget: false,
    needsConnection: false,
    needsTarget: false,
  },
  {
    name: "rename",
    description: "Rename dashboard",
    needsWidget: false,
    needsConnection: false,
    needsTarget: true,
  },
  {
    name: "theme",
    description: "Change accent theme",
    needsWidget: false,
    needsConnection: false,
    needsTarget: false,
  },
  {
    name: "connect",
    description: "Add database",
    needsWidget: false,
    needsConnection: false,
    needsTarget: false,
  },
  {
    name: "use-db",
    description: "Set dashboard database",
    needsWidget: false,
    needsConnection: true,
    needsTarget: false,
  },
  {
    name: "new",
    description: "Create dashboard",
    needsWidget: false,
    needsConnection: false,
    needsTarget: true,
  },
];

export function findCommand(input: string): SlashCommand | undefined {
  const token = input.trim().replace(/^\//, "").toLowerCase();
  if (!token) return undefined;
  return SLASH_COMMANDS.find((c) => c.name === token);
}

export function matchCommands(input: string): SlashCommand[] {
  const token = input.trim().replace(/^\//, "").toLowerCase();
  if (!token) return SLASH_COMMANDS;
  return SLASH_COMMANDS.filter((c) => c.name.startsWith(token));
}
