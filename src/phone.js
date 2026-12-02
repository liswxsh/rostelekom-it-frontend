export function formatPhone(value) {
  let digits = value.replace(/\D/g, '');

  if (!digits) return '';

  if (digits.startsWith('8')) {
    digits = `7${digits.slice(1)}`;
  } else if (!digits.startsWith('7')) {
    digits = `7${digits}`;
  }

  digits = digits.slice(0, 11);
  const number = digits.slice(1);

  if (!number) return '+7';

  let formatted = `+7 (${number.slice(0, 3)}`;
  if (number.length >= 3) formatted += ')';
  if (number.length > 3) formatted += ` ${number.slice(3, 6)}`;
  if (number.length > 6) formatted += `-${number.slice(6, 8)}`;
  if (number.length > 8) formatted += `-${number.slice(8, 10)}`;

  return formatted;
}

export function normalizePhone(value) {
  return `+${value.replace(/\D/g, '')}`;
}

export function isValidPhone(value) {
  return /^\+7\d{10}$/.test(normalizePhone(value));
}
