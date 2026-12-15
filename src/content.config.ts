import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

const guides = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/guides' }),
  schema: z.object({
    title: z.string(),
    description: z.string(),
    category: z.enum(['魔法上网', '魔法导航', '机场推荐', '机场科普', '机场使用']),
    updatedAt: z.string(),
    readingTime: z.string(),
    faqs: z
      .array(
        z.object({
          q: z.string(),
          a: z.string(),
        })
      )
      .default([]),
  }),
});

const brandDeep = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/brands' }),
  schema: z.object({
    brandSlug: z.string(),
    title: z.string(),
    updatedAt: z.string(),
  }),
});

export const collections = { guides, brandDeep };
