import { ShieldCheck, UserRound } from "lucide-react";
import { formatDateTime } from "@/shared/lib";
import { useDocumentTitle } from "@/shared/hooks";
import { Badge, Card, CardHeader, PageHeader } from "@/shared/ui";
import { useUpdateProfileMutation } from "../api/auth-api";
import { useSession } from "../hooks/useSession";
import { ProfileForm } from "../components/AuthForms";

export function ProfilePage() {
  useDocumentTitle("Профиль");
  const { user } = useSession();
  const [update, { isLoading, error, isSuccess }] = useUpdateProfileMutation();
  if (!user) return null;
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Профиль" description="Данные аккаунта GeoAssist. Изменения сохраняются через PATCH /api/v1/me." />
      <div className="grid gap-4 md:grid-cols-[260px_1fr]">
        <Card className="p-5">
          <div className="mb-3 grid size-14 place-items-center rounded-full bg-brand-soft text-brand">
            <UserRound className="size-7" />
          </div>
          <p className="font-semibold">{user.display_name}</p>
          <p className="truncate text-sm text-muted">{user.email}</p>
          <div className="mt-3 flex flex-wrap gap-1.5">
            <Badge tone={user.role === "admin" ? "warning" : "brand"}>
              {user.role === "admin" && <ShieldCheck className="size-3" />} {user.role}
            </Badge>
          </div>
          <dl className="mt-4 space-y-1 text-xs text-muted">
            <div className="flex justify-between">
              <dt>Создан</dt>
              <dd>{formatDateTime(user.created_at)}</dd>
            </div>
            <div className="flex justify-between">
              <dt>Обновлён</dt>
              <dd>{formatDateTime(user.updated_at)}</dd>
            </div>
          </dl>
        </Card>
        <Card>
          <CardHeader title="Редактирование" />
          <div className="p-4">
            <ProfileForm
              key={user.updated_at}
              defaultValues={{ display_name: user.display_name, preferred_categories: user.preferred_categories }}
              pending={isLoading}
              error={error}
              saved={isSuccess}
              onSubmit={(v) => update(v as never)}
            />
          </div>
        </Card>
      </div>
    </div>
  );
}
