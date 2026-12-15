import { useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Columns3, Plus, Rows3, Trash2 } from "lucide-react";
import { useDocumentTitle } from "@/shared/hooks";
import { AsyncBoundary, Button, Card, CardHeader, EmptyState, ErrorState, PageHeader, SegmentedControl } from "@/shared/ui";
import {
  useCreateCaseMutation,
  useDeleteCaseMutation,
  useDeleteSuiteMutation,
  useGetCasesQuery,
  useGetRunsQuery,
  useGetSuiteQuery,
  useUpdateCaseMutation,
} from "../api/experiments-api";
import { useSuiteRun } from "../hooks/useSuiteRun";
import { CaseBoard, CaseFormDialog, CaseTable } from "../components/CaseViews";
import { RunPanel, RunsTable, StatusBar } from "../components/SuiteViews";
import type { TestCase } from "../model/types";

export function SuitePage() {
  const { suiteId = "" } = useParams();
  const navigate = useNavigate();
  const suite = useGetSuiteQuery(suiteId);
  const cases = useGetCasesQuery(suiteId);
  const runs = useGetRunsQuery(suiteId);
  useDocumentTitle(suite.data?.name ?? "Набор");
  const run = useSuiteRun(suiteId, suite.data?.name ?? "");
  const [view, setView] = useState<"board" | "table">("board");
  const [editing, setEditing] = useState<TestCase | "new" | null>(null);
  const [createCase, created] = useCreateCaseMutation();
  const [updateCase, updated] = useUpdateCaseMutation();
  const [deleteCase] = useDeleteCaseMutation();
  const [deleteSuite] = useDeleteSuiteMutation();
  const readyCount = useMemo(() => (cases.data ?? []).filter((c) => c.status !== "draft").length, [cases.data]);

  return (
    <div>
      <Link to="/experiments" className="mb-4 inline-flex items-center gap-1 text-sm text-muted hover:text-fg">
        <ArrowLeft className="size-4" /> Все наборы
      </Link>
      <AsyncBoundary loading={suite.isLoading} error={suite.error} onRetry={suite.refetch}>
        {() => (
          <>
            <PageHeader
              eyebrow="Набор экспериментов"
              title={suite.data!.name}
              description={suite.data!.description}
              actions={
                <>
                  <RunPanel active={run.activeHere} canRun={!run.otherRunning && readyCount > 0} readyCount={readyCount} onRun={run.start} onCancel={run.cancel} />
                  {!run.activeHere && (
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label="Удалить набор"
                      onClick={async () => {
                        if (window.confirm(`Удалить набор «${suite.data!.name}» со всеми кейсами и прогонами?`)) {
                          await deleteSuite(suiteId);
                          navigate("/experiments");
                        }
                      }}
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  )}
                </>
              }
            />
            {run.error && <ErrorState error={run.error} className="mx-0 mb-4" />}
            <div className="mb-4 max-w-md">
              <StatusBar counts={suite.data!.statusCounts} />
            </div>
          </>
        )}
      </AsyncBoundary>

      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-semibold">Тест-кейсы</h2>
        <div className="flex items-center gap-2">
          <SegmentedControl
            label="Вид"
            size="sm"
            value={view}
            onChange={setView}
            options={[
              { value: "board", label: <><Columns3 className="size-3.5" /> Доска</> },
              { value: "table", label: <><Rows3 className="size-3.5" /> Таблица</> },
            ]}
          />
          <Button size="sm" onClick={() => setEditing("new")}>
            <Plus className="size-3.5" /> Кейс
          </Button>
        </div>
      </div>
      <AsyncBoundary
        loading={cases.isLoading}
        error={cases.error}
        onRetry={cases.refetch}
        empty={!cases.data?.length}
        emptyState={<Card><EmptyState title="Кейсов пока нет" description="Добавьте диалог и ожидаемый результат." /></Card>}
      >
        {view === "board" ? (
          <CaseBoard
            cases={cases.data ?? []}
            onEdit={setEditing}
            onDelete={(c) => window.confirm(`Удалить кейс «${c.title}»?`) && deleteCase({ id: c.id, suiteId })}
            onMove={(c, status) => updateCase({ id: c.id, suiteId, patch: { status } })}
          />
        ) : (
          <Card className="overflow-hidden">
            <CaseTable cases={cases.data ?? []} onEdit={setEditing} />
          </Card>
        )}
      </AsyncBoundary>

      <Card className="mt-6 overflow-hidden">
        <CardHeader title="История прогонов" description="Каждый прогон сохраняет результат по каждому кейсу" />
        <AsyncBoundary
          loading={runs.isLoading}
          error={runs.error}
          onRetry={runs.refetch}
          empty={!runs.data?.length}
          emptyState={<EmptyState className="py-8" title="Прогонов ещё не было" />}
        >
          <RunsTable runs={runs.data ?? []} />
        </AsyncBoundary>
      </Card>

      {editing && (
        <CaseFormDialog
          open
          initial={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
          pending={created.isLoading || updated.isLoading}
          error={created.error ?? updated.error}
          onSubmit={async (draft) => {
            const res =
              editing === "new"
                ? await createCase({ suiteId, draft })
                : await updateCase({ id: editing.id, suiteId, patch: draft });
            if (!("error" in res)) setEditing(null);
          }}
        />
      )}
    </div>
  );
}
