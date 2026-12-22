const DEFAULT_PAGE_SIZE = 10;
const MAX_PAGE_SIZE = 100;

function toInt(value, fallback) {
  const n = Number.parseInt(value, 10);
  return Number.isFinite(n) ? n : fallback;
}

/** page >= 1, 1 <= pageSize <= 100. Wartości błędne wracają do domyślnych. */
function parsePagination(query = {}) {
  let page = toInt(query.page, 1);
  let pageSize = toInt(query.pageSize, DEFAULT_PAGE_SIZE);
  if (page < 1) page = 1;
  if (pageSize < 1) pageSize = DEFAULT_PAGE_SIZE;
  if (pageSize > MAX_PAGE_SIZE) pageSize = MAX_PAGE_SIZE;
  return { page, pageSize, skip: (page - 1) * pageSize, take: pageSize };
}

/**
 * sort=pole:asc|desc. Tylko pola z białej listy, inaczej domyślne sortowanie.
 */
function parseSort(query = {}, allowed = [], fallback = { id: 'asc' }) {
  const raw = typeof query.sort === 'string' ? query.sort : '';
  const [field, dir] = raw.split(':');
  if (!allowed.includes(field)) return fallback;
  return { [field]: dir === 'desc' ? 'desc' : 'asc' };
}

function pageResult(items, total, { page, pageSize }) {
  return {
    items,
    page,
    pageSize,
    total,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  };
}

module.exports = { parsePagination, parseSort, pageResult, DEFAULT_PAGE_SIZE, MAX_PAGE_SIZE };
