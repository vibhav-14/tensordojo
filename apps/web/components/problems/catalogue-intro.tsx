export function CatalogueIntro() {
  return (
    <header className="flex flex-col gap-2">
      <h1 className="text-3xl font-semibold tracking-tight">Problems</h1>
      <p className="max-w-2xl text-pretty text-fg-muted">
        Each problem is one function from the maths behind machine learning. Pick one, write it with
        NumPy, and the judge runs it against test cases you can see and ones you cannot.
      </p>
    </header>
  );
}
