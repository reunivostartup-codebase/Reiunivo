// Shared validation rules. Use these everywhere (forms, mock API, future register page).

// name@domain.tld : a local part, one "@", at least one dot in the domain, 2+ letter ending.
export const EMAIL_REGEX = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}$/;

// Mobile number: digits only, exactly 10 (no +, spaces or dashes).
export const MOBILE_LENGTH = 10;
export const MOBILE_REGEX = new RegExp(`^\\d{${MOBILE_LENGTH}}$`);

// For typing: keep only digits and stop at 10, so letters and symbols can't be entered.
export const onlyDigits = (value = '') => value.replace(/\D/g, '').slice(0, MOBILE_LENGTH);
export const normalizeMobile = (value = '') => value.trim();

export const isEmail = (value = '') => EMAIL_REGEX.test(value.trim());
export const isMobile = (value = '') => MOBILE_REGEX.test(normalizeMobile(value));
