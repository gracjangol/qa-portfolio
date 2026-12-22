/**
 * CSV zgodny z RFC 4180 + ochrona przed formula injection w Excelu
 * (komórki zaczynające się od = + - @ dostają apostrof na początku).
 */
function escapeCell(value) {
  if (value === null || value === undefined) return '';
  let s = value instanceof Date ? value.toISOString() : String(value);
  if (/^[=+\-@]/.test(s)) s = `'${s}`;
  if (/[",\r\n;]/.test(s)) s = `"${s.replace(/"/g, '""')}"`;
  return s;
}

/** columns: [{ key, header, get? }] */
function toCsv(rows, columns) {
  const head = columns.map((c) => escapeCell(c.header)).join(';');
  const body = rows.map((row) =>
    columns.map((c) => escapeCell(c.get ? c.get(row) : row[c.key])).join(';'),
  );
  // BOM, żeby Excel poprawnie czytał polskie znaki
  return '\uFEFF' + [head, ...body].join('\r\n') + '\r\n';
}

module.exports = { toCsv, escapeCell };
