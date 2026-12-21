import Link from 'next/link';
import { PlusCircle } from 'lucide-react';
import { cn } from '../../lib/cn';

export interface PostAdBannerProps {
  heading: string;
  subtext: string;
  buttonLabel: string;
  href?: string;
  /** `inline` renders as a tall promo tile inside the listings grid; `bar` renders as a full-width banner. */
  variant?: 'bar' | 'inline';
  className?: string;
}

/**
 * Call-to-action banner encouraging users to post a classified ad.
 * Uses primary token surface (DESIGN.md) for strong contrast matching the target's dark promo card.
 */
export function PostAdBanner({
  heading,
  subtext,
  buttonLabel,
  href = '/sell',
  variant = 'bar',
  className,
}: PostAdBannerProps) {
  if (variant === 'inline') {
    return (
      <article
        aria-labelledby="inline-post-ad-heading"
        className={cn(
          'flex h-full flex-col justify-between gap-4 rounded-md bg-primary p-4 text-on-primary tablet:p-5',
          className,
        )}
      >
        <div className="flex flex-col gap-2">
          <span className="inline-flex size-10 items-center justify-center rounded-full bg-surface text-primary">
            <PlusCircle className="size-5" aria-hidden="true" />
          </span>
          <h3 id="inline-post-ad-heading" className="text-h3 font-bold text-on-primary">
            {heading}
          </h3>
          <p className="text-body-sm text-on-primary">{subtext}</p>
        </div>

        <Link
          href={href}
          className="inline-flex min-h-11 w-full items-center justify-center rounded-md bg-surface px-4 text-body-sm font-bold text-primary transition-colors duration-150 hover:bg-primary-subtle"
        >
          {buttonLabel}
        </Link>
      </article>
    );
  }

  return (
    <section
      aria-labelledby="post-ad-banner-heading"
      className={cn(
        'flex flex-col items-start justify-between gap-4 rounded-md bg-primary p-5 text-on-primary tablet:flex-row tablet:items-center tablet:p-6',
        className,
      )}
    >
      <div>
        <h2 id="post-ad-banner-heading" className="text-h2 font-bold text-on-primary">
          {heading}
        </h2>
        <p className="mt-1 text-body-sm text-on-primary">{subtext}</p>
      </div>

      <Link
        href={href}
        className="inline-flex min-h-11 w-full shrink-0 items-center justify-center gap-2 rounded-md bg-surface px-5 text-body-sm font-bold text-primary transition-colors duration-150 hover:bg-primary-subtle tablet:w-auto"
      >
        <PlusCircle className="size-4 shrink-0" aria-hidden="true" />
        <span>{buttonLabel}</span>
      </Link>
    </section>
  );
}
