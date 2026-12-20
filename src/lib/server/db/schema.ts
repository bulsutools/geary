import { index, uniqueIndex, integer, real, sqliteTable, text } from 'drizzle-orm/sqlite-core';
import { sql } from 'drizzle-orm';

export const calendarMeta = sqliteTable('calendar_meta', {
  id: text('id').primaryKey(),
  academicYear: text('academic_year').notNull(),
  sourceLabel: text('source_label').notNull(),
  sourceUrl: text('source_url').notNull(),
  presidentialNote: text('presidential_note').notNull(),
});

export const calendarEvents = sqliteTable('calendar_events', {
  id: text('id').primaryKey(),
  month: text('month').notNull(),
  monthLabel: text('month_label').notNull(),
  dateText: text('date_text').notNull(),
  title: text('title').notNull(),
  category: text('category').notNull(),
  lifecycle: text('lifecycle').notNull().default('active'),
  academicCycle: text('academic_cycle'),
  subjectToPresidentialChange: integer('subject_to_presidential_change', { mode: 'boolean' })
    .notNull()
    .default(false),
  sortOrder: integer('sort_order').notNull(),
});

export const mapConfig = sqliteTable('map_config', {
  id: text('id').primaryKey(),
  showCampus2: integer('show_campus_2', { mode: 'boolean' }).notNull().default(true),
  viewBox: text('view_box').notNull(),
  perimeterPath: text('perimeter_path').notNull(),
  pathsJson: text('paths_json').notNull(),
  campus2PathsJson: text('campus_2_paths_json').notNull(),
});

export const mapParks = sqliteTable('map_parks', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  name: text('name').notNull(),
  svgPath: text('svg_path').notNull(),
  centerX: real('center_x').notNull(),
  centerY: real('center_y').notNull(),
  sortOrder: integer('sort_order').notNull(),
});

export const mapGates = sqliteTable('map_gates', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  name: text('name').notNull(),
  x: real('x').notNull(),
  y: real('y').notNull(),
  kind: text('kind').notNull().default('gate'),
  sortOrder: integer('sort_order').notNull(),
});

export const mapBuildings = sqliteTable('map_buildings', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  shortLabel: text('short_label').notNull(),
  interactive: integer('interactive', { mode: 'boolean' }).notNull().default(true),
  floors: integer('floors'),
  svgPath: text('svg_path').notNull(),
  centerX: real('center_x').notNull(),
  centerY: real('center_y').notNull(),
  summary: text('summary').notNull(),
  sortOrder: integer('sort_order').notNull(),
});

export const mapColleges = sqliteTable('map_colleges', {
  id: text('id').primaryKey(),
  buildingId: text('building_id')
    .notNull()
    .references(() => mapBuildings.id, { onDelete: 'cascade' }),
  name: text('name').notNull(),
  keywordsJson: text('keywords_json').notNull(),
  sortOrder: integer('sort_order').notNull(),
});

export const mapLocations = sqliteTable('map_locations', {
  id: text('id').primaryKey(),
  buildingId: text('building_id')
    .notNull()
    .references(() => mapBuildings.id, { onDelete: 'cascade' }),
  name: text('name').notNull(),
  floor: text('floor'),
  category: text('category').notNull(),
  keywordsJson: text('keywords_json').notNull(),
  notes: text('notes'),
  articleSlug: text('article_slug'),
  sortOrder: integer('sort_order').notNull(),
});

export const articles = sqliteTable('articles', {
  slug: text('slug').primaryKey(),
  title: text('title').notNull(),
  category: text('category').notNull(),
  categoryIcon: text('category_icon'),
  updatedDate: text('updated_date').notNull(),
  source: text('source'),
  sourceUrl: text('source_url'),
  sourcesJson: text('sources_json'),
  freshnessMode: text('freshness_mode'),
  verifiedBy: text('verified_by'),
  body: text('body').notNull(),
  html: text('html').notNull(),
  headingsJson: text('headings_json').notNull(),
  preview: text('preview').notNull(),
});

export const documents = sqliteTable('documents', {
  slug: text('slug').primaryKey(),
  name: text('name').notNull(),
  category: text('category').notNull(),
  shortDescription: text('short_description').notNull(),
  aliasesJson: text('aliases_json').notNull(),
  summaryJson: text('summary_json'),
  requirementsJson: text('requirements_json').notNull(),
  stepsJson: text('steps_json').notNull(),
  resourcesJson: text('resources_json').notNull(),
  issuingOfficeJson: text('issuing_office_json'),
  noticesJson: text('notices_json').notNull(),
  faqsJson: text('faqs_json').notNull(),
  additionalNotesMarkdown: text('additional_notes_markdown'),
  sourcesJson: text('sources_json').notNull(),
  updatedDate: text('updated_date').notNull(),
  verifiedBy: text('verified_by'),
  legacyArticleSlug: text('legacy_article_slug'),
});

export const directoryCollections = sqliteTable('directory_collections', {
  slug: text('slug').primaryKey(),
  title: text('title').notNull(),
  description: text('description').notNull(),
  icon: text('icon').notNull(),
  legacyArticleSlug: text('legacy_article_slug'),
  updatedDate: text('updated_date').notNull(),
  verifiedBy: text('verified_by'),
  sourcesJson: text('sources_json').notNull(),
});

export const directoryRecords = sqliteTable('directory_records', {
  id: text('id').primaryKey(),
  directorySlug: text('directory_slug')
    .notNull()
    .references(() => directoryCollections.slug, { onDelete: 'cascade' }),
  sortOrder: integer('sort_order').notNull(),
  dataJson: text('data_json').notNull(),
  updatedAt: text('updated_at').notNull(),
});

export const categorySettings = sqliteTable('category_settings', {
  slug: text('slug').primaryKey(),
  defaultFreshnessMode: text('default_freshness_mode').notNull().default('auto'),
  updatedAt: text('updated_at').notNull(),
});

export const adminUsers = sqliteTable('admin_users', {
  githubLogin: text('github_login').primaryKey(),
  role: text('role').notNull(), // 'admin'
  firstName: text('first_name'),
  lastName: text('last_name'),
  position: text('position'),
  createdAt: text('created_at').notNull(),
});

export const editorUsers = sqliteTable('editor_users', {
  id: text('id').primaryKey(),
  email: text('email').notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  firstName: text('first_name'),
  lastName: text('last_name'),
  position: text('position'),
  invitedBy: text('invited_by').notNull(),
  createdAt: text('created_at').notNull(),
});

export const editorInvites = sqliteTable('editor_invites', {
  id: text('id').primaryKey(),
  email: text('email').notNull(),
  tokenHash: text('token_hash').notNull().unique(),
  expiresAt: text('expires_at').notNull(),
  usedAt: text('used_at'),
  createdBy: text('created_by').notNull(),
  createdAt: text('created_at').notNull(),
});

export const adminAuditLogs = sqliteTable('admin_audit_logs', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  actorLogin: text('actor_login').notNull(),
  action: text('action').notNull(), // 'create' | 'update' | 'delete'
  entityType: text('entity_type').notNull(), // 'article' | 'calendar_event' | 'calendar_meta' | 'map_building' | 'map_location' | 'map_college' | 'admin_user'
  entityId: text('entity_id').notNull(),
  summary: text('summary').notNull(),
  createdAt: text('created_at').notNull(),
});

export const contributions = sqliteTable('contributions', {
  id: text('id').primaryKey(),
  type: text('type').notNull(),
  message: text('message').notNull(),
  sourceUrl: text('source_url'),
  name: text('name'),
  email: text('email'),
  status: text('status').notNull().default('new'),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

export const knowledgeChunks = sqliteTable('knowledge_chunks', {
  id: text('id').primaryKey(),
  sourceSlug: text('source_slug').notNull(),
  contentType: text('content_type').notNull(),
  title: text('title').notNull(),
  url: text('url').notNull(),
  categoryLabel: text('category_label').notNull(),
  headingsJson: text('headings_json').notNull(),
  updatedDate: text('updated_date').notNull(),
  excerpt: text('excerpt').notNull(),
  text: text('text').notNull(),
  contentHash: text('content_hash').notNull(),
  embeddingJson: text('embedding_json'),
  updatedAt: text('updated_at').notNull(),
});

export const crossFeatureRelationships = sqliteTable('cross_feature_relationships', {
  id: text('id').primaryKey(),
  kind: text('kind').notNull(),
  ownerDomain: text('owner_domain').notNull(),
  ownerId: text('owner_id').notNull(),
  targetDomain: text('target_domain').notNull(),
  targetId: text('target_id').notNull(),
  section: text('section').notNull().default(''),
  label: text('label').notNull().default(''),
  cycle: text('cycle').notNull().default(''),
  audience: text('audience').notNull().default(''),
  campus: text('campus').notNull().default(''),
  upcoming: integer('upcoming', { mode: 'boolean' }).notNull().default(false),
  review: integer('review', { mode: 'boolean' }).notNull().default(false),
}, (table) => [
  index('cross_feature_owner').on(table.ownerDomain, table.ownerId),
  index('cross_feature_target').on(table.targetDomain, table.targetId),
  uniqueIndex('cross_feature_unique').on(table.kind, table.ownerDomain, table.ownerId, table.targetDomain, table.targetId, table.section),
  uniqueIndex('cross_feature_single_owner').on(table.kind, table.ownerDomain, table.ownerId)
    .where(sql`${table.kind} in ('office-location', 'issuing-office')`),
]);

export const crossFeatureState = sqliteTable('cross_feature_state', {
  id: text('id').primaryKey(),
});
