import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { FlaskConical, Plus } from "lucide-react";
import { useDocumentTitle } from "@/shared/hooks";
import { AsyncBoundary, Button, EmptyState, PageHeader, Skeleton } from "@/shared/ui";
import { useCreateSuiteMutation, useGetSuitesQuery } from "../api/experiments-api";
import { SuiteCard, SuiteFormDialog } from "../components/SuiteViews";

export function ExperimentsPage() {
  useDocumentTitle("Эксперименты");
  const navigate = useNavigate();
  const suites = useGetSuitesQuery();
  const [creating, setCreating] = useState(false);
  const [createSuite, create] = useCreateSuiteMutation();
  return (
    <div>
      <PageHeader
        eyebrow="Управление экспериментами"
        title="Наборы тест-кейсов"
        description="Набор — проект, кейс — задача со статусом (черновик → готов → пройден/провален), прогон — выполнение набора через NL-интерпретатор с автоматической оценкой."
        actions={
          <Button onClick={() => setCreating(true)}>
            <Plus className="size-4" /> Новый набор
          </Button>
        }
      />
      <AsyncBoundary
        loading={suites.isLoading}
        error={suites.error}
        onRetry={suites.refetch}
        empty={!suites.data?.length}
        skeleton={
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {[0, 1, 2].map((i) => <Skeleton key={i} className="h-44 rounded-xl" />)}
          </div>
        }
        emptyState={<EmptyState icon={<FlaskConical className="size-5" />} title="Наборов нет" description="Создайте первый набор тест-кейсов." />}
      >
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {suites.data?.map((s) => <SuiteCard key={s.id} suite={s} />)}
        </div>
      </AsyncBoundary>
      {creating && (
        <SuiteFormDialog
          open
          onClose={() => setCreating(false)}
          pending={create.isLoading}
          error={create.error}
          onSubmit={async (v) => {
            const res = await createSuite(v);
            if ("data" in res && res.data) navigate(`/experiments/${res.data.id}`);
          }}
        />
      )}
    </div>
  );
}
