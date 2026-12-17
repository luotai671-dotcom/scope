import servicesData from '@data/services.json';
import navigationData from '@data/navigation.json';
import articlesData from '@data/articles.json';

export interface ServiceItem {
  id: string;
  slug: string;
  rank: number;
  tier: 'flagship' | 'featured' | 'archive' | string;
  name: string;
  startingPrice: number;
  startingPriceText: string;
  lineType: string;
  lineProvided: boolean;
  lineTags: string[];
  protocol: string;
  couponCode: string | null;
  couponStatus: 'available' | 'none' | 'unprovided' | string;
  couponLabel: string;
  goPath: string;
  detailPath: string;
  unprovidedFields: string[];
}

export interface NavItem {
  label: string;
  href: string;
  icon: string;
}

export interface NavGroup {
  id: string;
  label: string;
  defaultOpen: boolean;
  items: NavItem[];
}

export interface ArticleItem {
  id: string;
  title: string;
  category: string;
  href: string;
  publishedAt: string;
  summary: string;
  relatedServiceIds: string[];
  tags: string[];
}

export function getSiteInfo() {
  return servicesData.site;
}

export function getRankingPolicy() {
  return servicesData.rankingPolicy;
}

export function getAllServices(): ServiceItem[] {
  return [...(servicesData.services as ServiceItem[])].sort((a, b) => a.rank - b.rank);
}

export function getServiceBySlug(slug: string): ServiceItem | undefined {
  return getAllServices().find((s) => s.slug === slug);
}

export function getTopServices(limit = 7): ServiceItem[] {
  return getAllServices().slice(0, limit);
}

export function getServicesByLineKeyword(keyword: string): ServiceItem[] {
  return getAllServices().filter((s) => s.lineType.includes(keyword));
}

export function getServicesWithCoupon(): ServiceItem[] {
  return getAllServices().filter((s) => s.couponStatus === 'available' && Boolean(s.couponCode));
}

export function getBudgetServices(maxPrice = 10): ServiceItem[] {
  return getAllServices().filter((s) => s.startingPrice <= maxPrice);
}

export function getSiteMetrics() {
  const all = getAllServices();
  const prices = all.map((s) => s.startingPrice);
  const navCount = getNavigationGroups().reduce((acc, g) => acc + g.items.length, 0);
  return {
    totalServices: all.length,
    minPrice: Math.min(...prices),
    maxPrice: Math.max(...prices),
    ieplCount: all.filter((s) => s.lineType.includes('IEPL')).length,
    iplcCount: all.filter((s) => s.lineType.includes('IPLC')).length,
    unprovidedLineCount: all.filter((s) => !s.lineProvided).length,
    couponAvailableCount: all.filter((s) => s.couponStatus === 'available').length,
    navigationCount: navCount,
    articleCount: getArticles().length,
  };
}

export function getNavigationGroups(): NavGroup[] {
  return navigationData.groups as NavGroup[];
}

export function getAllNavItems(): NavItem[] {
  return getNavigationGroups().flatMap((g) => g.items);
}

export function getArticles(category?: string): ArticleItem[] {
  const all = articlesData.articles as ArticleItem[];
  if (!category) return all;
  return all.filter((a) => a.category === category);
}

export function getLineBadgeClass(tag: string): string {
  if (tag.includes('IEPL')) return 'badge-iepl';
  if (tag.includes('IPLC')) return 'badge-iplc';
  if (tag.includes('内网')) return 'badge-intranet';
  return 'badge-muted';
}

export function getServicesByIds(ids: string[]): ServiceItem[] {
  const map = new Map(getAllServices().map((s) => [s.id, s]));
  return ids.map((id) => map.get(id)).filter((s): s is ServiceItem => Boolean(s));
}

export function getOsDisplayName(os: string): string {
  const names: Record<string, string> = {
    windows: 'Windows',
    macos: 'macOS',
    linux: 'Linux',
    ios: 'iOS',
    android: 'Android',
    ipados: 'iPadOS',
  };
  return names[os] || os;
}
