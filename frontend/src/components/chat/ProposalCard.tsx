import { useState } from "react";
import { useAppState } from "../../context/AppState";
import type { EditProposal } from "../../types/agent";
import { WidgetRenderer } from "../../widgets/WidgetRenderer";
import { Button } from "../ui/button";

type Status = "pending" | "applied" | "discarded";

export function ProposalCard({ proposal }: { proposal: EditProposal }) {
  const { updateWidget } = useAppState();
  const [status, setStatus] = useState<Status>("pending");

  const apply = () => {
    const w = proposal.widget;
    updateWidget(proposal.widget_id, {
      title: w.title,
      type: w.type,
      sql: w.sql,
      recharts_config: w.recharts_config,
      data: w.data,
    });
    setStatus("applied");
  };

  return (
    <div className="mr-6 space-y-2 rounded-lg border border-border bg-card p-3">
      <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
        Proposed edit
      </div>
      {proposal.changes.length > 0 && (
        <ul className="list-disc space-y-0.5 pl-4 text-xs text-foreground">
          {proposal.changes.map((c, i) => (
            <li key={i}>{c}</li>
          ))}
        </ul>
      )}
      <div className="h-48 rounded-md border border-border">
        <WidgetRenderer widget={proposal.widget} data={proposal.widget.data ?? []} />
      </div>
      {status === "pending" ? (
        <div className="flex gap-2">
          <Button type="button" size="sm" onClick={apply} className="flex-1">
            Apply
          </Button>
          <Button
            type="button"
            size="sm"
            variant="secondary"
            onClick={() => setStatus("discarded")}
            className="flex-1"
          >
            Discard
          </Button>
        </div>
      ) : (
        <p className="text-xs text-muted-foreground">
          {status === "applied" ? "Applied to the canvas." : "Discarded."}
        </p>
      )}
    </div>
  );
}
