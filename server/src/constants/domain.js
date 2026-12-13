export const BUSINESS_CATEGORIES = Object.freeze([
  'HEALTHCARE',
  'SALON_SPA',
  'BANKING',
  'RESTAURANT',
  'GOVERNMENT_SERVICES',
  'DIAGNOSTIC_CENTRE',
  'SERVICE_CENTRE',
  'OTHER',
]);

export const SERVICE_STATUSES = Object.freeze(['OPEN', 'PAUSED', 'CLOSED']);

export const TICKET_STATUSES = Object.freeze([
  'WAITING',
  'SERVING',
  'COMPLETED',
  'SKIPPED',
  'CANCELLED',
  'EXPIRED',
]);

export const TICKET_SOURCES = Object.freeze(['CUSTOMER', 'MANUAL']);

export const SERVICE_AVAILABILITY_STATUSES = Object.freeze([
  'CLOSED',
  'PAUSED',
  'DAILY_LIMIT_REACHED',
  'QUEUE_FULL',
  'AVAILABLE',
]);

export const BUSINESS_AVAILABILITY_STATUSES = Object.freeze([
  'AVAILABLE',
  'CLOSED',
  'NOT_ACCEPTING',
]);

export const ACTIVE_TICKET_STATUSES = Object.freeze(['WAITING', 'SERVING']);

export const TERMINAL_TICKET_STATUSES = Object.freeze([
  'COMPLETED',
  'CANCELLED',
  'EXPIRED',
]);
