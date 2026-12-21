import { notFound } from 'next/navigation';
import { HeaderPreviewControls } from '../../../components/header';

/**
 * Dev-only route for previewing header auth states, unread badges, and sticky scroll shadow.
 * Returns 404 in production builds.
 */
export default function DevHeaderPreviewPage() {
  if (process.env.NODE_ENV === 'production') {
    notFound();
  }

  return <HeaderPreviewControls />;
}
