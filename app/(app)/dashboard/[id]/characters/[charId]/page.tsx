import { auth } from '@clerk/nextjs/server'
import { redirect, notFound } from 'next/navigation'
import { getCharacterById, getCharacterFamily, getProjectById } from '@/db/queries'
import { CharacterFamilyGallery } from '@/components/character-family-gallery'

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

  const family = await getCharacterFamily(charId, project.id, userId)
  if (family.length === 0) notFound()

  const members = family.map((c) => ({
    id: c.id,
    name: c.name,
    traits: c.traits as string[],
    promptUsed: c.promptUsed,
    modelUsed: c.modelUsed,
    imageUrl: c.imageUrl,
    createdAt: c.createdAt.toISOString(),
    parentCharacterId: c.parentCharacterId,
    styleKey: c.styleKey,
  }))

  return (
    <CharacterFamilyGallery
      projectId={project.id}
      projectName={project.name}
      members={members}
      initialSelectedId={charId}
      removeBgEnabled={Boolean(process.env.REMOVE_BG_API_KEY)}
    />
  )
}
