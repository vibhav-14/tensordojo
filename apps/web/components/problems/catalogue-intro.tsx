export function CatalogueIntro() {
  return (
    <header className="flex flex-col gap-2">
      <h1 className="text-4xl font-extrabold tracking-[-0.03em] sm:text-5xl">Problems</h1>
      <p className="max-w-[60ch] text-lg text-pretty text-fg-muted">
        Pick a topic, then a problem. You write the code, and the judge runs it against test cases
        you can see and ones you cannot.
      </p>
    </header>
  );
}
