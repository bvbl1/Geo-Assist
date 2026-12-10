import { Monitor, Moon, Sun } from "lucide-react";
import type { DataMode } from "@/shared/config/env";
import type { DistanceUnits } from "@/shared/lib";
import { Badge, Button, Card, CardHeader, Field, Input, SegmentedControl, Select } from "@/shared/ui";
import type { SettingsState, ThemePreference } from "../model/settings-slice";

/* Presenters: plain props in, callbacks out. The container wires them to the store. */

export function AppearanceSection({
  theme,
  units,
  onTheme,
  onUnits,
}: {
  theme: ThemePreference;
  units: DistanceUnits;
  onTheme: (t: ThemePreference) => void;
  onUnits: (u: DistanceUnits) => void;
}) {
  return (
    <Card>
      <CardHeader title="Внешний вид" description="Тема и единицы измерения применяются сразу во всех модулях." />
      <div className="space-y-4 p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-sm font-medium">Тема</span>
          <SegmentedControl
            label="Тема"
            value={theme}
            onChange={onTheme}
            options={[
              { value: "light", label: <><Sun className="size-3.5" /> Светлая</> },
              { value: "dark", label: <><Moon className="size-3.5" /> Тёмная</> },
              { value: "system", label: <><Monitor className="size-3.5" /> Системная</> },
            ]}
          />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-sm font-medium">Расстояния</span>
          <SegmentedControl
            label="Единицы расстояния"
            value={units}
            onChange={onUnits}
            options={[
              { value: "auto", label: "Авто" },
              { value: "m", label: "Метры" },
              { value: "km", label: "Километры" },
            ]}
          />
        </div>
      </div>
    </Card>
  );
}

const CENTERS: SettingsState["mapCenter"][] = [
  { label: "Байтерек", latitude: 51.1283, longitude: 71.4305 },
  { label: "AITU / EXPO", latitude: 51.0905, longitude: 71.4182 },
  { label: "Левый берег — Хан Шатыр", latitude: 51.1324, longitude: 71.4036 },
  { label: "Правый берег — старый центр", latitude: 51.1694, longitude: 71.4491 },
];

export function MapSection({
  radius,
  center,
  onRadius,
  onCenter,
}: {
  radius: number;
  center: SettingsState["mapCenter"];
  onRadius: (m: number) => void;
  onCenter: (c: SettingsState["mapCenter"]) => void;
}) {
  return (
    <Card>
      <CardHeader title="Карта и поиск" description="Значения по умолчанию для каталога мест." />
      <div className="grid gap-4 p-4 sm:grid-cols-2">
        <Field label="Радиус поиска по умолчанию, м" hint="От 100 до 50 000 м">
          {(p) => (
            <Input
              {...p}
              type="number"
              min={100}
              max={50000}
              step={100}
              defaultValue={radius}
              onBlur={(e) => onRadius(Number(e.target.value) || radius)}
            />
          )}
        </Field>
        <Field label="Центр карты">
          {(p) => (
            <Select
              {...p}
              value={center.label}
              onChange={(e) => onCenter(CENTERS.find((c) => c.label === e.target.value) ?? CENTERS[0]!)}
            >
              {CENTERS.map((c) => (
                <option key={c.label}>{c.label}</option>
              ))}
            </Select>
          )}
        </Field>
      </div>
    </Card>
  );
}

export function DataSourceSection({
  selectedMode,
  activeMode,
  latencyMs,
  errorRate,
  onMode,
  onApply,
  onNetwork,
  onResetData,
}: {
  selectedMode: DataMode;
  activeMode: DataMode;
  latencyMs: number;
  errorRate: number;
  onMode: (m: DataMode) => void;
  onApply: () => void;
  onNetwork: (n: { latencyMs?: number; errorRate?: number }) => void;
  onResetData?: () => void;
}) {
  return (
    <Card>
      <CardHeader
        title="Источник данных"
        description="Mock — всё API эмулируется в браузере (MSW). Live — каталог и вход через Go-бэкенд, исследовательские API остаются mock."
        actions={<Badge tone={activeMode === "live" ? "success" : "info"}>сейчас: {activeMode}</Badge>}
      />
      <div className="space-y-5 p-4">
        <div className="flex flex-wrap items-center gap-3">
          <SegmentedControl
            label="Режим данных"
            value={selectedMode}
            onChange={onMode}
            options={[
              { value: "mock", label: "Mock (без бэкенда)" },
              { value: "live", label: "Live (Go API :8080)" },
            ]}
          />
          {selectedMode !== activeMode && (
            <Button size="sm" onClick={onApply}>
              Применить и перезагрузить
            </Button>
          )}
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={`Задержка mock-API: ${latencyMs} мс`} hint="Чтобы увидеть состояния загрузки">
            {(p) => (
              <input
                {...p}
                type="range"
                min={0}
                max={3000}
                step={50}
                value={latencyMs}
                onChange={(e) => onNetwork({ latencyMs: Number(e.target.value) })}
                className="w-full accent-[var(--brand)]"
              />
            )}
          </Field>
          <Field label={`Доля ошибок mock-API: ${Math.round(errorRate * 100)}%`} hint="Ответ 503 для проверки обработки ошибок">
            {(p) => (
              <input
                {...p}
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={errorRate}
                onChange={(e) => onNetwork({ errorRate: Number(e.target.value) })}
                className="w-full accent-[var(--brand)]"
              />
            )}
          </Field>
        </div>
        {onResetData && (
          <div className="flex items-center justify-between gap-3 rounded-lg bg-surface-2 px-3 py-2">
            <p className="text-xs text-muted">Вернуть демо-данные mock-бэкенда (эксперименты, журнал, избранное) к исходным.</p>
            <Button size="sm" variant="outline" onClick={onResetData}>
              Сбросить данные
            </Button>
          </div>
        )}
      </div>
    </Card>
  );
}
