/** Introduces the app before the first search: where the name comes from and what it is for. */
export function About() {
  return (
    <div className="px-2 text-center" data-testid="about">
      <img src="/favicon.svg" alt="" className="mx-auto size-20" />
      <div className="mt-4 flex items-baseline justify-center gap-2 text-2xl">
        <h1 className="font-bold">Hamartia</h1>
        <span lang="grc" className="text-muted">
          ἁμαρτία
        </span>
      </div>
      <p className="mx-auto mt-2 max-w-sm text-balance text-muted">
        In a Greek tragedy, the mistake that brings the hero down. Every lost game has one. Find
        yours.
      </p>
    </div>
  )
}
