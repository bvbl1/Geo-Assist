import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { CATEGORY_LABELS, cn } from "@/shared/lib";
import { CATEGORY_CODES } from "@/shared/api";
import { Button, ErrorState, Field, Input } from "@/shared/ui";
import {
  loginSchema,
  profileSchema,
  registerSchema,
  type LoginValues,
  type ProfileValues,
  type RegisterValues,
} from "../model/schemas";

/* Presenters. Validation is declared in zod schemas; submission and server errors
 * come from the container via props. */

export function LoginForm({
  onSubmit,
  pending,
  error,
  defaultValues,
}: {
  onSubmit: (v: LoginValues) => void;
  pending: boolean;
  error?: unknown;
  defaultValues?: Partial<LoginValues>;
}) {
  const { register, handleSubmit, formState } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues,
  });
  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
      {Boolean(error) && <ErrorState error={error} compact />}
      <Field label="Email" error={formState.errors.email?.message}>
        {(p) => <Input {...p} type="email" autoComplete="email" {...register("email")} />}
      </Field>
      <Field label="Пароль" error={formState.errors.password?.message}>
        {(p) => <Input {...p} type="password" autoComplete="current-password" {...register("password")} />}
      </Field>
      <Button type="submit" className="w-full justify-center" loading={pending}>
        Войти
      </Button>
    </form>
  );
}

function CategoryPicker({ value, onChange }: { value: string[]; onChange: (v: string[]) => void }) {
  return (
    <div className="flex flex-wrap gap-1.5" role="group" aria-label="Любимые категории">
      {CATEGORY_CODES.map((c) => {
        const on = value.includes(c);
        return (
          <button
            key={c}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(on ? value.filter((x) => x !== c) : [...value, c])}
            className={cn(
              "rounded-full border px-3 py-1 text-xs font-medium transition",
              on ? "border-brand bg-brand-soft text-brand" : "border-border text-muted hover:text-fg",
            )}
          >
            {CATEGORY_LABELS[c]}
          </button>
        );
      })}
    </div>
  );
}

export function RegisterForm({
  onSubmit,
  pending,
  error,
}: {
  onSubmit: (v: RegisterValues) => void;
  pending: boolean;
  error?: unknown;
}) {
  const { register, handleSubmit, formState, watch, setValue } = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: { preferred_categories: [] },
  });
  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
      {Boolean(error) && <ErrorState error={error} compact />}
      <Field label="Имя" error={formState.errors.display_name?.message}>
        {(p) => <Input {...p} autoComplete="name" {...register("display_name")} />}
      </Field>
      <Field label="Email" error={formState.errors.email?.message}>
        {(p) => <Input {...p} type="email" autoComplete="email" {...register("email")} />}
      </Field>
      <Field label="Пароль" error={formState.errors.password?.message} hint="От 12 символов">
        {(p) => <Input {...p} type="password" autoComplete="new-password" {...register("password")} />}
      </Field>
      <div className="space-y-1.5">
        <span className="block text-xs font-medium text-muted">Что вам интересно (необязательно)</span>
        <CategoryPicker
          value={watch("preferred_categories")}
          onChange={(v) => setValue("preferred_categories", v, { shouldValidate: true })}
        />
      </div>
      <Button type="submit" className="w-full justify-center" loading={pending}>
        Создать аккаунт
      </Button>
    </form>
  );
}

export function ProfileForm({
  defaultValues,
  onSubmit,
  pending,
  error,
  saved,
}: {
  defaultValues: ProfileValues;
  onSubmit: (v: ProfileValues) => void;
  pending: boolean;
  error?: unknown;
  saved?: boolean;
}) {
  const { register, handleSubmit, formState, watch, setValue } = useForm<ProfileValues>({
    resolver: zodResolver(profileSchema),
    defaultValues,
  });
  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
      {Boolean(error) && <ErrorState error={error} compact />}
      <Field label="Отображаемое имя" error={formState.errors.display_name?.message}>
        {(p) => <Input {...p} {...register("display_name")} />}
      </Field>
      <div className="space-y-1.5">
        <span className="block text-xs font-medium text-muted">Любимые категории</span>
        <CategoryPicker
          value={watch("preferred_categories")}
          onChange={(v) => setValue("preferred_categories", v, { shouldDirty: true })}
        />
      </div>
      <div className="flex items-center gap-3">
        <Button type="submit" loading={pending} disabled={!formState.isDirty}>
          Сохранить
        </Button>
        {saved && !formState.isDirty && <span className="text-xs text-success">Сохранено</span>}
      </div>
    </form>
  );
}
