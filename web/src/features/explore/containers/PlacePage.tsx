import { Link, useParams } from "react-router-dom";
import { skipToken } from "@reduxjs/toolkit/query";
import { ArrowLeft, MapPin } from "lucide-react";
import { CategoryIcon, useGetPlaceQuery } from "@/entities/place";
import { useDocumentTitle } from "@/shared/hooks";
import { CATEGORY_LABELS, formatDateTime, useViewer } from "@/shared/lib";
import { AsyncBoundary, Badge, Card, CardHeader, ErrorState, MapView, Skeleton } from "@/shared/ui";
import { useGetPlaceStateQuery, useSetFavoriteMutation, useSetRatingMutation } from "../api/explore-api";
import { FavoriteButton, RatingStars } from "../components/ExploreViews";

function PlaceActions({ id }: { id: string }) {
  const { signedIn } = useViewer();
  const state = useGetPlaceStateQuery(signedIn ? id : skipToken);
  const [setFavorite, fav] = useSetFavoriteMutation();
  const [setRating, rating] = useSetRatingMutation();
  if (!signedIn)
    return (
      <p className="text-sm text-muted">
        <Link className="font-medium text-brand" to={`/login?returnTo=/places/${id}`}>Войдите</Link>, чтобы добавить место в избранное и оценить его.
      </p>
    );
  if (state.isLoading) return <Skeleton className="h-10 w-64" />;
  if (state.error) return <ErrorState compact error={state.error} onRetry={state.refetch} />;
  return (
    <div className="flex flex-wrap items-center gap-4">
      <FavoriteButton
        active={Boolean(state.data?.favorite)}
        pending={fav.isLoading}
        onToggle={() => setFavorite({ id, value: !state.data?.favorite })}
      />
      <RatingStars value={state.data?.rating ?? null} disabled={rating.isLoading} onRate={(v) => setRating({ id, rating: v })} />
      {(fav.error || rating.error) && <ErrorState compact error={fav.error ?? rating.error} />}
    </div>
  );
}

export function PlacePage() {
  const { id = "" } = useParams();
  const place = useGetPlaceQuery(id);
  useDocumentTitle(place.data?.name ?? "Место");
  return (
    <div className="mx-auto max-w-5xl">
      <Link to="/explore" className="mb-4 inline-flex items-center gap-1 text-sm text-muted hover:text-fg">
        <ArrowLeft className="size-4" /> К каталогу
      </Link>
      <AsyncBoundary loading={place.isLoading} error={place.error} onRetry={place.refetch}>
        {() => {
          const p = place.data!;
          return (
            <div className="grid gap-4 lg:grid-cols-[1fr_380px]">
              <Card>
                <div className="flex items-start gap-4 p-5">
                  <CategoryIcon category={p.category} className="size-12" />
                  <div className="min-w-0">
                    <h1 className="text-xl font-semibold">{p.name}</h1>
                    <p className="mt-1 flex items-center gap-1 text-sm text-muted">
                      <MapPin className="size-3.5" /> {p.address}
                    </p>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      <Badge tone="brand">{CATEGORY_LABELS[p.category]}</Badge>
                      {p.tags.map((t) => (
                        <Badge key={t}>#{t}</Badge>
                      ))}
                    </div>
                  </div>
                </div>
                <div className="border-t border-border p-5">
                  <p className="text-sm leading-relaxed">{p.description}</p>
                  <dl className="mt-4 grid grid-cols-2 gap-2 text-xs text-muted sm:grid-cols-4">
                    <div><dt>Широта</dt><dd className="font-mono text-fg">{p.location.latitude.toFixed(5)}</dd></div>
                    <div><dt>Долгота</dt><dd className="font-mono text-fg">{p.location.longitude.toFixed(5)}</dd></div>
                    <div><dt>Версия</dt><dd className="text-fg">{p.version}</dd></div>
                    <div><dt>Обновлено</dt><dd className="text-fg">{formatDateTime(p.updated_at)}</dd></div>
                  </dl>
                </div>
                <div className="border-t border-border p-5">
                  <PlaceActions id={p.id} />
                </div>
              </Card>
              <Card className="overflow-hidden">
                <CardHeader title="На карте" />
                <MapView className="h-80" center={p.location} markers={[{ id: p.id, label: p.name, ...p.location }]} activeId={p.id} />
              </Card>
            </div>
          );
        }}
      </AsyncBoundary>
    </div>
  );
}
