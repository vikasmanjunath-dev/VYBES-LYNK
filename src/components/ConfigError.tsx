/** Shown instead of the app when a REAL production build is missing required configuration (see src/config/releaseCheck.ts). */
export function ConfigError({ problems }: { problems: string[] }) {
  return (
    <main className="mx-auto min-h-dvh max-w-xl px-5 py-10" role="alert">
      <h1 className="text-2xl font-bold">This deployment is not configured</h1>
      <p className="mt-2 text-muted">VYBES LYNK refuses to start with placeholder or missing settings. Whoever deploys it needs to fix:</p>
      <ul className="mt-4 list-disc space-y-1 pl-5 text-sm">
        {problems.map((p) => <li key={p}>{p}</li>)}
      </ul>
    </main>
  );
}
