import { Link, Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { Compass } from "lucide-react";
import type { ReactNode } from "react";
import { safeReturnPath } from "@/shared/lib";
import { useDocumentTitle } from "@/shared/hooks";
import { Card } from "@/shared/ui";
import { useLoginMutation, useRegisterMutation } from "../api/auth-api";
import { useSession } from "../hooks/useSession";
import { LoginForm, RegisterForm } from "../components/AuthForms";

function AuthLayout({ title, subtitle, children, footer }: { title: string; subtitle: string; children: ReactNode; footer: ReactNode }) {
  return (
    <div className="grid min-h-[calc(100dvh-4rem)] place-items-center px-4 py-10">
      <div className="w-full max-w-sm">
        <div className="mb-6 text-center">
          <span className="mx-auto mb-3 grid size-11 place-items-center rounded-xl bg-brand text-brand-fg">
            <Compass className="size-6" />
          </span>
          <h1 className="text-xl font-semibold">{title}</h1>
          <p className="mt-1 text-sm text-muted">{subtitle}</p>
        </div>
        <Card className="p-5">{children}</Card>
        <p className="mt-4 text-center text-sm text-muted">{footer}</p>
      </div>
    </div>
  );
}

export function LoginPage() {
  useDocumentTitle("Вход");
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { status } = useSession();
  const [login, { isLoading, error }] = useLoginMutation();
  const returnTo = safeReturnPath(params.get("returnTo"));
  if (status === "authenticated") return <Navigate to={returnTo} replace />;
  return (
    <AuthLayout
      title="Вход в GeoAssist Console"
      subtitle="Демо: student01@geoassist.local / Student-demo-2026!"
      footer={
        <>
          Нет аккаунта? <Link className="font-medium text-brand" to="/register">Зарегистрироваться</Link>
        </>
      }
    >
      <LoginForm
        pending={isLoading}
        error={error}
        defaultValues={{ email: "student01@geoassist.local" }}
        onSubmit={async (v) => {
          const res = await login(v);
          if (!("error" in res)) navigate(returnTo, { replace: true });
        }}
      />
    </AuthLayout>
  );
}

export function RegisterPage() {
  useDocumentTitle("Регистрация");
  const navigate = useNavigate();
  const [register, { isLoading, error }] = useRegisterMutation();
  return (
    <AuthLayout
      title="Регистрация"
      subtitle="После регистрации войдите с новым паролем"
      footer={
        <>
          Уже есть аккаунт? <Link className="font-medium text-brand" to="/login">Войти</Link>
        </>
      }
    >
      <RegisterForm
        pending={isLoading}
        error={error}
        onSubmit={async (v) => {
          const res = await register(v as never);
          if (!("error" in res)) navigate("/login", { replace: true });
        }}
      />
    </AuthLayout>
  );
}
