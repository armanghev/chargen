import {
  pgTable,
  text,
  timestamp,
  jsonb,
  uuid,
  boolean,
  primaryKey,
  type AnyPgColumn,
} from 'drizzle-orm/pg-core'
import { relations } from 'drizzle-orm'

export const users = pgTable('users', {
  id: text('id').primaryKey(), // Clerk user ID
  email: text('email').notNull(),
  createdAt: timestamp('created_at').notNull().defaultNow(),
})

export const projects = pgTable('projects', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: text('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  name: text('name').notNull(),
  description: text('description'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
})

export const characters = pgTable('characters', {
  id: uuid('id').primaryKey().defaultRandom(),
  projectId: uuid('project_id')
    .notNull()
    .references(() => projects.id, { onDelete: 'cascade' }),
  userId: text('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  /** When set, this row is a variant derived from the parent character image. */
  parentCharacterId: uuid('parent_character_id').references(
    (): AnyPgColumn => characters.id,
    { onDelete: 'cascade' }
  ),
  name: text('name').notNull(),
  traits: jsonb('traits').$type<string[]>().notNull().default([]),
  promptUsed: text('prompt_used').notNull(),
  /** Generation style preset id from `lib/character-styles` (e.g. digital, anime). */
  styleKey: text('style_key'),
  modelUsed: text('model_used').notNull(),
  imageUrl: text('image_url').notNull(),
  r2Key: text('r2_key').notNull(),
  createdAt: timestamp('created_at').notNull().defaultNow(),
})

export const projectsRelations = relations(projects, ({ one, many }) => ({
  user: one(users, { fields: [projects.userId], references: [users.id] }),
  characters: many(characters),
}))

export const charactersRelations = relations(characters, ({ one, many }) => ({
  project: one(projects, { fields: [characters.projectId], references: [projects.id] }),
  user: one(users, { fields: [characters.userId], references: [users.id] }),
  parent: one(characters, {
    fields: [characters.parentCharacterId],
    references: [characters.id],
    relationName: 'characterVariants',
  }),
  variants: many(characters, { relationName: 'characterVariants' }),
}))

export const userApiKeys = pgTable('user_api_keys', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: text('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  name: text('name'),
  tokenHash: text('token_hash').notNull().unique(),
  prefix: text('prefix').notNull(),
  scopeAllProjects: boolean('scope_all_projects').notNull(),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  lastUsedAt: timestamp('last_used_at'),
})

export const userApiKeyProjects = pgTable(
  'user_api_key_projects',
  {
    apiKeyId: uuid('api_key_id')
      .notNull()
      .references(() => userApiKeys.id, { onDelete: 'cascade' }),
    projectId: uuid('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
  },
  (table) => [primaryKey({ columns: [table.apiKeyId, table.projectId] })]
)

export const userApiKeysRelations = relations(userApiKeys, ({ one, many }) => ({
  user: one(users, { fields: [userApiKeys.userId], references: [users.id] }),
  projects: many(userApiKeyProjects),
}))

export const userApiKeyProjectsRelations = relations(
  userApiKeyProjects,
  ({ one }) => ({
    apiKey: one(userApiKeys, {
      fields: [userApiKeyProjects.apiKeyId],
      references: [userApiKeys.id],
    }),
    project: one(projects, {
      fields: [userApiKeyProjects.projectId],
      references: [projects.id],
    }),
  })
)

export const usersRelations = relations(users, ({ many }) => ({
  projects: many(projects),
  characters: many(characters),
  apiKeys: many(userApiKeys),
}))
