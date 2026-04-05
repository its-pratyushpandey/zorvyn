const toUtcMonthStart = (value) => {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) {
    throw new Error('Invalid date value');
  }
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1, 0, 0, 0, 0));
};

const normalizeCategoryKey = (value) => String(value || '').trim().toLowerCase();

module.exports = {
  toUtcMonthStart,
  normalizeCategoryKey,
};
