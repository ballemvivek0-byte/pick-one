/**
 * PICK ONE — Optional Node.js Multi-Agent Backend (Google Gemini Interactions API)
 * Run with:
 *   npm install
 *   set GEMINI_API_KEY=your_key_here   (Windows PowerShell: $env:GEMINI_API_KEY="your_key")
 *   npm start
 *
 * Uses the official @google/genai SDK (>= 3.8.0) and current Gemini models (gemini-helium).
 * Keeps your GEMINI_API_KEY safely on the server while serving the static frontend.
 */
import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { GoogleGenAI } from '@google/genai';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());
app.use(express.static(__dirname));

function getClient(apiVersion = 'v1beta') {
  const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;
  if (!apiKey) {
    throw new Error('Missing GEMINI_API_KEY environment variable.');
  }
  return new GoogleGenAI({ apiKey, httpOptions: { apiVersion } });
}

function safeJson(text) {
  if (!text) return null;
  const cleaned = String(text).trim().replace(/^```json\s*/i, '').replace(/^```\s*/i, '').replace(/```$/i, '').trim();
  try {
    return JSON.parse(cleaned);
  } catch {
    const s = cleaned.indexOf('{');
    const e = cleaned.lastIndexOf('}');
    if (s !== -1 && e > s) return JSON.parse(cleaned.slice(s, e + 1));
    return null;
  }
}

const RECOMMEND_SCHEMA = {
  type: 'object',
  properties: {
    agentNotes: {
      type: 'object',
      properties: {
        moodSense: { type: 'string' },
        loreHunter: { type: 'string' },
        criticCore: { type: 'string' },
        streamScout: { type: 'string' },
      },
    },
    picks: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          year: { type: 'integer' },
          language: { type: 'string' },
          runtime: { type: 'string' },
          rating: { type: 'number' },
          creator: { type: 'string' },
          genres: { type: 'array', items: { type: 'string' } },
          moods: { type: 'array', items: { type: 'string' } },
          hook: { type: 'string' },
          vibeNote: { type: 'string' },
          matchScore: { type: 'integer' },
          agentReason: { type: 'string' },
          platforms: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                name: { type: 'string' },
                type: { type: 'string' },
              },
            },
          },
        },
      },
    },
  },
};

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    hasKey: Boolean(process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY),
    defaultModel: 'gemini-helium',
  });
});

app.post('/api/recommend', async (req, res) => {
  try {
    const {
      category = 'movie',
      mood = 'Mind-Bending',
      language = 'Any',
      region = 'India',
      customVibe = '',
      excludeTitles = [],
      model = 'gemini-helium',
    } = req.body || {};

    const ai = getClient('v1beta');

    // Step 1: MOOD-SENSE agent decomposes the emotional target
    const moodInteraction = await ai.interactions.create({
      model,
      input: `As MOOD-SENSE (an emotion & cinema tone analyst), summarize in 2 concise sentences the exact emotional texture, pacing, and ending tone a viewer wants when asking for a "${mood}" ${category} in ${language}${customVibe ? ` with extra vibe: "${customVibe}"` : ''}.`,
      store: false,
    });
    const moodBrief = moodInteraction.output_text || `Target mood: ${mood}`;

    // Step 2: LORE-HUNTER + CRITIC-CORE + STREAM-SCOUT collaborative call with Google Search grounding
    const prompt = [
      `You are the PICK ONE multi-agent ensemble (MOOD-SENSE, LORE-HUNTER, CRITIC-CORE, STREAM-SCOUT).`,
      `MOOD-SENSE Brief: ${moodBrief}`,
      `Category: ${category} | Language: ${language} | Streaming Region: ${region}`,
      excludeTitles.length ? `Avoid these already-shown titles: ${excludeTitles.join(', ')}` : '',
      `Recommend 4 real, standout ${category} titles matching the brief (include accurate streaming platforms in ${region}).`,
      `Return valid JSON matching the schema with descending matchScore (82-99).`,
    ].filter(Boolean).join('\n');

    const ensemble = await ai.interactions.create({
      model,
      input: prompt,
      tools: [{ type: 'google_search' }],
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: RECOMMEND_SCHEMA,
      },
      store: false,
    });

    const parsed = safeJson(ensemble.output_text);
    if (!parsed || !Array.isArray(parsed.picks)) {
      return res.status(502).json({ error: 'Invalid structured output from Gemini.' });
    }
    parsed.agentNotes = {
      ...(parsed.agentNotes || {}),
      moodSense: parsed.agentNotes?.moodSense || moodBrief,
    };
    return res.json(parsed);
  } catch (err) {
    console.error('[/api/recommend]', err);
    return res.status(500).json({ error: err.message || 'Server error' });
  }
});

app.post('/api/chat', async (req, res) => {
  try {
    const {
      message,
      persona = 'ensemble',
      region = 'India',
      previousInteractionId = null,
      contextTitle = null,
      model = 'gemini-helium',
    } = req.body || {};

    if (!message || !String(message).trim()) {
      return res.status(400).json({ error: 'Message is required.' });
    }

    const ai = getClient('v1beta');
    const context = contextTitle ? `\n[User is viewing: ${contextTitle}]` : '';
    const params = {
      model,
      system_instruction: `You are PICK ONE's ${persona} AI agent. Help the user discover movies, anime, and series tailored to their mood and language. Mention which streaming platform has each title in ${region}. Keep answers crisp, evocative, and spoiler-free.`,
      input: `${message}${context}`,
      tools: [{ type: 'google_search' }],
      store: true,
    };
    if (previousInteractionId) {
      params.previous_interaction_id = previousInteractionId;
    }

    const interaction = await ai.interactions.create(params);
    res.json({
      interactionId: interaction.id,
      reply: interaction.output_text || 'No response received.',
    });
  } catch (err) {
    console.error('[/api/chat]', err);
    res.status(500).json({ error: err.message || 'Chat error' });
  }
});

app.listen(PORT, () => {
  console.log(`\n  ⚡ PICK ONE server running at http://localhost:${PORT}\n`);
});
