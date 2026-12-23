'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { AlertCircle, AlertTriangle, Check, Eye } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { maskIndianPhone, requireVerifiedMobile } from '../../lib/auth/guards';
import {
  getCategorySubTypeDefinition,
  type AttributeValue,
  type ListingCategoryId,
} from '../../lib/categories/attributes';
import { cn } from '../../lib/cn';
import { submitListingAction } from '../../lib/listings/actions';
import {
  clearDraft,
  DAILY_POST_LIMIT,
  isDuplicateRecentListing,
  loadDraft,
  saveDraft,
  type SellDraftPayload,
} from '../../lib/listings/listing-store';
import type {
  ListingCondition,
  ListingDetail,
  ListingPriceType,
  ListingPriceUnit,
} from '../../lib/listings/types';
import { uploadListingImages } from '../../lib/uploads/image-uploader';
import {
  validateListingInput,
  type ContactPreference,
  type ListingSubmissionInput,
  type ListingValidationErrorCode,
} from '../../lib/validators/listing';
import { useOptionalAuthPreview } from '../header/auth-preview-context';
import { Button } from '../ui/button';
import { CategoryPicker } from './category-picker';
import { DetailsSection } from './details-section';
import { DraftBanner } from './draft-banner';
import { LocationSection } from './location-section';
import type { SellPhotoItem } from './photo-thumb';
import { PhotoUploader } from './photo-uploader';
import { PostingRulesCard } from './posting-rules-card';
import { PreviewDialog } from './preview-dialog';
import { SuccessScreen } from './success-screen';

type StepId = 'category' | 'photos' | 'details' | 'location';

const FIELD_DOM_IDS: Record<string, string> = {
  category: 'sell-category-heading',
  photos: 'sell-photos-heading',
  title: 'sell-title',
  description: 'sell-description',
  condition: 'sell-condition',
  price: 'sell-price',
  salaryRange: 'sell-salary-min',
  city: 'sell-city',
  pinCode: 'sell-pincode',
  policyAccepted: 'sell-policy',
  'attr.deposit': 'sell-deposit',
};

function resolveFieldDomId(fieldKey: string): string {
  if (FIELD_DOM_IDS[fieldKey]) {
    return FIELD_DOM_IDS[fieldKey];
  }
  if (fieldKey.startsWith('attr.')) {
    return `sell-attr-${fieldKey.slice(5)}`;
  }
  return 'sell-error-summary';
}

/**
 * Reusable 4-section "Post an item" form for all 12 AllMart categories.
 */
export function SellForm() {
  const router = useRouter();
  const tSell = useTranslations('sell');
  const tErrors = useTranslations('sell.errors');
  const tSteps = useTranslations('sell.steps');
  const tActions = useTranslations('sell.actions');
  const authPreview = useOptionalAuthPreview();

  const isLoggedIn = authPreview?.isLoggedIn ?? false;
  const user = authPreview?.user ?? null;
  const isMobileVerified = user?.isVerified ?? false;

  // TODO: Replace preview context check with real server session & phoneVerifiedAt check.
  const accessGuard = requireVerifiedMobile({
    isLoggedIn,
    isMobileVerified,
    callbackUrl: '/sell',
  });

  const redirectTo = accessGuard.allowed ? null : accessGuard.redirectTo;

  useEffect(() => {
    if (redirectTo) {
      router.replace(redirectTo);
    }
  }, [redirectTo, router]);

  const headerLocation = authPreview?.location;
  const initialCity =
    headerLocation && headerLocation.id !== 'all-india' ? headerLocation.city : '';
  const initialPin = headerLocation?.pinCode ?? '';

  const [category, setCategory] = useState<ListingCategoryId | ''>('');
  const [photos, setPhotos] = useState<readonly SellPhotoItem[]>([]);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [condition, setCondition] = useState<ListingCondition | ''>('');
  const [priceType, setPriceType] = useState<ListingPriceType>('negotiable');
  const [priceUnit, setPriceUnit] = useState<ListingPriceUnit>('total');
  const [priceRupees, setPriceRupees] = useState('');
  const [salaryMinRupees, setSalaryMinRupees] = useState('');
  const [salaryMaxRupees, setSalaryMaxRupees] = useState('');
  const [depositRupees, setDepositRupees] = useState('');
  const [attributes, setAttributes] = useState<Record<string, AttributeValue>>({});
  const [city, setCity] = useState(initialCity);
  const [pinCode, setPinCode] = useState(initialPin);
  const [locality, setLocality] = useState('');
  const [contactPreference, setContactPreference] = useState<ContactPreference>('chat_only');
  const [policyAccepted, setPolicyAccepted] = useState(false);

  const [activeStep, setActiveStep] = useState<StepId>('category');
  const [touchedFields, setTouchedFields] = useState<ReadonlySet<string>>(() => new Set());
  const [hasSubmitted, setHasSubmitted] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [createdListing, setCreatedListing] = useState<ListingDetail | null>(null);
  const [pendingDraft, setPendingDraft] = useState<SellDraftPayload | null>(null);
  const [draftSavedNotice, setDraftSavedNotice] = useState(false);

  const errorSummaryRef = useRef<HTMLDivElement>(null);

  const isDirty =
    category !== '' ||
    photos.length > 0 ||
    title.trim() !== '' ||
    description.trim() !== '' ||
    priceRupees.trim() !== '';

  // Load saved draft on mount
  useEffect(() => {
    const existing = loadDraft();
    if (existing && (existing.title || existing.description || existing.category)) {
      setPendingDraft(existing);
    }
  }, []);

  // Auto-save text fields every 3 seconds when dirty (never photos or phone numbers)
  useEffect(() => {
    if (!isDirty || createdListing !== null) return;

    const timer = window.setTimeout(() => {
      const ok = saveDraft({
        category,
        title,
        description,
        condition,
        priceType,
        priceUnit,
        priceRupees,
        salaryMinRupees,
        salaryMaxRupees,
        depositRupees,
        attributes,
        city,
        locality,
        pinCode,
        contactPreference,
      });
      if (ok) {
        setDraftSavedNotice(true);
      }
    }, 3000);

    return () => window.clearTimeout(timer);
  }, [
    isDirty,
    createdListing,
    category,
    title,
    description,
    condition,
    priceType,
    priceUnit,
    priceRupees,
    salaryMinRupees,
    salaryMaxRupees,
    depositRupees,
    attributes,
    city,
    locality,
    pinCode,
    contactPreference,
  ]);

  // Warn before closing tab with unsaved changes
  useEffect(() => {
    if (!isDirty || createdListing !== null) return;
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = tSell('unsavedLeaveWarning');
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [isDirty, createdListing, tSell]);

  if (!accessGuard.allowed) {
    return null;
  }

  const currentInput: ListingSubmissionInput = {
    category,
    imageCount: photos.length,
    title,
    description,
    condition,
    priceType,
    priceUnit,
    priceRupees,
    salaryMinRupees,
    salaryMaxRupees,
    depositRupees,
    attributes:
      category === 'properties' && depositRupees.trim() !== ''
        ? { ...attributes, deposit: Number(depositRupees.trim()) }
        : attributes,
    city,
    locality,
    pinCode,
    contactPreference,
    policyAccepted,
  };

  const validation = validateListingInput(currentInput);

  const mapErrorCode = (code: ListingValidationErrorCode): string => {
    return tErrors(code);
  };

  const visibleFieldErrors: Record<string, string> = {};
  for (const [key, code] of Object.entries(validation.fieldErrors)) {
    if (hasSubmitted || touchedFields.has(key)) {
      visibleFieldErrors[key] = mapErrorCode(code);
    }
  }

  const handleBlurField = (field: string) => {
    setTouchedFields((prev) => {
      const next = new Set(prev);
      next.add(field);
      return next;
    });
  };

  const handleSelectCategory = (nextCategory: ListingCategoryId) => {
    setCategory(nextCategory);
    setAttributes({});
    setPriceUnit(nextCategory === 'properties' ? 'month' : 'total');
    setActiveStep('photos');
  };

  const jumpToStep = (step: StepId, headingId: string) => {
    setActiveStep(step);
    const el = document.getElementById(headingId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      el.focus({ preventScroll: true });
    }
  };

  const handleRestoreDraft = () => {
    if (!pendingDraft) return;
    setCategory(pendingDraft.category);
    setTitle(pendingDraft.title);
    setDescription(pendingDraft.description);
    setCondition(pendingDraft.condition);
    setPriceType(pendingDraft.priceType);
    setPriceUnit(pendingDraft.priceUnit);
    setPriceRupees(pendingDraft.priceRupees);
    setSalaryMinRupees(pendingDraft.salaryMinRupees);
    setSalaryMaxRupees(pendingDraft.salaryMaxRupees);
    setDepositRupees(pendingDraft.depositRupees);
    setAttributes({ ...pendingDraft.attributes });
    setCity(pendingDraft.city);
    setLocality(pendingDraft.locality);
    setPinCode(pendingDraft.pinCode);
    setContactPreference(pendingDraft.contactPreference);
    setPendingDraft(null);
  };

  const handleDiscardDraft = () => {
    clearDraft();
    setPendingDraft(null);
  };

  const buildPreviewListing = (): ListingDetail | null => {
    if (category === '') return null;
    const priceNum = Number(priceRupees || 0);
    return {
      id: 'lst-preview',
      title: title.trim() || 'Untitled listing',
      pricePaise: priceType === 'free' ? 0 : Math.round((Number.isFinite(priceNum) ? priceNum : 0) * 100),
      priceType,
      priceUnit:
        category === 'jobs'
          ? 'month'
          : category === 'properties' && attributes.propertyType === 'For Rent'
            ? 'month'
            : priceUnit,
      ...(category === 'jobs' && salaryMinRupees && salaryMaxRupees
        ? {
            salaryRangeLabel: `₹${new Intl.NumberFormat('en-IN').format(Number(salaryMinRupees))} – ₹${new Intl.NumberFormat('en-IN').format(Number(salaryMaxRupees))} / month`,
          }
        : {}),
      category,
      condition: condition || 'good',
      status: 'active',
      state: headerLocation?.state ?? 'India',
      city: city.trim() || 'Bengaluru',
      locality: locality.trim() || city.trim() || 'City centre',
      pinCode: pinCode.trim(),
      imageUrl: photos[0]?.previewUrl ?? '',
      imageAlt: title.trim() || 'Listing photo',
      images: photos.map((p, idx) => ({
        id: p.id,
        url: p.previewUrl,
        alt: `${title.trim() || 'Listing'}, photo ${idx + 1}`,
        width: p.width,
        height: p.height,
      })),
      createdAt: new Date().toISOString(),
      isFeatured: false,
      isFavourited: false,
      description: description.trim() || 'No description added yet.',
      attributes:
        category === 'properties' && depositRupees.trim() !== ''
          ? { ...attributes, deposit: Number(depositRupees.trim()) }
          : attributes,
      seller: {
        id: user?.id ?? 'usr_demo_01',
        name: user?.name ?? 'AllMart Seller',
        initials: user?.initials ?? 'AS',
        memberSince: new Date().toISOString(),
        responseTimeMinutes: 15,
        activeListingsCount: 1,
        isVerified: false,
      },
    };
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitting) return;

    setHasSubmitted(true);
    setSubmitError(null);

    if (!validation.isValid) {
      window.setTimeout(() => {
        errorSummaryRef.current?.focus();
      }, 0);
      return;
    }

    setIsSubmitting(true);
    try {
      const uploadedImages = await uploadListingImages(
        photos,
        (imageId, progress) => {
          setPhotos((prev) =>
            prev.map((item) =>
              item.id === imageId ? { ...item, uploadProgress: progress } : item,
            ),
          );
        },
      );

      const result = await submitListingAction({
        input: currentInput,
        images: uploadedImages,
        stateName: headerLocation?.state ?? 'India',
        seller: {
          id: user?.id ?? 'usr_demo_01',
          name: user?.name ?? 'Aarav Sharma',
          initials: user?.initials ?? 'AS',
          memberSince: '2022-01-20T00:00:00.000Z',
          responseTimeMinutes: 15,
          activeListingsCount: 1,
          isVerified: false,
        },
      });

      if (!result.ok) {
        if (result.code === 'RATE_LIMITED') {
          setSubmitError(tSell('rateLimitError', { limit: DAILY_POST_LIMIT }));
        } else {
          setSubmitError(tSell('submitGenericError'));
        }
        return;
      }

      clearDraft();
      setCreatedListing(result.listing);
    } catch {
      setSubmitError(tSell('submitGenericError'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const resetForm = () => {
    for (const p of photos) {
      URL.revokeObjectURL(p.previewUrl);
    }
    setCategory('');
    setPhotos([]);
    setTitle('');
    setDescription('');
    setCondition('');
    setPriceType('negotiable');
    setPriceUnit('total');
    setPriceRupees('');
    setSalaryMinRupees('');
    setSalaryMaxRupees('');
    setDepositRupees('');
    setAttributes({});
    setLocality('');
    setPolicyAccepted(false);
    setHasSubmitted(false);
    setTouchedFields(new Set());
    setSubmitError(null);
    setCreatedListing(null);
    setDraftSavedNotice(false);
  };

  if (createdListing) {
    return <SuccessScreen listing={createdListing} onPostAnother={resetForm} />;
  }

  const subTypeDef = category !== '' ? getCategorySubTypeDefinition(category) : null;
  const hasCategoryAttrs = Object.values(attributes).some(
    (v) => v !== undefined && v !== null && String(v).trim() !== '',
  );
  const showDuplicateWarning =
    user !== null && isDuplicateRecentListing(user.id, category, title);

  const errorEntries = Object.entries(visibleFieldErrors);

  const steps: readonly { id: StepId; label: string; headingId: string }[] = [
    { id: 'category', label: tSteps('category'), headingId: 'sell-category-heading' },
    { id: 'photos', label: tSteps('photos'), headingId: 'sell-photos-heading' },
    { id: 'details', label: tSteps('details'), headingId: 'sell-details-heading' },
    { id: 'location', label: tSteps('location'), headingId: 'sell-location-heading' },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-h1 font-bold text-ink">{tSell('heading')}</h1>
          <p className="mt-1 text-body-sm text-muted">{tSell('subtitle')}</p>
        </div>

        <p role="status" aria-live="polite" className="min-h-5 text-caption font-medium text-success">
          {draftSavedNotice ? (
            <span className="inline-flex items-center gap-1">
              <Check className="size-3.5" aria-hidden="true" />
              <span>{tSell('draftSaved')}</span>
            </span>
          ) : null}
        </p>
      </div>

      {pendingDraft && (
        <DraftBanner
          savedAt={pendingDraft.savedAt}
          onRestore={handleRestoreDraft}
          onDiscard={handleDiscardDraft}
        />
      )}

      {showDuplicateWarning && (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-md border border-warning bg-warning-subtle px-4 py-3 text-body-sm text-warning"
        >
          <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span>{tSell('duplicateWarning')}</span>
        </div>
      )}

      {submitError && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-md border border-error bg-error-subtle px-4 py-3 text-body-sm text-error"
        >
          <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span>{submitError}</span>
        </div>
      )}

      {hasSubmitted && errorEntries.length > 0 && (
        <div
          id="sell-error-summary"
          ref={errorSummaryRef}
          tabIndex={-1}
          role="alert"
          className="rounded-md border border-error bg-error-subtle p-4 text-body-sm text-error focus:outline-none"
        >
          <p className="font-bold">{tSell('errorSummaryTitle')}</p>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            {errorEntries.map(([fieldKey, message]) => {
              const targetId = resolveFieldDomId(fieldKey);
              return (
                <li key={fieldKey}>
                  <a
                    href={`#${targetId}`}
                    onClick={(e) => {
                      e.preventDefault();
                      const el = document.getElementById(targetId);
                      el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                      el?.focus();
                    }}
                    className="underline underline-offset-2 hover:text-ink"
                  >
                    {message}
                  </a>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate>
        <div className="grid grid-cols-1 gap-6 desktop:grid-cols-12 desktop:items-start">
          {/* Left 8 columns: 4 form sections */}
          <div className="min-w-0 space-y-6 desktop:col-span-8">
            <CategoryPicker
              selectedCategory={category}
              hasCategoryAttributes={hasCategoryAttrs}
              subTypeValue={subTypeDef ? attributes[subTypeDef.key] : undefined}
              error={visibleFieldErrors.category}
              onSelectCategory={handleSelectCategory}
              onChangeSubType={(key, value) =>
                setAttributes((prev) => ({ ...prev, [key]: value }))
              }
            />

            <PhotoUploader
              category={category}
              photos={photos}
              error={visibleFieldErrors.photos}
              onChangePhotos={setPhotos}
            />

            <DetailsSection
              category={category}
              title={title}
              description={description}
              condition={condition}
              priceType={priceType}
              priceUnit={priceUnit}
              priceRupees={priceRupees}
              salaryMinRupees={salaryMinRupees}
              salaryMaxRupees={salaryMaxRupees}
              depositRupees={depositRupees}
              attributes={attributes}
              fieldErrors={visibleFieldErrors}
              onChangeTitle={setTitle}
              onChangeDescription={setDescription}
              onChangeCondition={setCondition}
              onChangeAttribute={(key, value) =>
                setAttributes((prev) => ({ ...prev, [key]: value }))
              }
              onChangePrice={(patch) => {
                if (patch.priceType !== undefined) setPriceType(patch.priceType);
                if (patch.priceUnit !== undefined) setPriceUnit(patch.priceUnit);
                if (patch.priceRupees !== undefined) setPriceRupees(patch.priceRupees);
                if (patch.salaryMinRupees !== undefined) setSalaryMinRupees(patch.salaryMinRupees);
                if (patch.salaryMaxRupees !== undefined) setSalaryMaxRupees(patch.salaryMaxRupees);
                if (patch.depositRupees !== undefined) setDepositRupees(patch.depositRupees);
              }}
              onBlurField={handleBlurField}
            />

            <LocationSection
              city={city}
              pinCode={pinCode}
              locality={locality}
              contactPreference={contactPreference}
              maskedPhone={maskIndianPhone(user?.phoneDisplay ?? '')}
              policyAccepted={policyAccepted}
              fieldErrors={visibleFieldErrors}
              onChangeCity={setCity}
              onChangePinCode={setPinCode}
              onChangeLocality={setLocality}
              onChangeContactPreference={setContactPreference}
              onChangePolicyAccepted={setPolicyAccepted}
              onBlurField={handleBlurField}
            />
          </div>

          {/* Right 4 columns (desktop): sticky step progress + actions + posting rules */}
          <aside className="space-y-4 desktop:sticky desktop:top-32 desktop:col-span-4">
            <nav
              aria-label={tSteps('navLabel')}
              className="hidden rounded-md border border-border bg-surface p-4 desktop:block"
            >
              <ol className="space-y-1">
                {steps.map((step) => (
                  <li key={step.id}>
                    <button
                      type="button"
                      onClick={() => jumpToStep(step.id, step.headingId)}
                      className={cn(
                        'flex min-h-11 w-full items-center rounded-md px-3 text-left text-body-sm font-medium transition-colors duration-150',
                        activeStep === step.id
                          ? 'bg-primary-subtle font-bold text-primary'
                          : 'text-ink hover:bg-subtle',
                      )}
                    >
                      {step.label}
                    </button>
                  </li>
                ))}
              </ol>

              <div className="mt-4 space-y-2.5 border-t border-border pt-4">
                <Button
                  variant="secondary"
                  fullWidth
                  disabled={category === '' || isSubmitting}
                  onClick={() => setIsPreviewOpen(true)}
                >
                  <Eye className="size-4" aria-hidden="true" />
                  <span>{tActions('preview')}</span>
                </Button>

                <Button type="submit" variant="primary" size="lg" fullWidth loading={isSubmitting}>
                  {isSubmitting ? tActions('posting') : tActions('postItem')}
                </Button>
              </div>
            </nav>

            <PostingRulesCard />
          </aside>
        </div>

        {/* Sticky mobile action bar (< 1024px) */}
        <div className="sticky bottom-0 z-action-bar -mx-4 mt-6 border-t border-border bg-surface px-4 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-3 shadow-elev-1 tablet:-mx-6 tablet:px-6 desktop:hidden">
          <div className="grid grid-cols-2 gap-2.5">
            <Button
              variant="secondary"
              size="md"
              disabled={category === '' || isSubmitting}
              onClick={() => setIsPreviewOpen(true)}
            >
              <Eye className="size-4" aria-hidden="true" />
              <span>{tActions('preview')}</span>
            </Button>
            <Button type="submit" variant="primary" size="md" loading={isSubmitting}>
              {isSubmitting ? tActions('posting') : tActions('postItem')}
            </Button>
          </div>
        </div>
      </form>

      <PreviewDialog
        isOpen={isPreviewOpen}
        listing={buildPreviewListing()}
        onClose={() => setIsPreviewOpen(false)}
      />
    </div>
  );
}
