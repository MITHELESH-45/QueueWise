const INDIAN_MOBILE_REGEX = /^(?:\+91|91)?([6-9]\d{9})$/;

/**
 * Trims and collapses internal whitespace in a display name while preserving casing.
 *
 * @param {string} name
 * @returns {string}
 */
export function normalizeDisplayName(name) {
  if (typeof name !== 'string') {
    throw new Error('Name must be a string');
  }

  const collapsed = name.trim().replace(/\s+/g, ' ');
  if (collapsed.length === 0) {
    throw new Error('Name must not be empty');
  }

  return collapsed;
}

/**
 * Normalizes a customer name for matching (trimmed, collapsed whitespace, lowercase).
 *
 * @param {string} name
 * @returns {string}
 */
export function normalizeCustomerName(name) {
  return normalizeDisplayName(name).toLowerCase();
}

/**
 * Trims and normalizes an email address to lowercase.
 *
 * @param {string} email
 * @returns {string}
 */
export function normalizeEmail(email) {
  if (typeof email !== 'string') {
    throw new Error('Email must be a string');
  }

  const normalized = email.trim().toLowerCase();
  if (normalized.length === 0) {
    throw new Error('Email must not be empty');
  }

  return normalized;
}

/**
 * Validates and normalizes an Indian mobile number to canonical +91XXXXXXXXXX format.
 *
 * @param {string} mobile
 * @returns {string}
 */
export function normalizeIndianMobile(mobile) {
  if (typeof mobile !== 'string') {
    throw new Error('Mobile number must be a string');
  }

  const compact = mobile.trim().replace(/[\s-]+/g, '');
  const match = INDIAN_MOBILE_REGEX.exec(compact);

  if (!match) {
    throw new Error('Invalid Indian mobile number');
  }

  return `+91${match[1]}`;
}
