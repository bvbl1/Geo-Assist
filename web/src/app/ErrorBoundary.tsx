import { Component, type ReactNode } from "react";
import { AlertOctagon } from "lucide-react";
import { Button, EmptyState } from "@/shared/ui";

/** Catches render errors of one route so the shell and other screens keep working. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  componentDidCatch(error: Error) {
    console.error("[GeoAssist] render error", error);
  }
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <EmptyState
        icon={<AlertOctagon className="size-5 text-danger" />}
        title="Экран не удалось отобразить"
        description={this.state.error.message}
        action={<Button onClick={() => this.setState({ error: null })}>Попробовать снова</Button>}
      />
    );
  }
}
