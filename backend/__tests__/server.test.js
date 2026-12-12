const request = require('supertest');

const mockCreate = jest.fn();
const mockVerifyIdToken = jest.fn();

jest.mock('dotenv', () => ({
  config: jest.fn(),
}));

jest.mock('firebase-admin/app', () => ({
  getApps: jest.fn(() => []),
  initializeApp: jest.fn(),
  cert: jest.fn(),
}));

jest.mock('firebase-admin/auth', () => ({
  getAuth: jest.fn(() => ({
    verifyIdToken: mockVerifyIdToken,
  })),
}));

jest.mock('groq-sdk', () => ({
  Groq: jest.fn().mockImplementation(() => ({
    chat: {
      completions: {
        create: mockCreate,
      },
    },
  })),
}));

function loadAppWithEnv(envOverrides = {}) {
  jest.resetModules();
  delete process.env.GROQ_API_KEY;
  delete process.env.GROQ_MODEL;
  delete process.env.MAX_PROMPT_CHARS;
  delete process.env.CORS_ORIGIN;
  delete process.env.RATE_LIMIT_MAX;
  delete process.env.FIREBASE_PROJECT_ID;
  delete process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  delete process.env.GOOGLE_APPLICATION_CREDENTIALS;
  const merged = { FIREBASE_PROJECT_ID: 'test-project', ...envOverrides };
  for (const [key, value] of Object.entries(merged)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
  return require('../server');
}

const AUTH_HEADER = 'Bearer valid-test-token';

describe('MentorX Backend API', () => {
  beforeEach(() => {
    mockCreate.mockReset();
    mockVerifyIdToken.mockReset();
    mockVerifyIdToken.mockResolvedValue({ uid: 'user-123', email: 'student@example.com' });
  });

  afterEach(() => {
    delete process.env.GROQ_API_KEY;
    delete process.env.GROQ_MODEL;
    delete process.env.MAX_PROMPT_CHARS;
    delete process.env.CORS_ORIGIN;
    delete process.env.RATE_LIMIT_MAX;
  });

  describe('GET /api/health', () => {
    test('remains publicly accessible without auth token and returns 200 ok', async () => {
      const app = loadAppWithEnv({ GROQ_API_KEY: 'test-key' });
      const res = await request(app).get('/api/health');
      expect(res.status).toBe(200);
      expect(res.body).toEqual({
        status: 'ok',
        message: 'MentorX AI Backend is running securely.',
      });
    });
  });

  describe('POST /api/chat security (Auth, Rate Limit, CORS)', () => {
    test('returns 401 when Authorization header is missing', async () => {
      const app = loadAppWithEnv({ GROQ_API_KEY: 'test-key' });
      const res = await request(app).post('/api/chat').send({ message: 'Hello' });
      expect(res.status).toBe(401);
      expect(res.body.error).toMatch(/Authentication required/i);
    });

    test('returns 503 when Firebase Admin configuration is missing', async () => {
      const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});
      const app = loadAppWithEnv({ GROQ_API_KEY: 'test-key', FIREBASE_PROJECT_ID: undefined });
      const res = await request(app)
        .post('/api/chat')
        .set('Authorization', AUTH_HEADER)
        .send({ message: 'Hello' });
      expect(res.status).toBe(503);
      expect(res.body.error).toMatch(/Authentication service is not configured/i);
      warnSpy.mockRestore();
    });

    test('returns 401 when Firebase ID token verification fails', async () => {
      mockVerifyIdToken.mockRejectedValueOnce(new Error('Token expired'));
      const app = loadAppWithEnv({ GROQ_API_KEY: 'test-key' });
      const res = await request(app)
        .post('/api/chat')
        .set('Authorization', 'Bearer invalid-token')
        .send({ message: 'Hello' });
      expect(res.status).toBe(401);
      expect(res.body.error).toMatch(/Invalid or expired/i);
    });

    test('enforces rate limit on /api/chat', async () => {
      const app = loadAppWithEnv({ GROQ_API_KEY: 'test-key', RATE_LIMIT_MAX: '2' });
      mockCreate.mockResolvedValue({ choices: [{ message: { content: 'OK' } }] });

      const r1 = await request(app).post('/api/chat').set('Authorization', AUTH_HEADER).send({ message: '1' });
      const r2 = await request(app).post('/api/chat').set('Authorization', AUTH_HEADER).send({ message: '2' });
      const r3 = await request(app).post('/api/chat').set('Authorization', AUTH_HEADER).send({ message: '3' });

      expect(r1.status).toBe(200);
      expect(r2.status).toBe(200);
      expect(r3.status).toBe(429);
      expect(r3.body.error).toMatch(/Too many AI requests/i);
    });

    test('rejects disallowed CORS origin with 403 and allows configured origin', async () => {
      const app = loadAppWithEnv({
        GROQ_API_KEY: 'test-key',
        CORS_ORIGIN: 'http://localhost:5173',
      });

      const blocked = await request(app)
        .get('/api/health')
        .set('Origin', 'https://evil.example.com');
      expect(blocked.status).toBe(403);

      const allowed = await request(app)
        .get('/api/health')
        .set('Origin', 'http://localhost:5173');
      expect(allowed.status).toBe(200);
      expect(allowed.headers['access-control-allow-origin']).toBe('http://localhost:5173');
    });
  });

  describe('POST /api/chat validation', () => {
    test('returns 400 when message is missing', async () => {
      const app = loadAppWithEnv({ GROQ_API_KEY: 'test-key' });
      const res = await request(app).post('/api/chat').set('Authorization', AUTH_HEADER).send({});
      expect(res.status).toBe(400);
      expect(res.body.error).toMatch(/Message is required/i);
    });

    test('returns 400 when message is empty whitespace', async () => {
      const app = loadAppWithEnv({ GROQ_API_KEY: 'test-key' });
      const res = await request(app).post('/api/chat').set('Authorization', AUTH_HEADER).send({ message: '   ' });
      expect(res.status).toBe(400);
      expect(res.body.error).toMatch(/Message is required/i);
    });

    test('returns 400 when responseFormat is invalid', async () => {
      const app = loadAppWithEnv({ GROQ_API_KEY: 'test-key' });
      const res = await request(app)
        .post('/api/chat')
        .set('Authorization', AUTH_HEADER)
        .send({ message: 'Hello', responseFormat: 'xml' });
      expect(res.status).toBe(400);
      expect(res.body.error).toMatch(/Invalid responseFormat/i);
    });

    test('returns 400 when message exceeds default 8000 char limit', async () => {
      const app = loadAppWithEnv({ GROQ_API_KEY: 'test-key' });
      const res = await request(app)
        .post('/api/chat')
        .set('Authorization', AUTH_HEADER)
        .send({ message: 'a'.repeat(8001) });
      expect(res.status).toBe(400);
      expect(res.body.error).toMatch(/8000/);
    });

    test('WARNING-03: falls back to 8000 when MAX_PROMPT_CHARS is negative or invalid', async () => {
      const appNeg = loadAppWithEnv({ GROQ_API_KEY: 'test-key', MAX_PROMPT_CHARS: '-50' });
      mockCreate.mockResolvedValue({
        choices: [{ message: { content: 'Valid reply' } }],
      });
      const res = await request(appNeg).post('/api/chat').set('Authorization', AUTH_HEADER).send({ message: 'Hello' });
      expect(res.status).toBe(200);
      expect(res.body.reply).toBe('Valid reply');

      const appNaN = loadAppWithEnv({ GROQ_API_KEY: 'test-key', MAX_PROMPT_CHARS: 'abc' });
      const res2 = await request(appNaN)
        .post('/api/chat')
        .set('Authorization', AUTH_HEADER)
        .send({ message: 'a'.repeat(8001) });
      expect(res2.status).toBe(400);
      expect(res2.body.error).toMatch(/8000/);
    });

    test('returns 500 when GROQ_API_KEY is missing', async () => {
      const app = loadAppWithEnv({});
      const res = await request(app).post('/api/chat').set('Authorization', AUTH_HEADER).send({ message: 'Hello' });
      expect(res.status).toBe(500);
      expect(res.body.error).toMatch(/Groq API is not configured/i);
    });
  });

  describe('POST /api/chat Groq responses', () => {
    test('returns plain-text/Markdown reply when responseFormat is omitted', async () => {
      const app = loadAppWithEnv({ GROQ_API_KEY: 'test-key' });
      mockCreate.mockResolvedValue({
        choices: [{ message: { content: '**3NF** removes transitive dependencies.' } }],
      });

      const res = await request(app)
        .post('/api/chat')
        .set('Authorization', AUTH_HEADER)
        .send({ message: 'Explain 3NF' });

      expect(res.status).toBe(200);
      expect(res.body.reply).toBe('**3NF** removes transitive dependencies.');
      expect(mockCreate).toHaveBeenCalledWith(
        expect.objectContaining({
          model: 'openai/gpt-oss-20b',
          max_tokens: 4096,
        })
      );
      expect(mockCreate.mock.calls[0][0].response_format).toBeUndefined();
    });

    test('returns JSON reply and sets response_format when responseFormat is json', async () => {
      const app = loadAppWithEnv({ GROQ_API_KEY: 'test-key' });
      const payload = JSON.stringify({
        question: 'What is 2+2?',
        options: ['1', '2', '3', '4'],
        correctIndex: 3,
        explanation: '2+2=4',
      });
      mockCreate.mockResolvedValue({
        choices: [{ message: { content: payload } }],
      });

      const res = await request(app)
        .post('/api/chat')
        .set('Authorization', AUTH_HEADER)
        .send({ message: 'Return JSON', responseFormat: 'json' });

      expect(res.status).toBe(200);
      expect(JSON.parse(res.body.reply).correctIndex).toBe(3);
      expect(mockCreate).toHaveBeenCalledWith(
        expect.objectContaining({
          response_format: { type: 'json_object' },
        })
      );
    });

    test('INFO-01: returns 502 when Groq returns empty content in json mode', async () => {
      const app = loadAppWithEnv({ GROQ_API_KEY: 'test-key' });
      mockCreate.mockResolvedValue({
        choices: [{ message: { content: '   ' } }],
      });

      const res = await request(app)
        .post('/api/chat')
        .set('Authorization', AUTH_HEADER)
        .send({ message: 'Return JSON', responseFormat: 'json' });

      expect(res.status).toBe(502);
      expect(res.body.error).toMatch(/empty JSON response/i);
    });

    test('returns fallback string when Groq returns empty content in text mode', async () => {
      const app = loadAppWithEnv({ GROQ_API_KEY: 'test-key' });
      mockCreate.mockResolvedValue({
        choices: [{ message: { content: '' } }],
      });

      const res = await request(app).post('/api/chat').set('Authorization', AUTH_HEADER).send({ message: 'Hi' });
      expect(res.status).toBe(200);
      expect(res.body.reply).toBe('No response generated.');
    });

    test('returns 500 when Groq API throws an error', async () => {
      const consoleSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
      const app = loadAppWithEnv({ GROQ_API_KEY: 'test-key' });
      mockCreate.mockRejectedValue(new Error('Rate limit exceeded'));

      const res = await request(app).post('/api/chat').set('Authorization', AUTH_HEADER).send({ message: 'Hi' });
      expect(res.status).toBe(500);
      expect(res.body.error).toMatch(/communicating with the AI service/i);
      consoleSpy.mockRestore();
    });
  });
});
