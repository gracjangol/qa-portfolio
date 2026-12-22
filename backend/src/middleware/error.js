const { ZodError } = require('zod');
const { HttpError } = require('../lib/errors');

function notFoundHandler(_req, _res, next) {
  next(new HttpError(404, 'Nie znaleziono zasobu'));
}

// eslint-disable-next-line no-unused-vars
function errorHandler(err, _req, res, _next) {
  if (err instanceof ZodError) {
    return res.status(400).json({
      error: 'Błąd walidacji',
      details: err.issues.map((i) => ({ field: i.path.join('.'), message: i.message })),
    });
  }
  if (err instanceof HttpError) {
    return res.status(err.status).json({ error: err.message, ...(err.details ? { details: err.details } : {}) });
  }
  if (err.code === 'LIMIT_FILE_SIZE') {
    return res.status(413).json({ error: 'Plik jest za duży' });
  }
  if (err.code === 'P2002') {
    return res.status(409).json({ error: 'Rekord o takiej wartości już istnieje' });
  }
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Niepoprawny JSON' });
  }
  console.error(err);
  return res.status(500).json({ error: 'Błąd serwera' });
}

module.exports = { errorHandler, notFoundHandler };
