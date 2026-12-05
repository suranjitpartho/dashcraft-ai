import { useState } from "react";
import * as api from "../../api/client";
import { useAppState } from "../../context/AppState";
import { filtersToQuery } from "../../lib/filterQuery";
import { seriesOf, xAxisKeyOf } from "../../lib/charts/config";
import type { WidgetSpec } from "../../types/widget";
import { Banner } from "../ui/banner";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Label } from "../ui/label";
import { Textarea } from "../ui/textarea";

export function WidgetForm({
  widget,
  onSave,
  onClose,
}: {
  widget: WidgetSpec;
  onSave: (id: string, patch: Partial<WidgetSpec>) => void;
  onClose: () => void;
}) {
  const { activeConnectionId, filters } = useAppState();
  const [title, setTitle] = useState(widget.title);
  const [sql, setSql] = useState(widget.sql ?? "");
  const [caption, setCaption] = useState(widget.recharts_config.caption ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const mapping = [
    `X-axis: ${xAxisKeyOf(widget) || "—"}`,
    `Series: ${seriesOf(widget).map((s) => s.dataKey).join(", ") || "—"}`,
  ].join(" · ");

  const save = async () => {
    const nextTitle = title.trim() || widget.title;
    const sqlChanged = sql.trim() !== (widget.sql ?? "").trim();
    const patch: Partial<WidgetSpec> = {
      title: nextTitle,
      sql,
      recharts_config: {
        ...widget.recharts_config,
        title: nextTitle,
        caption: caption.trim() || undefined,
      },
    };

    if (sqlChanged && activeConnectionId !== null) {
      setSaving(true);
      setError(null);
      try {
        const active = filtersToQuery(filters);
        const res =
          active.length > 0
            ? await api.runQueryFiltered(activeConnectionId, sql, active)
            : await api.runQuery(activeConnectionId, sql);
        patch.data = res.rows;
      } catch (err) {
        setSaving(false);
        setError(`The new SQL failed: ${String(err)}`);
        return;
      }
    }

    onSave(widget.id, patch);
    onClose();
  };

  return (
    <div className="space-y-3">
      <div>
        <Label>Title</Label>
        <Input value={title} onChange={(e) => setTitle(e.target.value)} />
      </div>

      <div>
        <Label>Chart type</Label>
        <p className="pt-1 text-sm text-muted-foreground">
          {widget.type}. To change the type, mention the chart with{" "}
          <span className="font-semibold text-primary">@</span> in chat.
        </p>
      </div>

      <div>
        <Label>Mapping</Label>
        <p className="pt-1 text-xs text-muted-foreground">{mapping}</p>
      </div>

      {widget.type === "stat" && (
        <div>
          <Label>Caption</Label>
          <Input
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
            placeholder="e.g. patients in 2025"
          />
        </div>
      )}

      <div>
        <Label>SQL</Label>
        <Textarea value={sql} onChange={(e) => setSql(e.target.value)} rows={5} className="font-mono" />
        <p className="pt-1 text-xs text-muted-foreground">Saving re-runs the query and updates the chart.</p>
      </div>

      {error && <Banner variant="error">{error}</Banner>}

      <div className="flex gap-2 pt-2">
        <Button type="button" onClick={save} disabled={saving} className="flex-1">
          {saving ? "Running…" : "Save"}
        </Button>
        <Button type="button" variant="secondary" onClick={onClose} disabled={saving}>
          Cancel
        </Button>
      </div>
    </div>
  );
}
