const ref = (n) => ({ $ref: `#/components/schemas/${n}` });
const json = (schema) => ({ content: { 'application/json': { schema } } });
const secured = [{ bearerAuth: [] }];
const pageParams = [
  { name: 'page', in: 'query', schema: { type: 'integer', minimum: 1 } },
  { name: 'pageSize', in: 'query', schema: { type: 'integer', minimum: 1, maximum: 100 } },
  { name: 'sort', in: 'query', schema: { type: 'string', example: 'lastName:asc' } },
];

module.exports = {
  openapi: '3.0.3',
  info: { title: 'ReservaDesk API', version: '1.0.0', description: 'Piaskownica do testów automatycznych: rezerwacje i CRM. Dane są zmyślone.' },
  servers: [{ url: '/api' }],
  components: {
    securitySchemes: { bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' } },
    schemas: {
      Error: { type: 'object', properties: { error: { type: 'string' }, details: {} } },
      Customer: { type: 'object', properties: { id: { type: 'integer' }, firstName: { type: 'string' }, lastName: { type: 'string' }, email: { type: 'string' }, phone: { type: 'string', nullable: true }, status: { type: 'string', enum: ['ACTIVE', 'INACTIVE', 'VIP'] }, notes: { type: 'string', nullable: true } } },
      Booking: { type: 'object', properties: { id: { type: 'integer' }, customerId: { type: 'integer' }, serviceId: { type: 'integer' }, staffId: { type: 'integer' }, startsAt: { type: 'string', format: 'date-time' }, endsAt: { type: 'string', format: 'date-time' }, status: { type: 'string', enum: ['PENDING', 'CONFIRMED', 'CANCELLED', 'DONE'] }, notes: { type: 'string', nullable: true } } },
      Service: { type: 'object', properties: { id: { type: 'integer' }, name: { type: 'string' }, durationMin: { type: 'integer' }, priceCents: { type: 'integer' }, active: { type: 'boolean' } } },
    },
  },
  paths: {
    '/health': { get: { summary: 'Stan usługi', responses: { 200: { description: 'OK' } } } },
    '/auth/login': { post: { summary: 'Logowanie (JWT)', requestBody: json({ type: 'object', required: ['email', 'password'], properties: { email: { type: 'string' }, password: { type: 'string' } } }), responses: { 200: { description: 'token + user' }, 401: { description: 'Złe dane' }, 429: { description: 'Limit prób' } } } },
    '/auth/me': { get: { summary: 'Bieżący użytkownik', security: secured, responses: { 200: { description: 'OK' }, 401: { description: 'Brak tokenu' } } } },
    '/auth/forgot-password': { post: { summary: 'Prośba o reset hasła (zawsze 200)', responses: { 200: { description: 'OK' } } } },
    '/auth/reset-password': { post: { summary: 'Ustawienie nowego hasła tokenem', responses: { 200: { description: 'OK' }, 400: { description: 'Token zły lub hasło słabe' } } } },
    '/auth/change-password': { post: { summary: 'Zmiana hasła', security: secured, responses: { 200: { description: 'OK' } } } },
    '/customers': {
      get: { summary: 'Lista klientów (ADMIN, STAFF)', security: secured, parameters: [...pageParams, { name: 'q', in: 'query', schema: { type: 'string' } }, { name: 'status', in: 'query', schema: { type: 'string' } }], responses: { 200: { description: 'Strona wyników' }, 403: { description: 'Rola CLIENT' } } },
      post: { summary: 'Dodaj klienta', security: secured, requestBody: json(ref('Customer')), responses: { 201: { description: 'Utworzono' }, 400: { description: 'Walidacja' }, 409: { description: 'Duplikat e-mail' } } },
    },
    '/customers/{id}': {
      get: { summary: 'Szczegóły klienta', security: secured, responses: { 200: { description: 'OK' }, 404: { description: 'Brak' } } },
      put: { summary: 'Edytuj klienta', security: secured, responses: { 200: { description: 'OK' } } },
      delete: { summary: 'Usuń klienta (ADMIN, 409 gdy ma rezerwacje)', security: secured, responses: { 204: { description: 'Usunięto' }, 409: { description: 'Ma rezerwacje' } } },
    },
    '/services': {
      get: { summary: 'Lista usług', security: secured, responses: { 200: { description: 'OK' } } },
      post: { summary: 'Dodaj usługę (ADMIN)', security: secured, requestBody: json(ref('Service')), responses: { 201: { description: 'OK' } } },
    },
    '/bookings': {
      get: { summary: 'Lista rezerwacji (CLIENT widzi tylko swoje)', security: secured, parameters: [...pageParams, { name: 'status', in: 'query', schema: { type: 'string' } }, { name: 'from', in: 'query', schema: { type: 'string' } }, { name: 'to', in: 'query', schema: { type: 'string' } }], responses: { 200: { description: 'OK' } } },
      post: { summary: 'Nowa rezerwacja (godziny 8–18 Europe/Warsaw, pon–pt, bez kolizji)', security: secured, requestBody: json(ref('Booking')), responses: { 201: { description: 'OK' }, 400: { description: 'Walidacja / poza godzinami' }, 409: { description: 'Kolizja terminu' } } },
    },
    '/bookings/{id}': {
      get: { summary: 'Szczegóły', security: secured, responses: { 200: { description: 'OK' }, 403: { description: 'Cudza rezerwacja' } } },
      patch: { summary: 'Zmiana statusu/terminu (PENDING→CONFIRMED→DONE, anulowanie)', security: secured, responses: { 200: { description: 'OK' }, 409: { description: 'Niedozwolone przejście lub kolizja' } } },
      delete: { summary: 'Usuń (ADMIN)', security: secured, responses: { 204: { description: 'OK' } } },
    },
    '/bookings/export.csv': { get: { summary: 'Eksport CSV (ADMIN, STAFF)', security: secured, responses: { 200: { description: 'text/csv' } } } },
    '/bookings/{id}/protocol.pdf': { get: { summary: 'Protokół wizyty PDF', security: secured, responses: { 200: { description: 'application/pdf' } } } },
    '/bookings/{bookingId}/attachments': { post: { summary: 'Załącznik (multipart, pole file, JPG/PNG/PDF do 2 MB)', security: secured, responses: { 201: { description: 'OK' }, 400: { description: 'Zły typ' }, 413: { description: 'Za duży' } } } },
    '/attachments/{id}/download': { get: { summary: 'Pobierz załącznik', security: secured, responses: { 200: { description: 'plik' } } } },
    '/attachments/{id}': { delete: { summary: 'Usuń załącznik (ADMIN, STAFF)', security: secured, responses: { 204: { description: 'OK' } } } },
    '/staff': { get: { summary: 'Lista pracowników', security: secured, responses: { 200: { description: 'OK' } } } },
    '/dashboard': { get: { summary: 'Liczniki (ADMIN, STAFF)', security: secured, responses: { 200: { description: 'OK' } } } },
    '/admin/users': { get: { summary: 'Użytkownicy (ADMIN)', security: secured, responses: { 200: { description: 'OK' } } }, post: { summary: 'Dodaj użytkownika (ADMIN)', security: secured, responses: { 201: { description: 'OK' } } } },
    '/admin/reminders/run': { post: { summary: 'Uruchom przypomnienia o wizytach z najbliższych 24 h', security: secured, responses: { 200: { description: '{ sent }' } } } },
    '/test/reset': { post: { summary: 'TYLKO TEST: reset i seed bazy (nagłówek x-reset-token)', responses: { 200: { description: 'OK' }, 403: { description: 'Zły token' } } } },
    '/test/outbox': { get: { summary: 'TYLKO TEST: skrzynka wychodząca (?to=)', responses: { 200: { description: 'OK' } } } },
  },
};
