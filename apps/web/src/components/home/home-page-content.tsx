import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import {
  Bike,
  BookOpen,
  Briefcase,
  Building2,
  Camera,
  Car,
  Laptop,
  MessageSquare,
  PawPrint,
  ShieldCheck,
  Shirt,
  Smartphone,
  Sofa,
  Tv,
  Wrench,
  type LucideIcon,
} from 'lucide-react';
import type { CategoryMessageKey } from '../../lib/mock-header-data';
import { CategoryTile } from './category-tile';
import { Chip } from './chip';
import { RecommendationsSection } from './recommendations-section';
import { SectionHeader } from './section-header';

interface HomeCategoryItem {
  readonly slug: Exclude<CategoryMessageKey, 'all'>;
  readonly icon: LucideIcon;
}

const HOME_CATEGORIES: readonly HomeCategoryItem[] = [
  { slug: 'mobiles', icon: Smartphone },
  { slug: 'electronics-appliances', icon: Tv },
  { slug: 'computers-laptops', icon: Laptop },
  { slug: 'furniture', icon: Sofa },
  { slug: 'fashion', icon: Shirt },
  { slug: 'books-sports-hobbies', icon: BookOpen },
  { slug: 'bikes-scooters', icon: Bike },
  { slug: 'cars-vehicles', icon: Car },
  { slug: 'properties', icon: Building2 },
  { slug: 'jobs', icon: Briefcase },
  { slug: 'services', icon: Wrench },
  { slug: 'pets-supplies', icon: PawPrint },
];

const QUICK_CHIPS = [
  { key: 'mobiles', href: '/search?category=mobiles' },
  { key: 'cars', href: '/search?category=cars-vehicles' },
  { key: 'furniture', href: '/search?category=furniture' },
  { key: 'laptops', href: '/search?category=computers-laptops' },
  { key: 'bikes', href: '/search?category=bikes-scooters' },
  { key: 'jobs', href: '/search?category=jobs' },
] as const;

const TRENDING_SEARCHES = [
  { key: 'iphone14', query: 'iPhone 14' },
  { key: 'twoBhkRent', query: '2BHK for rent' },
  { key: 'usedCars', query: 'Used cars' },
  { key: 'ps5', query: 'PS5' },
  { key: 'studyTable', query: 'Study table' },
] as const;

/**
 * AllMart classifieds Home page matching the tight, listing-first target layout:
 * compact trust/hero band, single-row horizontal Explore Categories, filter chips row,
 * dense Fresh recommendations grid with inline promo card, safety steps, and trending chips.
 */
export async function HomePageContent() {
  const tHome = await getTranslations('home');
  const tCategories = await getTranslations('categories');

  const safetySteps = [
    {
      icon: Camera,
      title: tHome('safety.steps.postTitle'),
      detail: tHome('safety.steps.postDetail'),
    },
    {
      icon: MessageSquare,
      title: tHome('safety.steps.chatTitle'),
      detail: tHome('safety.steps.chatDetail'),
    },
    {
      icon: ShieldCheck,
      title: tHome('safety.steps.meetTitle'),
      detail: tHome('safety.steps.meetDetail'),
    },
  ];

  return (
    <div className="flex flex-col gap-5 tablet:gap-6">
      {/* 1. Compact hero & trust strip (single H1, no bulky box pushing listings below the fold) */}
      <section
        aria-labelledby="home-hero-heading"
        className="flex flex-col justify-between gap-2 rounded-md border border-border bg-surface px-4 py-3 tablet:flex-row tablet:items-center"
      >
        <div className="flex flex-col gap-0.5 tablet:flex-row tablet:items-baseline tablet:gap-3">
          <h1 id="home-hero-heading" className="text-h3 font-bold text-ink">
            {tHome('hero.heading')}
          </h1>
          <p className="text-caption text-muted">{tHome('hero.subtext')}</p>
        </div>

        <p className="inline-flex shrink-0 items-center gap-1.5 text-caption font-medium text-primary">
          <ShieldCheck className="size-4 shrink-0" aria-hidden="true" />
          <span>{tHome('safety.subtitle')}</span>
        </p>
      </section>

      {/* 2. Explore Categories: single horizontal scrollable row */}
      <section aria-labelledby="categories-heading">
        <SectionHeader
          headingId="categories-heading"
          heading={tHome('categoriesSection.heading')}
          viewAllHref="/search"
          viewAllLabel={tHome('categoriesSection.viewAll')}
          className="mb-2"
        />

        <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
          {HOME_CATEGORIES.map((category) => (
            <CategoryTile
              key={category.slug}
              href={`/search?category=${category.slug}`}
              label={tCategories(category.slug)}
              icon={category.icon}
            />
          ))}
        </div>
      </section>

      {/* Quick filter chips bar (horizontal scroll on mobile) */}
      <nav
        aria-label={tHome('hero.quickChipsLabel')}
        className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-1"
      >
        <Chip href="/search" isSelected>
          {tHome('categoriesSection.viewAll')}
        </Chip>
        {QUICK_CHIPS.map((chip) => (
          <Chip key={chip.key} href={chip.href}>
            {tHome(`hero.quickChips.${chip.key}`)}
          </Chip>
        ))}
      </nav>

      {/* 3. Fresh recommendations (with inline "Post your ad" promo tile inside the grid) */}
      <RecommendationsSection />

      {/* 4. Compact safety & how it works strip */}
      <section
        aria-labelledby="safety-heading"
        className="rounded-md border border-border bg-surface p-4 tablet:p-5"
      >
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 id="safety-heading" className="text-h3 font-bold text-ink">
            {tHome('safety.heading')}
          </h2>
          <Link
            href="/safety"
            className="inline-flex min-h-11 shrink-0 items-center text-body-sm font-medium text-primary underline underline-offset-4 hover:text-primary-hover"
          >
            {tHome('safety.safetyTipsLink')}
          </Link>
        </div>

        <ol className="grid grid-cols-1 gap-3 tablet:grid-cols-3">
          {safetySteps.map((step, index) => {
            const StepIcon = step.icon;
            return (
              <li
                key={step.title}
                className="flex items-start gap-3 rounded-md border border-border bg-page p-3"
              >
                <span className="inline-flex size-7 shrink-0 items-center justify-center rounded-full bg-primary-subtle text-caption font-bold text-primary tabular">
                  {index + 1}
                </span>
                <div className="min-w-0">
                  <h3 className="flex items-center gap-1.5 text-body-sm font-bold text-ink">
                    <StepIcon className="size-4 shrink-0 text-primary" aria-hidden="true" />
                    <span>{step.title}</span>
                  </h3>
                  <p className="mt-0.5 text-caption text-muted">{step.detail}</p>
                </div>
              </li>
            );
          })}
        </ol>

        <p className="mt-3 text-caption text-muted">{tHome('safety.directPaymentNotice')}</p>
      </section>

      {/* 5. Trending searches */}
      <section aria-labelledby="trending-heading">
        <SectionHeader headingId="trending-heading" heading={tHome('trending.heading')} className="mb-2" />
        <div className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-1">
          {TRENDING_SEARCHES.map((item) => (
            <Chip key={item.key} href={`/search?q=${encodeURIComponent(item.query)}`}>
              {tHome(`trending.items.${item.key}`)}
            </Chip>
          ))}
        </div>
      </section>
    </div>
  );
}
