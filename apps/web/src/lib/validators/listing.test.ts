import { describe, expect, it } from 'vitest';
import { maskIndianPhone, requireVerifiedMobile } from '../auth/guards';
import { LISTING_CATEGORY_IDS, type ListingCategoryId } from '../categories/attributes';
import {
  detectContactInfoWarning,
  sanitizePlainText,
  validateListingInput,
  whitelistCategoryAttributes,
  type ListingSubmissionInput,
} from './listing';

const VALID_ATTRS_BY_CATEGORY: Record<ListingCategoryId, Record<string, string | number | boolean>> = {
  mobiles: { brand: 'Apple', model: 'iPhone 14', storage: '128 GB' },
  'electronics-appliances': { brand: 'Sony', type: 'TV' },
  'computers-laptops': { brand: 'Apple', ram: '16 GB' },
  furniture: { type: 'Study Desk', material: 'Sheesham' },
  fashion: { type: 'Kurta Set', size: 'M', gender: 'Men' },
  'books-sports-hobbies': { type: 'Reference Books', authorBrand: 'Laxmikanth' },
  'bikes-scooters': { brand: 'Honda', model: 'Activa 6G', year: 2023, kmDriven: 9200, fuel: 'Petrol' },
  'cars-vehicles': {
    brand: 'Maruti',
    model: 'Swift VXi',
    year: 2021,
    kmDriven: 28000,
    fuel: 'Petrol',
    transmission: 'Manual',
  },
  properties: { propertyType: 'For Rent', bhk: '2 BHK', furnishing: 'Semi-Furnished' },
  jobs: { jobType: 'Full-time', company: 'Kaveri Cloud', locationType: 'Hybrid' },
  services: { serviceType: 'AC Servicing', pricingUnit: 'Per visit' },
  'pets-supplies': { type: 'Dog Crate', vaccinated: true },
};

function makeValidInput(category: ListingCategoryId): ListingSubmissionInput {
  return {
    category,
    imageCount: category === 'jobs' || category === 'services' ? 0 : 2,
    title: 'Well maintained item ready for local pickup',
    description: 'Clean and gently used item in great working order. Available for inspection.',
    condition: 'good',
    priceType: 'negotiable',
    priceUnit: category === 'properties' ? 'month' : 'total',
    priceRupees: category === 'jobs' ? '' : '15000',
    salaryMinRupees: category === 'jobs' ? '40000' : '',
    salaryMaxRupees: category === 'jobs' ? '60000' : '',
    depositRupees: category === 'properties' ? '50000' : '',
    attributes: VALID_ATTRS_BY_CATEGORY[category],
    city: 'Bengaluru',
    locality: 'Indiranagar',
    pinCode: '560038',
    contactPreference: 'chat_only',
    policyAccepted: true,
  };
}

describe('listing validator', () => {
  it.each(LISTING_CATEGORY_IDS)('validates complete listing input for category: %s', (cat) => {
    const result = validateListingInput(makeValidInput(cat));
    expect(result.isValid).toBe(true);
    expect(result.fieldErrors).toEqual({});
  });

  it('requires at least 1 photo for non-job/service categories and allows 0 for jobs/services', () => {
    const mobileNoPhoto = validateListingInput({ ...makeValidInput('mobiles'), imageCount: 0 });
    expect(mobileNoPhoto.isValid).toBe(false);
    expect(mobileNoPhoto.fieldErrors.photos).toBe('photosRequired');

    expect(validateListingInput({ ...makeValidInput('jobs'), imageCount: 0 }).isValid).toBe(true);
    expect(validateListingInput({ ...makeValidInput('services'), imageCount: 0 }).isValid).toBe(true);
  });

  it('enforces category-aware price rules (free, jobs salary range, properties deposit)', () => {
    const freeItem = validateListingInput({
      ...makeValidInput('furniture'),
      priceType: 'free',
      priceRupees: '0',
    });
    expect(freeItem.isValid).toBe(true);

    const badSalaryOrder = validateListingInput({
      ...makeValidInput('jobs'),
      salaryMinRupees: '80000',
      salaryMaxRupees: '50000',
    });
    expect(badSalaryOrder.isValid).toBe(false);
    expect(badSalaryOrder.fieldErrors.salaryRange).toBe('salaryRangeOrder');

    const negativeDeposit = validateListingInput({
      ...makeValidInput('properties'),
      depositRupees: '-100',
    });
    expect(negativeDeposit.isValid).toBe(false);
    expect(negativeDeposit.fieldErrors['attr.deposit']).toBe('depositInvalid');
  });

  it('whitelists category attributes and drops unknown keys or invalid enums', () => {
    const { sanitized, errors } = whitelistCategoryAttributes('cars-vehicles', {
      brand: 'Hyundai',
      model: 'Creta',
      year: 2020,
      kmDriven: 45000,
      fuel: 'Diesel',
      transmission: 'Teleport', // invalid enum
      $where: 'malicious', // unknown key must be dropped
    });

    expect(sanitized).not.toHaveProperty('$where');
    expect(sanitized.brand).toBe('Hyundai');
    expect(errors['attr.transmission']).toBe('attributeInvalid');
  });

  it('detects contact info warnings in title or description', () => {
    expect(detectContactInfoWarning('Call me at 9876543210')).toBe(true);
    expect(detectContactInfoWarning('Ping on WhatsApp for pics')).toBe(true);
    expect(detectContactInfoWarning('Email me at seller@example.com')).toBe(true);
    expect(detectContactInfoWarning('Mint condition iPhone 14 with box')).toBe(false);
  });

  it('strips control characters and validates Indian PIN codes', () => {
    expect(sanitizePlainText('Hello\u0000World\u0007!')).toBe('Hello World !');
    const badPin = validateListingInput({ ...makeValidInput('mobiles'), pinCode: '056001' });
    expect(badPin.fieldErrors.pinCode).toBe('pinInvalid');
  });
});

describe('requireVerifiedMobile guard & phone masking', () => {
  it('redirects logged-out users to /login and unverified users to /complete-profile', () => {
    expect(
      requireVerifiedMobile({ isLoggedIn: false, isMobileVerified: false, callbackUrl: '/sell' }),
    ).toEqual({ allowed: false, redirectTo: '/login?callbackUrl=%2Fsell' });

    expect(
      requireVerifiedMobile({ isLoggedIn: true, isMobileVerified: false, callbackUrl: '/sell' }),
    ).toEqual({ allowed: false, redirectTo: '/complete-profile?callbackUrl=%2Fsell' });

    expect(
      requireVerifiedMobile({ isLoggedIn: true, isMobileVerified: true, callbackUrl: '/sell' }),
    ).toEqual({ allowed: true });
  });

  it('masks Indian phone numbers safely', () => {
    expect(maskIndianPhone('+91 98765 43210')).toBe('+91 98•••••210');
  });
});
