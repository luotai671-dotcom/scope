import aiToolsData from '@data/ai-tools.json';

export interface AiCategoryFaq {
  question: string;
  answer: string;
}

export interface AiCategoryArticle {
  title: string;
  intro: string;
  selectionCriteria: string[];
  workflowAdvice: string[];
  networkRoutingNote: string;
  faqs: AiCategoryFaq[];
}

export interface AiSeoMeta {
  title: string;
  description: string;
  keywords: string[];
}

export interface AiCategory {
  id: string;
  slug: string;
  order: number;
  name: string;
  href: string;
  toolSlugs: string[];
  summary: string;
  article: AiCategoryArticle;
  relatedArticleHrefs: string[];
  seo: AiSeoMeta;
}

export interface AiFeatureItem {
  title: string;
  detail: string;
}

export interface AiUseCaseItem {
  scenario: string;
  detail: string;
}

export interface AiPaidPlan {
  plan: string;
  price: string;
  highlights: string;
}

export interface AiPricingInfo {
  freeTier: string;
  paidPlans: AiPaidPlan[];
  pricingNote: string;
  pricingUrl: string;
}

export interface AiTutorialStep {
  step: string;
  detail: string;
}

export interface AiWorkflowStage {
  stage: string;
  action: string;
}

export interface AiComparisonItem {
  targetSlug: string;
  targetName: string;
  summary: string;
}

export interface AiOfficialSource {
  label: string;
  url: string;
}

export interface AiTool {
  id: string;
  slug: string;
  name: string;
  brand: string;
  officialUrl: string;
  categoryId: string;
  categoryName: string;
  href: string;
  positioning: string;
  background: string;
  coreFeatures: AiFeatureItem[];
  useCases: AiUseCaseItem[];
  platforms: string[];
  systemRequirements: string;
  requirements: string[];
  pricing: AiPricingInfo;
  pros: string[];
  cons: string[];
  registrationSteps: string[];
  beginnerTutorial: AiTutorialStep[];
  advancedFeatures: AiFeatureItem[];
  workflow: AiWorkflowStage[];
  limitations: string[];
  faqs: AiCategoryFaq[];
  comparisons: AiComparisonItem[];
  officialSources: AiOfficialSource[];
  relatedArticleHrefs: string[];
  seo: AiSeoMeta;
}

export function getAiPricingDisclaimer(): string {
  return aiToolsData.pricingDisclaimer;
}

export function getAllAiCategories(): AiCategory[] {
  return [...(aiToolsData.categories as AiCategory[])].sort((a, b) => a.order - b.order);
}

export function getAiCategoryBySlug(slug: string): AiCategory | undefined {
  return getAllAiCategories().find((c) => c.slug === slug);
}

export function getAllAiTools(): AiTool[] {
  return aiToolsData.tools as AiTool[];
}

export function getAiToolBySlug(slug: string): AiTool | undefined {
  return getAllAiTools().find((t) => t.slug === slug);
}

export function getAiToolsByCategory(categoryId: string): AiTool[] {
  return getAllAiTools().filter((t) => t.categoryId === categoryId);
}

export function getAiToolMetrics() {
  const categories = getAllAiCategories();
  const tools = getAllAiTools();
  return {
    categoryCount: categories.length,
    toolCount: tools.length,
    faqCount: categories.reduce((n, c) => n + c.article.faqs.length, 0) + tools.reduce((n, t) => n + t.faqs.length, 0),
  };
}
