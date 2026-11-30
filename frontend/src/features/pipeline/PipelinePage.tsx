import { Plus } from "lucide-react";
import { useState } from "react";
import type { Stage } from "../../lib/stages";
import { Button } from "../../ui/Button";
import { ModeToggle } from "../../ui/ModeToggle";
import { useDeals } from "../deals/api";
import { DealFormPanel } from "../deals/DealForm";
import { Board } from "./Board";
import { BoardSummary } from "./BoardSummary";
import "./pipeline.css";

/** The deals as cards, one column per stage (spec 2.4 Pipeline, 4.6). */
export function PipelinePage() {
  const deals = useDeals();
  const [adding, setAdding] = useState<{ open: boolean; stage?: Stage }>({ open: false });

  return (
    <div className="pipeline">
      <header className="pipeline__head">
        <h1>Pipeline</h1>
        <BoardSummary deals={deals.data ?? []} />
        <div className="header-actions">
          <Button
            variant="primary"
            icon={<Plus size={16} aria-hidden="true" />}
            onClick={() => setAdding({ open: true })}
          >
            Add deal
          </Button>
          <ModeToggle />
        </div>
      </header>
      {deals.isPending ? (
        <p className="muted loading">Loading the pipeline.</p>
      ) : deals.isError ? (
        <p className="form-error">{deals.error.message}</p>
      ) : (
        <Board deals={deals.data} onAdd={(stage) => setAdding({ open: true, stage })} />
      )}
      <DealFormPanel
        open={adding.open}
        onOpenChange={(open) => setAdding((current) => ({ ...current, open }))}
        defaults={adding.stage ? { stage: adding.stage } : undefined}
      />
    </div>
  );
}
