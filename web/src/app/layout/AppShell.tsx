import { useState, type ReactNode } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import {
  BarChart3,
  Bell,
  Compass,
  FlaskConical,
  Heart,
  LogIn,
  LogOut,
  MapPin,
  Menu,
  MessageSquareText,
  ScrollText,
  Settings,
  UserRound,
  X,
} from "lucide-react";
import { cn } from "@/shared/lib";
import { useServices } from "@/shared/services";
import { Badge, Button, PerfHud } from "@/shared/ui";
import { useLogoutMutation, useSession } from "@/features/auth";
import { NotificationCenter, Toaster } from "@/features/notifications";
import { RunIndicator } from "@/features/experiments";
import type { Services } from "../composition";

const NAV = [
  {
    group: "Исследование",
    items: [
      { to: "/dashboard", label: "Аналитика", icon: BarChart3 },
      { to: "/assistant", label: "NL-ассистент", icon: MessageSquareText },
      { to: "/experiments", label: "Эксперименты", icon: FlaskConical },
      { to: "/query-log", label: "Журнал запросов", icon: ScrollText },
    ],
  },
  {
    group: "Каталог",
    items: [
      { to: "/explore", label: "Места", icon: MapPin },
      { to: "/favorites", label: "Избранное", icon: Heart },
    ],
  },
  {
    group: "Аккаунт",
    items: [
      { to: "/notifications", label: "Уведомления", icon: Bell },
      { to: "/settings", label: "Настройки", icon: Settings },
    ],
  },
];

const MOBILE_NAV = [NAV[0]!.items[0]!, NAV[0]!.items[1]!, NAV[0]!.items[2]!, NAV[1]!.items[0]!, NAV[2]!.items[1]!];

function Brand() {
  return (
    <Link to="/dashboard" className="flex items-center gap-2.5" aria-label="GeoAssist Console — главная">
      <span className="grid size-8 place-items-center rounded-lg bg-brand text-brand-fg">
        <Compass className="size-[18px]" />
      </span>
      <span className="leading-tight">
        <span className="block text-sm font-semibold">GeoAssist</span>
        <span className="block text-[10px] font-medium tracking-wider text-muted uppercase">Research console</span>
      </span>
    </Link>
  );
}

function SideNav({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <nav aria-label="Основная навигация" className="space-y-5">
      {NAV.map((g) => (
        <div key={g.group}>
          <p className="mb-1.5 px-3 text-[11px] font-semibold tracking-wide text-muted uppercase">{g.group}</p>
          <ul className="space-y-0.5">
            {g.items.map(({ to, label, icon: Icon }) => (
              <li key={to}>
                <NavLink
                  to={to}
                  onClick={onNavigate}
                  className={({ isActive }) =>
                    cn(
                      "flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition",
                      isActive ? "bg-brand-soft text-brand" : "text-muted hover:bg-surface-2 hover:text-fg",
                    )
                  }
                >
                  <Icon className="size-4" /> {label}
                </NavLink>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  );
}

function UserMenu() {
  const { user, status } = useSession();
  const [logout, { isLoading }] = useLogoutMutation();
  const location = useLocation();
  if (status === "unknown") return <span className="h-9 w-24 animate-pulse rounded-lg bg-surface-2" />;
  if (!user)
    return (
      <Link to={"/login?returnTo=" + encodeURIComponent(location.pathname + location.search)}>
        <Button size="sm">
          <LogIn className="size-4" /> Войти
        </Button>
      </Link>
    );
  return (
    <div className="flex items-center gap-1">
      <NavLink
        to="/profile"
        className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm hover:bg-surface-2"
        title={user.email}
      >
        <span className="grid size-7 place-items-center rounded-full bg-brand-soft text-brand">
          <UserRound className="size-4" />
        </span>
        <span className="hidden max-w-36 truncate font-medium md:inline">{user.display_name}</span>
      </NavLink>
      <Button variant="ghost" size="icon" aria-label="Выйти" title="Выйти" loading={isLoading} onClick={() => logout()}>
        {!isLoading && <LogOut className="size-4" />}
      </Button>
    </div>
  );
}

/** Application shell: sidebar, top bar (run progress, notifications, user), mobile nav. */
export function AppShell({ children }: { children: ReactNode }) {
  const [drawer, setDrawer] = useState(false);
  const { activeDataMode } = useServices<Services>();
  const location = useLocation();
  const bare = location.pathname === "/login" || location.pathname === "/register";
  return (
    <div className="min-h-dvh bg-bg text-fg">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[2000] focus:rounded-md focus:bg-surface focus:px-3 focus:py-2">
        К содержимому
      </a>
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 flex-col border-r border-border bg-surface px-3 py-4 lg:flex">
        <div className="mb-6 px-2">
          <Brand />
        </div>
        <SideNav />
        <div className="mt-auto rounded-lg bg-surface-2 px-3 py-2 text-[11px] leading-relaxed text-muted">
          Прототип к диссертации «Перевод NL-запросов в геопространственные запросы в мессенджере».
        </div>
      </aside>

      {drawer && (
        <div className="fixed inset-0 z-[1100] lg:hidden" role="dialog" aria-modal="true" aria-label="Меню">
          <div className="absolute inset-0 bg-black/40" onClick={() => setDrawer(false)} />
          <div className="absolute inset-y-0 left-0 w-72 bg-surface px-3 py-4 shadow-xl">
            <div className="mb-6 flex items-center justify-between px-2">
              <Brand />
              <Button variant="ghost" size="icon" aria-label="Закрыть меню" onClick={() => setDrawer(false)}>
                <X className="size-4" />
              </Button>
            </div>
            <SideNav onNavigate={() => setDrawer(false)} />
          </div>
        </div>
      )}

      <div className="lg:pl-60">
        <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-border bg-surface/85 px-4 backdrop-blur lg:px-6">
          <Button variant="ghost" size="icon" className="lg:hidden" aria-label="Открыть меню" onClick={() => setDrawer(true)}>
            <Menu className="size-5" />
          </Button>
          <div className="lg:hidden">
            <Brand />
          </div>
          <div className="ml-auto flex items-center gap-2">
            <Badge tone={activeDataMode === "live" ? "success" : "info"} title="Источник данных (меняется в настройках)">
              {activeDataMode === "live" ? "live API" : "mock API"}
            </Badge>
            <RunIndicator />
            <NotificationCenter />
            <UserMenu />
          </div>
        </header>
        <main id="main" className={cn("px-4 py-5 pb-24 lg:px-6 lg:pb-8", !bare && "h-[calc(100dvh-3.5rem)] overflow-y-auto")}>
          {children}
        </main>
      </div>

      <nav aria-label="Нижняя навигация" className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-border bg-surface lg:hidden">
        {MOBILE_NAV.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) => cn("flex flex-col items-center gap-0.5 py-2 text-[10px] font-medium", isActive ? "text-brand" : "text-muted")}
          >
            <Icon className="size-5" />
            {label}
          </NavLink>
        ))}
      </nav>
      <Toaster />
      <PerfHud />
    </div>
  );
}
