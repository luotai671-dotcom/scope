import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

const serviceProfiles = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/service-profiles' }),
  schema: z.object({
    slug: z.string(),
    serviceId: z.string(),
    title: z.string(),
    summary: z.string(),
    updatedAt: z.string(),
    verifiedFields: z.array(z.string()),
    pendingVerification: z.array(z.string()),
  }),
});

const reviews = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/reviews' }),
  schema: z.object({
    slug: z.string(),
    serviceId: z.string(),
    title: z.string(),
    summary: z.string(),
    publishedAt: z.string(),
    focusAngle: z.string(),
    commercialDisclosure: z.string(),
    verdictTag: z.string(),
  }),
});

const tech = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/tech' }),
  schema: z.object({
    slug: z.string(),
    title: z.string(),
    summary: z.string(),
    topicChannel: z.string(),
    category: z.string(),
    publishedAt: z.string(),
    readingOrder: z.number(),
    tags: z.array(z.string()),
    relatedServiceIds: z.array(z.string()),
  }),
});

const tutorials = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/tutorials' }),
  schema: z.object({
    slug: z.string(),
    title: z.string(),
    summary: z.string(),
    os: z.enum(['windows', 'macos', 'linux', 'ios', 'android', 'ipados']),
    clientName: z.string(),
    coreEngine: z.string(),
    supportsTun: z.boolean(),
    publishedAt: z.string(),
    tags: z.array(z.string()),
    relatedServiceIds: z.array(z.string()),
  }),
});

const aiArticles = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/ai-articles' }),
  schema: z.object({
    slug: z.string(),
    toolSlug: z.string(),
    toolName: z.string(),
    categoryId: z.string(),
    categoryName: z.string(),
    stage: z.enum(['beginner', 'deep-dive', 'advanced']),
    stageLabel: z.string(),
    title: z.string(),
    metaTitle: z.string(),
    metaDescription: z.string(),
    publishedAt: z.string(),
    keywords: z.array(z.string()).min(4),
    relatedArticleHrefs: z.array(z.string()).min(2),
    faqs: z
      .array(
        z.object({
          question: z.string(),
          answer: z.string(),
        })
      )
      .min(3),
  }),
});

const budgetTopics = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/budget-topics' }),
  schema: z.object({
    slug: z.string(),
    topicId: z.enum(['free', 'one-yuan', 'one-cent', 'cheap']),
    topicName: z.string(),
    articleOrder: z.number(),
    title: z.string(),
    metaTitle: z.string(),
    metaDescription: z.string(),
    summary: z.string(),
    directAnswer: z.string(),
    author: z.string(),
    publishedAt: z.string(),
    updatedAt: z.string(),
    ctaHeading: z.string(),
    ctaCopy: z.string(),
    ctaButtonText: z.string(),
    keywords: z.array(z.string()).min(4),
    relatedArticleHrefs: z.array(z.string()).min(2),
    faqs: z
      .array(
        z.object({
          question: z.string(),
          answer: z.string(),
        })
      )
      .min(3)
      .max(5),
  }),
});

export const collections = {
  serviceProfiles,
  reviews,
  tech,
  tutorials,
  aiArticles,
  budgetTopics,
};
