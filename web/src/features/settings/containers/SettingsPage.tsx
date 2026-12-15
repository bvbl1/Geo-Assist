import { useAppDispatch, useAppSelector } from "@/shared/model/hooks";
import { useServices } from "@/shared/services";
import { useDocumentTitle } from "@/shared/hooks";
import { Button, PageHeader } from "@/shared/ui";
import type { DataMode } from "@/shared/config/env";
import {
  dataModeChanged,
  defaultRadiusChanged,
  mapCenterChanged,
  mockNetworkChanged,
  selectSettings,
  settingsReset,
  themeChanged,
  unitsChanged,
} from "../model/settings-slice";
import type { SettingsDeps } from "../model/listeners";
import { AppearanceSection, DataSourceSection, MapSection } from "../components/SettingsSections";

/** Container: reads the slice, dispatches actions, delegates rendering to presenters. */
export function SettingsPage() {
  useDocumentTitle("Настройки");
  const s = useAppSelector(selectSettings);
  const dispatch = useAppDispatch();
  const { mock, activeDataMode } = useServices<SettingsDeps & { activeDataMode: DataMode }>();

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        title="Настройки"
        description="Хранятся локально в браузере и применяются ко всем модулям через глобальный стейт."
        actions={
          <Button variant="outline" size="sm" onClick={() => dispatch(settingsReset())}>
            По умолчанию
          </Button>
        }
      />
      <div className="space-y-4">
        <AppearanceSection
          theme={s.theme}
          units={s.units}
          onTheme={(t) => dispatch(themeChanged(t))}
          onUnits={(u) => dispatch(unitsChanged(u))}
        />
        <MapSection
          radius={s.defaultRadiusM}
          center={s.mapCenter}
          onRadius={(m) => dispatch(defaultRadiusChanged(m))}
          onCenter={(c) => dispatch(mapCenterChanged(c))}
        />
        <DataSourceSection
          selectedMode={s.dataMode}
          activeMode={activeDataMode}
          latencyMs={s.mockLatencyMs}
          errorRate={s.mockErrorRate}
          onMode={(m) => dispatch(dataModeChanged(m))}
          onApply={() => window.location.reload()}
          onNetwork={(n) => dispatch(mockNetworkChanged(n))}
          onResetData={
            mock
              ? () => {
                  mock.resetData();
                  window.location.reload();
                }
              : undefined
          }
        />
      </div>
    </div>
  );
}
