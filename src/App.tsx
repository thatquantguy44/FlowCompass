import SourcesUses from "./app/sources-uses/page";
import { SimModeProvider } from "./lib/simMode";

export function App() {
  return (
    <SimModeProvider>
      <main className="min-h-screen bg-term-bg">
        <SourcesUses />
      </main>
    </SimModeProvider>
  );
}
