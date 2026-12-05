const request = require('supertest');

const mockCreate = jest.fn();

jest.mock('dotenv', () => ({
  config: jest.fn(),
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
  Object.assign(process.env, envOverrides);
  return require('../server');
}

describe('MentorX Backend API', () => {
  beforeEach(() => {
    mockCreate.mockReset();
  });

  afterEach(() => {
    delete process.env.GROQ_API_KEY;
    delete process.env.GROQ_MODEL;
    delete process.env.MAX_PROMPT_CHARS;
  });

  describe('GET /api/health', () => {
    test('returns 200 ok status', async () => {
      const app = loadAppWithEnv({ GROQ_API_KEY: 'test-key' });
      const res = await request(app).get('/api/health');
      expect(res.status).toBe(200);
      expect(res.body).toEqual({
        status: 'ok',
        message: 'MentorX AI Backend is running securely.',
      });
    });
  });

  describe('POST /api/chat validation', () => {
    test('returns 400 when message is missing', async () => {
      const app = loadAppWithEnv({ GROQ_API_KEY: 'test-key' });
      const res = await request(app).post('/api/chat').send({});
      expect(res.status).toBe(400);
      expect(res.body.error).toMatch(/Message is required/i);
    });

    test('returns 400 when message is empty whitespace', async () => {
      const app = loadAppWithEnv({ GROQ_API_KEY: 'test-key' });
      const res = await request(app).post('/api/chat').send({ message: '   ' });
      expect(res.status).toBe(400);
      expect(res.body.error).toMatch(/Message is required/i);
    });

    test('returns 400 when responseFormat is invalid', async () => {
      const app = loadAppWithEnv({ GROQ_API_KEY: 'test-key' });
      const res = await request(app)
        .post('/api/chat')
        .send({ message: 'Hello', responseFormat: 'xml' });
      expect(res.status).toBe(400);
      expect(res.body.error).toMatch(/Invalid responseFormat/i);
    });

    test('returns 400 when message exceeds default 8000 char limit', async () => {
      const app = loadAppWithEnv({ GROQ_API_KEY: 'test-key' });
      const res = await request(app)
        .post('/api/chat')
        .send({ message: 'a'.repeat(8001) });
      expect(res.status).toBe(400);
      expect(res.body.error).toMatch(/8000/);
    });

    test('WARNING-03: falls back to 8000 when MAX_PROMPT_CHARS is negative or invalid', async () => {
      const appNeg = loadAppWithEnv({ GROQ_API_KEY: 'test-key', MAX_PROMPT_CHARS: '-50' });
      mockCreate.mockResolvedValue({
        choices: [{ message: { content: 'Valid reply' } }],
      });
      const res = await request(appNeg).post('/api/chat').send({ message: 'Hello' });
      expect(res.status).toBe(200);
      expect(res.body.reply).toBe('Valid reply');

      const appNaN = loadAppWithEnv({ GROQ_API_KEY: 'test-key', MAX_PROMPT_CHARS: 'abc' });
      const res2 = await request(appNaN)
        .post('/api/chat')
        .send({ message: 'a'.repeat(8001) });
      expect(res2.status).toBe(400);
      expect(res2.body.error).toMatch(/8000/);
    });

    test('returns 500 when GROQ_API_KEY is missing', async () => {
      const app = loadAppWithEnv({});
      const res = await request(app).post('/api/chat').send({ message: 'Hello' });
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
        .send({ message: 'Return JSON', responseFormat: 'json' });

      expect(res.status).toBe(502);
      expect(res.body.error).toMatch(/empty JSON response/i);
    });

    test('returns fallback string when Groq returns empty content in text mode', async () => {
      const app = loadAppWithEnv({ GROQ_API_KEY: 'test-key' });
      mockCreate.mockResolvedValue({
        choices: [{ message: { content: '' } }],
      });

      const res = await request(app).post('/api/chat').send({ message: 'Hi' });
      expect(res.status).toBe(200);
      expect(res.body.reply).toBe('No response generated.');
    });

    test('returns 500 when Groq API throws an error', async () => {
      const consoleSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
      const app = loadAppWithEnv({ GROQ_API_KEY: 'test-key' });
      mockCreate.mockRejectedValue(new Error('Rate limit exceeded'));

      const res = await request(app).post('/api/chat').send({ message: 'Hi' });
      expect(res.status).toBe(500);
      expect(res.body.error).toMatch(/communicating with the AI service/i);
      consoleSpy.mockRestore();
    });
  });
});
