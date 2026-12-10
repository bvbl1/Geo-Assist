import { useState } from "react";
import { Link } from "react-router-dom";
import { Braces, MessageSquare, Map as MapIcon, RotateCcw } from "lucide-react";
import { PlaceRow } from "@/entities/place";
import { useDocumentTitle, useMediaQuery } from "@/shared/hooks";
import { useFormatDistance } from "@/shared/lib";
import { AsyncBoundary, Badge, Button, Card, CardHeader, EmptyState, MapView, SegmentedControl } from "@/shared/ui";
import { useAssistantResults, useChat, useIntentInspector } from "../hooks/useAssistant";
import { Composer, ExamplePrompts, MessageList } from "../components/Chat";
import { IntentInspector } from "../components/IntentInspector";

/* Each container connects one region to the store through a hook; they share no
 * props and communicate only through the assistant slice. */

function ChatContainer() {
  const { turns, status, busy, send, reset } = useChat();
  const { inspect } = useIntentInspector();
  const playDialog = async (messages: string[]) => {
    // Example dialogs are sent one by one, each after the previous answer arrived.
    for (const m of messages) {
      await send(m);
      await new Promise((r) => setTimeout(r, 700));
    }
  };
  return (
    <Card className="flex h-full min-h-[520px] flex-col overflow-hidden">
      <CardHeader
        title="Диалог"
        description="Контекст сохраняется между сообщениями"
        actions={
          <Button variant="ghost" size="sm" onClick={reset} disabled={!turns.length}>
            <RotateCcw className="size-3.5" /> Новый диалог
          </Button>
        }
      />
      {turns.length === 0 ? (
        <div className="flex-1 overflow-y-auto">
          <ExamplePrompts onPick={playDialog} />
        </div>
      ) : (
        <MessageList turns={turns} busy={busy} status={status} onOption={send} onRetry={send} onShowVersion={inspect} />
      )}
      <Composer busy={busy} onSend={send} />
    </Card>
  );
}

function InspectorContainer() {
  const { intent, diff, versions, selectedVersion, isLatest, inspect } = useIntentInspector();
  return (
    <IntentInspector
      intent={intent}
      diff={diff}
      versions={versions}
      selectedVersion={selectedVersion}
      isLatest={isLatest}
      onSelectVersion={inspect}
    />
  );
}

function ResultsContainer() {
  const { query, places, selectedId, select, result } = useAssistantResults();
  const formatDistance = useFormatDistance();
  const { intent } = useIntentInspector();
  const anchor = intent.anchor?.value;
  return (
    <Card className="flex min-h-0 flex-col overflow-hidden">
      <CardHeader
        title="Результат геопоиска"
        description={
          query ? (
            <code className="font-mono text-[11px]">
              GET /places?{new URLSearchParams(Object.entries(query).map(([k, v]) => [k, String(v)])).toString()}
            </code>
          ) : (
            "Появится, когда запрос станет исполнимым"
          )
        }
        actions={query && <Badge tone="brand">{places.length}</Badge>}
      />
      <MapView
        className="h-72 shrink-0"
        center={anchor ?? { latitude: 51.1283, longitude: 71.4305 }}
        anchor={anchor ? { ...anchor, label: anchor.name } : undefined}
        circle={query ? { latitude: query.latitude, longitude: query.longitude, radiusM: query.radius_m } : undefined}
        markers={places.map((p, i) => ({ id: p.id, label: p.name, rank: i + 1, ...p.location }))}
        activeId={selectedId}
        onMarkerClick={select}
        fitKey={JSON.stringify(query)}
      />
      <div className="min-h-0 flex-1 overflow-y-auto border-t border-border">
        {query ? (
          <AsyncBoundary
            loading={result.isLoading}
            error={result.error}
            onRetry={result.refetch}
            empty={!places.length}
            emptyState={<EmptyState title="В этом радиусе ничего нет" description="Попросите расширить радиус: «а в пределах 2 км?»" />}
          >
            <ul className="divide-y divide-border">
              {places.map((p, i) => (
                <PlaceRow
                  key={p.id}
                  place={p}
                  rank={i + 1}
                  active={p.id === selectedId}
                  distance={formatDistance(p.distance_m)}
                  onSelect={(id) => select(id === selectedId ? null : id)}
                  trailing={
                    <Link to={`/places/${p.id}`} className="text-xs font-medium text-brand hover:underline" onClick={(e) => e.stopPropagation()}>
                      Открыть
                    </Link>
                  }
                />
              ))}
            </ul>
          </AsyncBoundary>
        ) : (
          <EmptyState className="py-8" title="Нет выполненного запроса" description="Задайте вопрос в чате." />
        )}
      </div>
    </Card>
  );
}

export function AssistantPage() {
  useDocumentTitle("NL-ассистент");
  const wide = useMediaQuery("(min-width: 1280px)");
  const [tab, setTab] = useState<"chat" | "intent" | "map">("chat");
  if (!wide)
    return (
      <div className="flex h-full flex-col gap-3">
        <SegmentedControl
          label="Раздел ассистента"
          value={tab}
          onChange={setTab}
          options={[
            { value: "chat", label: <><MessageSquare className="size-3.5" /> Чат</> },
            { value: "intent", label: <><Braces className="size-3.5" /> Намерение</> },
            { value: "map", label: <><MapIcon className="size-3.5" /> Карта</> },
          ]}
        />
        <div className={tab === "chat" ? "min-h-0 flex-1" : "hidden"}>
          <ChatContainer />
        </div>
        {tab === "intent" && <InspectorContainer />}
        {tab === "map" && <ResultsContainer />}
      </div>
    );
  return (
    <div className="grid h-full min-h-0 grid-cols-[minmax(380px,1fr)_minmax(460px,1.15fr)] gap-4">
      <ChatContainer />
      <div className="flex min-h-0 flex-col gap-4">
        <InspectorContainer />
        <ResultsContainer />
      </div>
    </div>
  );
}
