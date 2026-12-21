'use client';

import { useTranslations } from 'next-intl';
import { Globe } from 'lucide-react';
import { cn } from '../../lib/cn';
import { Button } from '../ui/button';

export interface GoogleAuthButtonProps {
  onClick: () => void;
  disabled?: boolean;
  className?: string;
}

/**
 * "Continue with Google" button matching the primary button style
 * with the Google icon leading, per DESIGN.md Section 8.1 button rules.
 */
export function GoogleAuthButton({
  onClick,
  disabled = false,
  className,
}: GoogleAuthButtonProps) {
  const tLogin = useTranslations('auth.login');

  return (
    <Button
      type="button"
      variant="secondary"
      size="md"
      fullWidth
      onClick={onClick}
      disabled={disabled}
      className={cn(className)}
    >
      <Globe className="size-4 shrink-0" aria-hidden="true" />
      <span>{tLogin('continueWithGoogle')}</span>
    </Button>
  );
}