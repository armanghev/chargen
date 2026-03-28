'use client'

export function ProjectGalleryEmpty({ projectId }: { projectId: string }) {
  function scrollToComposer() {
    document
      .getElementById('project-generation-composer')
      ?.scrollIntoView({ behavior: 'smooth', block: 'end' })
    window.requestAnimationFrame(() => {
      document.getElementById('project-generation-prompt')?.focus()
    })
  }

  return (
    <div
      className="mx-auto max-w-lg rounded-xl border border-border bg-card/80 px-8 py-14 text-center shadow-sm"
      data-project-id={projectId}
    >
      <h2 className="font-serif text-xl font-semibold text-foreground">
        No characters yet
      </h2>
      <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
        Generate a character to save it to this project. Everything you create
        shows up here in your gallery.
      </p>
      <button
        type="button"
        onClick={scrollToComposer}
        className="mt-8 inline-flex px-4 py-2 bg-primary hover:bg-primary/90 text-primary-foreground rounded-lg text-sm font-medium transition-colors"
      >
        Generate your first character
      </button>
    </div>
  )
}
