const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
const rateLimit = require('express-rate-limit');
const { initializeApp, getApps, cert } = require('firebase-admin/app');
const { getAuth } = require('firebase-admin/auth');
const { Groq } = require('groq-sdk');

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;
const GROQ_MODEL = process.env.GROQ_MODEL || 'openai/gpt-oss-20b';

// Initialize Firebase Admin (uses FIREBASE_SERVICE_ACCOUNT_JSON or FIREBASE_PROJECT_ID / ADC)
let firebaseInitialized = getApps().length > 0;
if (!firebaseInitialized) {
  try {
    if (process.env.FIREBASE_SERVICE_ACCOUNT_JSON) {
      const serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON);
      initializeApp({
        credential: cert(serviceAccount),
      });
      firebaseInitialized = true;
    } else if (process.env.FIREBASE_PROJECT_ID) {
      initializeApp({
        projectId: process.env.FIREBASE_PROJECT_ID,
      });
      firebaseInitialized = true;
    } else if (process.env.GOOGLE_APPLICATION_CREDENTIALS) {
      initializeApp();
      firebaseInitialized = true;
    } else {
      console.warn(
        'WARNING: Firebase Admin is not configured (set FIREBASE_SERVICE_ACCOUNT_JSON, FIREBASE_PROJECT_ID, or GOOGLE_APPLICATION_CREDENTIALS). Protected endpoints will return 503.'
      );
    }
  } catch (initError) {
    console.warn('WARNING: Firebase Admin initialization failed:', initError.message);
  }
}

// Restricted CORS allowlist
const allowedOrigins = (process.env.CORS_ORIGIN || 'http://localhost:5173')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(new Error('Not allowed by CORS'));
    },
  })
);
app.use(express.json());

// Initialize Groq
let groqClient = null;
if (process.env.GROQ_API_KEY) {
  groqClient = new Groq({ apiKey: process.env.GROQ_API_KEY });
} else {
  console.warn('WARNING: GROQ_API_KEY is not set in backend/.env');
}

// Public Health Check Endpoint
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', message: 'MentorX AI Backend is running securely.' });
});

// Rate Limiter for AI Chat Endpoint
const parsedRateLimit = Number(process.env.RATE_LIMIT_MAX);
const chatRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: Number.isFinite(parsedRateLimit) && parsedRateLimit > 0 ? Math.floor(parsedRateLimit) : 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many AI requests. Please wait a moment and try again.' },
});

// Firebase ID Token Verification Middleware
const verifyFirebaseToken = async (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Authentication required. Missing Bearer token.' });
  }

  const idToken = authHeader.slice(7).trim();
  if (!idToken) {
    return res.status(401).json({ error: 'Authentication required. Empty Bearer token.' });
  }

  if (!firebaseInitialized) {
    return res.status(503).json({ error: 'Authentication service is not configured.' });
  }

  try {
    const decoded = await getAuth().verifyIdToken(idToken);
    req.user = decoded;
    return next();
  } catch {
    return res.status(401).json({ error: 'Invalid or expired authentication token.' });
  }
};

const parsedMaxPromptChars = Number(process.env.MAX_PROMPT_CHARS);
const MAX_MESSAGE_LENGTH =
  Number.isFinite(parsedMaxPromptChars) && parsedMaxPromptChars > 0
    ? Math.floor(parsedMaxPromptChars)
    : 8000;

// Protected Chat Endpoint
app.post('/api/chat', chatRateLimiter, verifyFirebaseToken, async (req, res) => {
  try {
    const { message, responseFormat = 'text' } = req.body || {};

    // Validation: Missing message
    if (!message || typeof message !== 'string' || message.trim() === '') {
      return res.status(400).json({ error: 'Message is required and must be a non-empty string.' });
    }

    // Validation: responseFormat
    if (responseFormat !== 'text' && responseFormat !== 'json') {
      return res.status(400).json({ error: "Invalid responseFormat. Expected 'text' or 'json'." });
    }

    // Validation: Missing API Key
    if (!groqClient) {
      return res.status(500).json({ error: 'Groq API is not configured on the server.' });
    }

    // Validation: Request limit (supports structured prompts with history while bounding payload)
    if (message.length > MAX_MESSAGE_LENGTH) {
      return res.status(400).json({
        error: `Message exceeds the maximum allowed length of ${MAX_MESSAGE_LENGTH} characters.`,
      });
    }

    // Build Groq completion options (force JSON only when explicitly requested)
    const completionOptions = {
      messages: [{ role: 'user', content: message }],
      model: GROQ_MODEL,
      max_tokens: 4096,
    };

    if (responseFormat === 'json') {
      completionOptions.response_format = { type: 'json_object' };
    }

    // Call Groq API
    const chatCompletion = await groqClient.chat.completions.create(completionOptions);

    const rawContent = chatCompletion.choices[0]?.message?.content;
    if (responseFormat === 'json' && (!rawContent || !rawContent.trim())) {
      return res.status(502).json({ error: 'AI service returned an empty JSON response. Please try again.' });
    }

    const reply = rawContent || 'No response generated.';

    res.json({ reply });
  } catch (error) {
    console.error('Groq API Error:', error);
    const payload = { error: 'An error occurred while communicating with the AI service.' };
    if (process.env.NODE_ENV !== 'production') {
      payload.details = error.message;
    }
    res.status(500).json(payload);
  }
});

// Clean JSON error handler for CORS rejections
app.use((err, req, res, next) => {
  if (err && err.message === 'Not allowed by CORS') {
    return res.status(403).json({ error: 'Origin not allowed by CORS policy.' });
  }
  return next(err);
});

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`MentorX AI Backend running on http://localhost:${PORT}`);
  });
}

module.exports = app;
