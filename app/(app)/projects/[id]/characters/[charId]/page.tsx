import { auth } from '@clerk/nextjs/server'
import { redirect, notFound } from 'next/navigation'
import Link from 'next/link'
import { getCharacterById, getProjectById } from '@/db/queries'
import { CharacterActions } from '@/components/character-actions'

export default async function CharacterDetailPage({
  params,
}: {
  params: Promise<{ id: string; charId: string }>
}) {
  const { userId } = await auth()
  if (!userId) redirect('/sign-in')

  const { id, charId } = await params
  const [project, character] = await Promise.all([
    getProjectById(id, userId),
    getCharacterById(charId, userId),
  ])

  if (!project || !character) notFound()
  if (character.projectId !== project.id) notFound()

  const traits = character.traits as string[]

  return (
    <div>
      <div className="flex items-center gap-2 text-sm text-neutral-500 mb-6">
        <Link href="/projects" className="hover:text-white transition-colors">
          Projects
        </Link>
        <span>/</span>
        <Link
          href={`/projects/${project.id}`}
          className="hover:text-white transition-colors"
        >
          {project.name}
        </Link>
        <span>/</span>
        <span className="text-neutral-300">{character.name}</span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-10">
        <div className="aspect-square rounded-2xl overflow-hidden bg-neutral-800">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={character.imageUrl}
            alt={character.name}
            className="w-full h-full object-cover"
          />
        </div>

        <div className="space-y-6">
          <div>
            <h1 className="text-3xl font-bold text-white">{character.name}</h1>
            <div className="flex flex-wrap gap-2 mt-3">
              {traits.map((t) => (
                <span
                  key={t}
                  className="px-3 py-1 bg-indigo-900/40 border border-indigo-700 text-indigo-300 rounded-full text-sm"
                >
                  {t}
                </span>
              ))}
            </div>
          </div>

          <div className="space-y-1">
            <p className="text-xs text-neutral-500 uppercase tracking-wide">
              Prompt used
            </p>
            <p className="text-sm text-neutral-400 bg-neutral-900 rounded-lg p-3">
              {character.promptUsed}
            </p>
          </div>

          <div className="flex gap-6 text-sm text-neutral-500">
            <div>
              <span className="text-neutral-600 text-xs uppercase tracking-wide block">
                Model
              </span>
              <span className="text-neutral-300">{character.modelUsed}</span>
            </div>
            <div>
              <span className="text-neutral-600 text-xs uppercase tracking-wide block">
                Created
              </span>
              <span className="text-neutral-300">
                {new Date(character.createdAt).toLocaleDateString()}
              </span>
            </div>
          </div>

          <CharacterActions
            charId={character.id}
            projectId={project.id}
            imageUrl={character.imageUrl}
            charName={character.name}
            removeBgEnabled={Boolean(process.env.REMOVE_BG_API_KEY)}
          />
        </div>
      </div>
    </div>
  )
}
