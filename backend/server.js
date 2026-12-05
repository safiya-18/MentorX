const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
const { Groq } = require('groq-sdk');

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;
const GROQ_MODEL = process.env.GROQ_MODEL || 'openai/gpt-oss-20b';

// Middleware
app.use(cors());
app.use(express.json());

// Initialize Groq
let groqClient = null;
if (process.env.GROQ_API_KEY) {
  groqClient = new Groq({ apiKey: process.env.GROQ_API_KEY });
} else {
  console.warn("WARNING: GROQ_API_KEY is not set in backend/.env");
}

// Health Check Endpoint
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', message: 'MentorX AI Backend is running securely.' });
});

const parsedMaxPromptChars = Number(process.env.MAX_PROMPT_CHARS);
const MAX_MESSAGE_LENGTH =
  Number.isFinite(parsedMaxPromptChars) && parsedMaxPromptChars > 0
    ? Math.floor(parsedMaxPromptChars)
    : 8000;

// Chat Endpoint
app.post('/api/chat', async (req, res) => {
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
      return res.status(400).json({ error: `Message exceeds the maximum allowed length of ${MAX_MESSAGE_LENGTH} characters.` });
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
    res.status(500).json({ 
      error: 'An error occurred while communicating with the AI service.',
      details: error.message 
    });
  }
});

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`MentorX AI Backend running on http://localhost:${PORT}`);
  });
}

module.exports = app;
