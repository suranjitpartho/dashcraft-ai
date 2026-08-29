export interface SlashCommand {
  name: string;
  description: string;
  needsWidget: boolean;
  needsTitle: boolean;
}

export const SLASH_COMMANDS: SlashCommand[] = [
  {
    name: "edit",
    description: "Open the editor to change a widget",
    needsWidget: true,
    needsTitle: false,
  },
  {
    name: "remove",
    description: "Remove a widget from the dashboard",
    needsWidget: true,
    needsTitle: false,
  },
  {
    name: "refresh",
    description: "Re-query all widgets to update their data",
    needsWidget: false,
    needsTitle: false,
  },
  {
    name: "rename",
    description: "Rename a widget's title",
    needsWidget: true,
    needsTitle: true,
  },
  {
    name: "theme",
    description: "Change this dashboard's accent theme",
    needsWidget: false,
    needsTitle: false,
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
