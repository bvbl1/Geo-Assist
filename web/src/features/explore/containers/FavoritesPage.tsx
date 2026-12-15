import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Heart, Star } from "lucide-react";
import { PlaceRow } from "@/entities/place";
import { useDocumentTitle } from "@/shared/hooks";
import { formatDateTime } from "@/shared/lib";
import { AsyncBoundary, Button, Card, EmptyState, PageHeader } from "@/shared/ui";
import { useGetFavoritesQuery } from "../api/explore-api";
import { Pager } from "../components/ExploreViews";

export function FavoritesPage() {
  useDocumentTitle("Избранное");
  const navigate = useNavigate();
  const [offset, setOffset] = useState(0);
  const favorites = useGetFavoritesQuery({ offset });
  const items = favorites.data?.data ?? [];
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Избранное" description="Кэш списка инвалидируется тегом Favorite при любом изменении избранного или оценки." />
      <Card className="overflow-hidden">
        <AsyncBoundary
          loading={favorites.isLoading}
          error={favorites.error}
          onRetry={favorites.refetch}
          empty={!items.length}
          emptyState={
            <EmptyState
              icon={<Heart className="size-5" />}
              title="Пока ничего"
              description="Добавляйте места в избранное из каталога или ответов ассистента."
              action={<Button onClick={() => navigate("/explore")}>Открыть каталог</Button>}
            />
          }
        >
          <ul className="divide-y divide-border">
            {items.map((f) => (
              <PlaceRow
                key={f.place.id}
                place={f.place}
                onSelect={(id) => navigate("/places/" + id)}
                trailing={
                  <div className="text-right text-[11px] text-muted">
                    {f.rating && (
                      <span className="mb-0.5 flex items-center justify-end gap-0.5 text-warn">
                        <Star className="size-3 fill-current" /> {f.rating}
                      </span>
                    )}
                    {formatDateTime(f.favorited_at)}
                  </div>
                }
              />
            ))}
          </ul>
          {favorites.data && (
            <Pager
              page={offset / 20 + 1}
              hasMore={favorites.data.pagination.has_more}
              fetching={favorites.isFetching}
              onPage={(p) => setOffset((p - 1) * 20)}
            />
          )}
        </AsyncBoundary>
      </Card>
    </div>
  );
}
