import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { List, Map as MapIcon, SearchX } from "lucide-react";
import { useGetCategoriesQuery, useSearchPlacesQuery } from "@/entities/place";
import { useDocumentTitle, useMediaQuery } from "@/shared/hooks";
import { pluralRu, useFormatDistance } from "@/shared/lib";
import { AsyncBoundary, Card, EmptyState, MapView, PageHeader, SegmentedControl, Spinner } from "@/shared/ui";
import { useExploreFilters } from "../hooks/useExploreFilters";
import { FiltersPanel, Pager, ResultsList } from "../components/ExploreViews";

/** Container: URL filters → RTK Query → presenters (filters, list, map). */
export function ExplorePage() {
  useDocumentTitle("Каталог мест");
  const navigate = useNavigate();
  const formatDistance = useFormatDistance();
  const { filters, query, update, reset } = useExploreFilters();
  const categories = useGetCategoriesQuery();
  const places = useSearchPlacesQuery(query);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [mobileView, setMobileView] = useState<"list" | "map">("list");
  const wide = useMediaQuery("(min-width: 1024px)");
  const items = useMemo(() => places.data?.data ?? [], [places.data]);
  const markers = useMemo(
    () => items.map((p) => ({ id: p.id, label: p.name, ...p.location })),
    [items],
  );

  const map = (
    <MapView
      className="h-[420px] lg:h-full"
      center={{ latitude: filters.latitude, longitude: filters.longitude }}
      markers={markers}
      activeId={activeId}
      circle={filters.geo ? { latitude: filters.latitude, longitude: filters.longitude, radiusM: filters.radius } : undefined}
      onMarkerClick={(id) => navigate("/places/" + id)}
      onMapClick={(p) => filters.geo && update({ latitude: p.latitude, longitude: p.longitude })}
      fitKey={JSON.stringify(query)}
    />
  );

  return (
    <div className="flex h-full flex-col">
      <PageHeader
        eyebrow="Каталог"
        title="Места Астаны"
        description="Поиск по каталогу GeoAssist: начало названия, категория, теги и геофильтр по радиусу. Фильтры хранятся в URL."
        actions={
          !wide && (
            <SegmentedControl
              label="Вид"
              size="sm"
              value={mobileView}
              onChange={setMobileView}
              options={[
                { value: "list", label: <><List className="size-3.5" /> Список</> },
                { value: "map", label: <><MapIcon className="size-3.5" /> Карта</> },
              ]}
            />
          )
        }
      />
      <div className="grid min-h-0 flex-1 gap-4 lg:grid-cols-[minmax(380px,460px)_1fr]">
        <Card className={"flex min-h-0 flex-col overflow-hidden " + (!wide && mobileView === "map" ? "hidden" : "")}>
          <FiltersPanel filters={filters} categories={categories.data ?? []} onChange={update} onReset={reset} />
          <div className="flex items-center justify-between border-y border-border bg-surface-2/60 px-4 py-2 text-xs text-muted">
            <span>
              {places.data
                ? `${items.length} ${pluralRu(items.length, ["место", "места", "мест"])} на странице`
                : "Загрузка…"}
            </span>
            {places.isFetching && !places.isLoading && <Spinner className="size-3.5" />}
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto" onMouseLeave={() => setActiveId(null)}>
            <AsyncBoundary
              loading={places.isLoading}
              error={places.error}
              onRetry={places.refetch}
              empty={!items.length}
              emptyState={
                <EmptyState icon={<SearchX className="size-5" />} title="Ничего не найдено" description="Измените фильтры или увеличьте радиус." />
              }
            >
              <ResultsList
                places={items}
                activeId={activeId}
                formatDistance={formatDistance}
                onSelect={(id) => navigate("/places/" + id)}
              />
            </AsyncBoundary>
          </div>
          {places.data && (
            <Pager
              page={filters.page}
              hasMore={places.data.pagination.has_more}
              fetching={places.isFetching}
              onPage={(page) => update({ page }, { resetPage: false })}
            />
          )}
        </Card>
        {(wide || mobileView === "map") && <Card className="min-h-[420px] overflow-hidden">{map}</Card>}
      </div>
    </div>
  );
}
