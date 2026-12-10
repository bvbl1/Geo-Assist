import { Badge } from "@/shared/ui";
import { SOURCE_LABELS } from "../model/describe";
import type { ConstraintSource } from "../model/types";

const TONE = {
  current: "brand",
  dialog: "info",
  clarification: "warning",
  default: "neutral",
} as const;

/** Shows where a constraint came from: this message, dialog context, clarification or default. */
export function SourceBadge({ source }: { source: ConstraintSource }) {
  return (
    <Badge tone={TONE[source]} title={`Источник условия: ${SOURCE_LABELS[source]}`}>
      {SOURCE_LABELS[source]}
    </Badge>
  );
}
