import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const RUN_SPRITE_PROMPT =
  'Create a clean 2D isometric 2-frame running cycle sprite sheet for this exact chibi ninja character in the stylized vector art style of Dofus and Wakfu. Keep the exact same face, eye color, hairstyle, hair color, outfit design, outfit colors, headband, and village symbol. Arrange 2 rows (Row 1: Left stride forward; Row 2: Right stride forward) x 4 columns (1: Front-Left, 2: Front-Right, 3: Back-Left, 4: Back-Right) showing a classic anime ninja run leaning forward with arms swept back. Solid flat pure Magenta Chroma Key background (#FF00FF), NO floor shadows, NO grid lines, NO text.';

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

async function startServer() {
  const app = express();
  const port = Number(process.env.PORT) || 3000;

  app.use(express.json({ limit: '15mb' }));

  app.post('/api/generate-run-spritesheet', async (req, res) => {
    try {
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
        res.status(500).json({
          error: 'Chiave API Gemini non configurata. Controlla il pannello Settings > Secrets.',
        });
        return;
      }

      const rawDataUrl = typeof req.body?.imageDataUrl === 'string' ? req.body.imageDataUrl : '';
      const match = rawDataUrl.match(/^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=]+)$/);
      if (!match) {
        res.status(400).json({ error: 'Immagine avatar PNG non valida.' });
        return;
      }

      const mimeType = match[1] as 'image/png' | 'image/jpeg' | 'image/webp';
      const base64Data = match[2];

      const interaction = await ai.interactions.create({
        model: 'gemini-3.1-flash-lite-image',
        input: [
          {
            type: 'image',
            data: base64Data,
            mime_type: mimeType,
          },
          {
            type: 'text',
            text: RUN_SPRITE_PROMPT,
          },
        ],
        response_format: {
          type: 'image',
          aspect_ratio: '16:9',
        },
        store: false,
      });

      const outImg = interaction.output_image;
      if (!outImg?.data) {
        res.status(502).json({
          error: 'Il modello Gemini Image non ha restituito alcuna immagine.',
        });
        return;
      }

      const outMime = outImg.mime_type || 'image/png';
      res.json({
        spriteSheetDataUrl: `data:${outMime};base64,${outImg.data}`,
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Errore imprevisto durante la generazione.';
      console.error('[generate-run-spritesheet] Error:', err);
      const status =
        message.includes('429') || message.toLowerCase().includes('resource_exhausted')
          ? 429
          : message.includes('403') || message.toLowerCase().includes('permission_denied')
          ? 403
          : 500;
      res.status(status).json({ error: message });
    }
  });

  const isProd = process.env.NODE_ENV === 'production';
  const distDir = path.resolve(__dirname, 'dist');

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR !== 'true',
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.use((req, res, next) => {
      if (req.method === 'GET' && !req.path.startsWith('/api/')) {
        res.sendFile(path.join(distDir, 'index.html'));
        return;
      }
      next();
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`Shinobi Chronicles server listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
