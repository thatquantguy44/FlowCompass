import { Link, Navigate, Route, Routes, useLocation } from "react-router-dom";
import SourcesUses from "./app/sources-uses/page";
import { AppShell } from "./components/shell/AppShell";
import { SimModeProvider } from "./lib/simMode";

function SxuRoute() {
  const { pathname, search, hash } = useLocation();
  if (pathname === "/sources-uses") return <SourcesUses />;
  // Canonicalize every accepted SXU URL before mounting its hash-initialized page.
  return <Navigate to={{ pathname: "/sources-uses", search, hash }} replace />;
}

function NotFound() {
  return (
    <section className="mx-auto max-w-xl p-6">
      <p className="font-mono text-xs text-term-amber">404 · FLOWCOMPASS</p>
      <h1 className="mt-3 text-lg font-semibold">Page not available</h1>
      <p className="mt-2 text-sm text-term-text-dim">This workbench contains the Sources &amp; Uses module.</p>
      <Link to="/sources-uses" className="term-btn mt-4 inline-flex">Open Sources &amp; Uses</Link>
    </section>
  );
}

export function App() {
  return (
    <SimModeProvider>
      <AppShell>
        <Routes>
          <Route path="/" element={<SxuRoute />} />
          <Route path="/sources-uses" element={<SxuRoute />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </AppShell>
    </SimModeProvider>
  );
}
