import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer as createViteServer } from 'vite';
import type { CalendarEventDraft, HangoutResponse, TimeSlotId } from './src/types.ts';
import { buildIcsFeed } from './src/utils/calendarLogic.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT ?? 3000);
const OWNER_EMAIL = (process.env.OWNER_EMAIL ?? 'guidomontanari2001@gmail.com')
  .trim()
  .toLowerCase();
const DATA_DIR = path.resolve(__dirname, '.data');
const RESPONSES_FILE = path.join(DATA_DIR, 'responses.json');

const VALID_SLOTS = new Set<TimeSlotId>([
  'pranzo',
  'pomeriggio',
  'aperitivo',
  'cena',
  'tutto_il_giorno',
  'personalizzato',
]);

function ensureDataStore(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(RESPONSES_FILE)) {
    fs.writeFileSync(RESPONSES_FILE, '[]', 'utf-8');
  }
}

function readResponses(): HangoutResponse[] {
  ensureDataStore();
  try {
    const raw = fs.readFileSync(RESPONSES_FILE, 'utf-8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeResponses(items: HangoutResponse[]): void {
  ensureDataStore();
  fs.writeFileSync(RESPONSES_FILE, JSON.stringify(items, null, 2), 'utf-8');
}

function extractBearerToken(authHeader: string | undefined): string | null {
  if (!authHeader) return null;
  const match = /^Bearer\s+(.+)$/i.exec(authHeader.trim());
  return match ? match[1].trim() : null;
}

/**
 * Verifies that the Google OAuth access token is valid, carries Calendar permission,
 * and belongs strictly to Guido (OWNER_EMAIL).
 */
async function requireGuidoOwnerToken(
  req: express.Request,
  res: express.Response
): Promise<string | null> {
  const token = extractBearerToken(req.headers.authorization);
  if (!token) {
    res.status(401).json({ error: 'Accesso richiesto con l’account Google di Guido.' });
    return null;
  }

  try {
    // Primary verification via tokeninfo (reliable across all Google OAuth token scopes)
    const tokenInfoRes = await fetch(
      `https://oauth2.googleapis.com/tokeninfo?access_token=${encodeURIComponent(token)}`
    );

    let tokenEmail: string | undefined;
    let emailVerified = true;
    let grantedScope = '';

    if (tokenInfoRes.ok) {
      const info = (await tokenInfoRes.json()) as {
        email?: string;
        email_verified?: string | boolean;
        scope?: string;
      };
      tokenEmail = info.email?.trim().toLowerCase();
      emailVerified = info.email_verified !== 'false' && info.email_verified !== false;
      grantedScope = info.scope ?? '';
    } else if (tokenInfoRes.status === 400 || tokenInfoRes.status === 401) {
      // Fallback check via userinfo in case tokeninfo rejects format
      const userInfoRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (userInfoRes.status === 401) {
        res.status(401).json({
          error: 'Sessione Google scaduta. Riconnetti l’account di Guido.',
        });
        return null;
      }

      if (!userInfoRes.ok) {
        res.status(401).json({
          error: 'Token Google non valido o scaduto. Riconnetti l’account di Guido.',
        });
        return null;
      }

      const userinfo = (await userInfoRes.json()) as {
        email?: string;
        email_verified?: boolean;
      };
      tokenEmail = userinfo.email?.trim().toLowerCase();
      emailVerified = userinfo.email_verified !== false;
    } else {
      res.status(502).json({
        error: 'Impossibile verificare l’account Google collegato.',
      });
      return null;
    }

    if (!tokenEmail || tokenEmail !== OWNER_EMAIL || !emailVerified) {
      res.status(403).json({
        error: `Questo calendario è riservato esclusivamente a ${OWNER_EMAIL}.`,
      });
      return null;
    }

    if (grantedScope && !grantedScope.includes('calendar')) {
      res.status(403).json({
        error: 'Permesso Google Calendar non concesso. Riaccedi accettando l’accesso al calendario.',
      });
      return null;
    }

    return token;
  } catch (err) {
    console.error('Owner token verification error:', err);
    res.status(502).json({ error: 'Errore durante la verifica dell’account Google.' });
    return null;
  }
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  ensureDataStore();

  // --- Public guest endpoint: submit availability ---
  app.post('/api/responses', (req, res) => {
    const body = req.body ?? {};
    const friendName = typeof body.friendName === 'string' ? body.friendName.trim() : '';
    const datesRaw: unknown[] = Array.isArray(body.dates) ? body.dates : [];
    const dates: string[] = [
      ...new Set(
        datesRaw.filter(
          (d: unknown): d is string => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d)
        )
      ),
    ].sort();
    const timeSlot: TimeSlotId = VALID_SLOTS.has(body.timeSlot) ? body.timeSlot : 'aperitivo';
    const note = typeof body.note === 'string' ? body.note.trim().slice(0, 240) : '';
    const customStartTime =
      typeof body.customStartTime === 'string' ? body.customStartTime : undefined;
    const customEndTime =
      typeof body.customEndTime === 'string' ? body.customEndTime : undefined;

    if (!friendName || friendName.length > 60) {
      res.status(400).json({ error: 'Inserisci un nome valido (1-60 caratteri).' });
      return;
    }
    if (dates.length === 0) {
      res.status(400).json({ error: 'Seleziona almeno un giorno sul calendario.' });
      return;
    }
    if (timeSlot === 'personalizzato') {
      if (
        !customStartTime ||
        !customEndTime ||
        !/^\d{2}:\d{2}$/.test(customStartTime) ||
        !/^\d{2}:\d{2}$/.test(customEndTime) ||
        customStartTime >= customEndTime
      ) {
        res.status(400).json({ error: 'Intervallo orario personalizzato non valido.' });
        return;
      }
    }

    const created: HangoutResponse = {
      id: `resp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      friendName,
      dates,
      timeSlot,
      customStartTime: timeSlot === 'personalizzato' ? customStartTime : undefined,
      customEndTime: timeSlot === 'personalizzato' ? customEndTime : undefined,
      note,
      createdAt: new Date().toISOString(),
      syncedToCalendar: false,
    };

    const existing = readResponses();
    existing.unshift(created);
    writeResponses(existing);

    res.status(201).json({ response: created });
  });

  // Non-sensitive count summary so Guido sees pending count before signing in
  app.get('/api/responses/summary', (_req, res) => {
    const items = readResponses();
    const pendingCount = items.filter((i) => !i.syncedToCalendar).length;
    res.json({ totalCount: items.length, pendingCount });
  });

  // iCalendar subscription feed for Google Calendar "From URL"
  app.get('/api/calendar/uscite.ics', (_req, res) => {
    const items = readResponses();
    const ics = buildIcsFeed(items, 'Europe/Rome');
    res.setHeader('Content-Type', 'text/calendar; charset=utf-8');
    res.setHeader('Content-Disposition', 'inline; filename="uscite-con-guido.ics"');
    res.send(ics);
  });

  // --- Owner-only endpoints (Guido's Google account verified) ---
  app.get('/api/responses', async (req, res) => {
    const token = await requireGuidoOwnerToken(req, res);
    if (!token) return;

    const items = readResponses().sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
    res.json({ responses: items });
  });

  app.patch('/api/responses/:id/sync', async (req, res) => {
    const token = await requireGuidoOwnerToken(req, res);
    if (!token) return;

    const { id } = req.params;
    const calendarEvents = Array.isArray(req.body?.calendarEvents)
      ? req.body.calendarEvents
      : [];
    const items = readResponses();
    const idx = items.findIndex((item) => item.id === id);
    if (idx === -1) {
      res.status(404).json({ error: 'Risposta non trovata.' });
      return;
    }

    items[idx] = {
      ...items[idx],
      syncedToCalendar: true,
      syncedAt: new Date().toISOString(),
      calendarEvents,
    };
    writeResponses(items);

    res.json({ response: items[idx] });
  });

  app.delete('/api/responses/:id', async (req, res) => {
    const token = await requireGuidoOwnerToken(req, res);
    if (!token) return;

    const { id } = req.params;
    const items = readResponses();
    const filtered = items.filter((item) => item.id !== id);
    if (filtered.length === items.length) {
      res.status(404).json({ error: 'Risposta non trovata.' });
      return;
    }
    writeResponses(filtered);
    res.json({ deletedId: id });
  });

  // --- Guido's Google Calendar API Proxy ---
  app.get('/api/calendar/events', async (req, res) => {
    const token = await requireGuidoOwnerToken(req, res);
    if (!token) return;

    try {
      const timeMin = new Date(Date.now() - 1000 * 60 * 60 * 24).toISOString();
      const params = new URLSearchParams({
        timeMin,
        singleEvents: 'true',
        orderBy: 'startTime',
        maxResults: '40',
      });

      const googleRes = await fetch(
        `https://www.googleapis.com/calendar/v3/calendars/primary/events?${params.toString()}`,
        {
          headers: { Authorization: `Bearer ${token}` },
        }
      );

      const data = await googleRes.json();
      if (!googleRes.ok) {
        res.status(googleRes.status).json({
          error: data?.error?.message ?? 'Errore nel recupero degli eventi da Google Calendar.',
        });
        return;
      }

      res.json({ events: data.items ?? [] });
    } catch (err) {
      console.error('Google Calendar list error:', err);
      res.status(502).json({ error: 'Impossibile contattare Google Calendar al momento.' });
    }
  });

  app.post('/api/calendar/events', async (req, res) => {
    const token = await requireGuidoOwnerToken(req, res);
    if (!token) return;

    const drafts = Array.isArray(req.body?.events) ? (req.body.events as CalendarEventDraft[]) : [];
    if (drafts.length === 0) {
      res.status(400).json({ error: 'Nessun evento da creare.' });
      return;
    }

    try {
      const createdEvents = [];
      for (const draft of drafts) {
        const payload = {
          summary: draft.summary,
          description: draft.description,
          start: draft.start,
          end: draft.end,
          extendedProperties: draft.extendedProperties,
        };

        const googleRes = await fetch(
          'https://www.googleapis.com/calendar/v3/calendars/primary/events',
          {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${token}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify(payload),
          }
        );

        const data = await googleRes.json();
        if (!googleRes.ok) {
          res.status(googleRes.status).json({
            error: data?.error?.message ?? 'Errore nella creazione evento su Google Calendar.',
          });
          return;
        }

        createdEvents.push({
          date: draft.date,
          eventId: data.id,
          htmlLink: data.htmlLink,
        });
      }

      res.status(201).json({ createdEvents });
    } catch (err) {
      console.error('Google Calendar create error:', err);
      res.status(502).json({ error: 'Impossibile creare gli eventi su Google Calendar.' });
    }
  });

  app.delete('/api/calendar/events/:eventId', async (req, res) => {
    const token = await requireGuidoOwnerToken(req, res);
    if (!token) return;

    const { eventId } = req.params;
    try {
      const googleRes = await fetch(
        `https://www.googleapis.com/calendar/v3/calendars/primary/events/${encodeURIComponent(eventId)}`,
        {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${token}` },
        }
      );

      if (!googleRes.ok && googleRes.status !== 204) {
        const data = await googleRes.json().catch(() => ({}));
        res.status(googleRes.status).json({
          error: data?.error?.message ?? 'Errore durante la rimozione evento su Google Calendar.',
        });
        return;
      }

      res.json({ deletedEventId: eventId });
    } catch (err) {
      console.error('Google Calendar delete error:', err);
      res.status(502).json({ error: 'Impossibile rimuovere l’evento da Google Calendar.' });
    }
  });

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
