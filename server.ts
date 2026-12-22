import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocketServer, WebSocket } from 'ws';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: { 'User-Agent': 'aistudio-build' },
  },
});

// ---------------------------------------------------------------------------
// Real-Time Online Seminar Server State (WebSockets + WebRTC Signaling)
// ---------------------------------------------------------------------------

interface SeminarSlide {
  id: string;
  title: string;
  subtitle: string;
  bullets: string[];
  codeSnippet?: string;
}

interface SeminarParticipant {
  clientId: string;
  name: string;
  role: 'presenter' | 'audience';
  handRaised: boolean;
  joinedAt: string;
}

interface SeminarChatMessage {
  id: string;
  clientId: string;
  senderName: string;
  senderRole: 'presenter' | 'audience';
  text: string;
  isQuestion: boolean;
  timestamp: string;
}

interface SeminarPoll {
  id: string;
  question: string;
  options: Array<{ id: string; label: string; votes: number }>;
  voterChoices: Record<string, string>;
  isOpen: boolean;
}

interface PresenterMediaState {
  cameraOn: boolean;
  micOn: boolean;
  screenOn: boolean;
}

interface SeminarRoom {
  roomId: string;
  title: string;
  topic: string;
  presenterName: string;
  presenterClientId: string | null;
  createdAt: string;
  activeSlideIndex: number;
  slides: SeminarSlide[];
  media: PresenterMediaState;
  participants: Map<string, SeminarParticipant>;
  sockets: Map<string, WebSocket>;
  messages: SeminarChatMessage[];
  activePoll: SeminarPoll | null;
}

const DEFAULT_SEMINAR_SLIDES: SeminarSlide[] = [
  {
    id: 'slide-1',
    title: 'Welcome to the UNAM 2027 Engineering Computing Seminar',
    subtitle: 'School of Engineering & the Built Environment · Faculty of Agriculture, Engineering & Natural Sciences',
    bullets: [
      'Presented by Mathew Abisai, M.Eng. — Eng. José Eduardo dos Santos Campus',
      'Live interactive session with real-time audio, video, screen sharing & Q&A',
      'Use the Q&A panel or Raise Hand control at any point during the presentation',
    ],
  },
  {
    id: 'slide-2',
    title: 'Browser-Native Compilers for First-Year Engineering',
    subtitle: 'Eliminating toolchain friction in Computer Programming I & II',
    bullets: [
      'Clang 22 in WebAssembly compiles strict C11 (-Wall -Wextra -pedantic) offline in the browser',
      'JupyterLite delivers runnable Python 2027 workbooks with zero local installation',
      'Students focus on pointers, memory models, and algorithms from Day 1',
    ],
    codeSnippet: `// UNAM C Primer 2027 — Strict C11 Pointer Exercise\n#include <stdio.h>\n\nvoid swap(int *a, int *b) {\n    int tmp = *a; *a = *b; *b = tmp;\n}`,
  },
  {
    id: 'slide-3',
    title: 'Applied Computing Systems for Namibia',
    subtitle: 'From academic publishing to national road-condition monitoring',
    bullets: [
      'UNAM TeXForge: unlimited browser-native TeX Live 2026 LaTeX publishing studio',
      'National Road Mapping: Raspberry Pi edge computer vision + GIS anomaly retrieval',
      'Enongo POS & Pinky the Seller: reliable retail tills supporting eWallet & EFT',
    ],
  },
  {
    id: 'slide-4',
    title: 'Open Discussion & Student Q&A',
    subtitle: '2027 Academic Year · Module Guidance & Research Collaboration',
    bullets: [
      'Submit questions in the live Q&A sidebar or raise your hand to join discussion',
      'Book individual follow-up consultations via the Book Me spreadsheet scheduler',
      'All course primers and open-source tools live at github.com/fmsabisai',
    ],
  },
];

const seminarRooms = new Map<string, SeminarRoom>();

function sanitizeRoomId(raw: string): string {
  return raw
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9-]/g, '')
    .slice(0, 32);
}

function getOrCreateSeminarRoom(
  rawRoomId: string,
  meta?: { title?: string; topic?: string; presenterName?: string }
): SeminarRoom {
  const roomId = sanitizeRoomId(rawRoomId) || `UNAM-2027-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
  const existing = seminarRooms.get(roomId);
  if (existing) {
    if (meta?.title && !existing.presenterClientId) existing.title = meta.title.slice(0, 140);
    if (meta?.topic && !existing.presenterClientId) existing.topic = meta.topic.slice(0, 140);
    return existing;
  }

  const room: SeminarRoom = {
    roomId,
    title: (meta?.title || 'UNAM 2027 Live Computing & Engineering Seminar').slice(0, 140),
    topic: (meta?.topic || 'School of Engineering & the Built Environment').slice(0, 140),
    presenterName: (meta?.presenterName || 'Mathew Abisai').slice(0, 80),
    presenterClientId: null,
    createdAt: new Date().toISOString(),
    activeSlideIndex: 0,
    slides: DEFAULT_SEMINAR_SLIDES.map((s) => ({ ...s, bullets: [...s.bullets] })),
    media: { cameraOn: false, micOn: false, screenOn: false },
    participants: new Map(),
    sockets: new Map(),
    messages: [],
    activePoll: null,
  };

  seminarRooms.set(roomId, room);
  return room;
}

function serializeRoomState(room: SeminarRoom) {
  return {
    roomId: room.roomId,
    title: room.title,
    topic: room.topic,
    presenterName: room.presenterName,
    presenterClientId: room.presenterClientId,
    createdAt: room.createdAt,
    activeSlideIndex: room.activeSlideIndex,
    slides: room.slides,
    media: room.media,
    participants: Array.from(room.participants.values()),
    messages: room.messages.slice(-100),
    activePoll: room.activePoll
      ? {
          id: room.activePoll.id,
          question: room.activePoll.question,
          options: room.activePoll.options,
          isOpen: room.activePoll.isOpen,
        }
      : null,
  };
}

function sendJson(ws: WebSocket, payload: unknown) {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

function broadcastToRoom(room: SeminarRoom, payload: unknown, excludeClientId?: string) {
  const encoded = JSON.stringify(payload);
  for (const [cid, sock] of room.sockets.entries()) {
    if (excludeClientId && cid === excludeClientId) continue;
    if (sock.readyState === WebSocket.OPEN) {
      sock.send(encoded);
    }
  }
}

// ---------------------------------------------------------------------------
// Personal Portrait Verification Helpers (Gemini Vision)
// ---------------------------------------------------------------------------

interface CandidateImageInput {
  id: string;
  name: string;
  mimeType: string;
  base64: string;
}

interface PortraitClassification {
  id: string;
  isPersonalPortrait: boolean;
  matchesReferencePerson: boolean;
  category:
    | 'hero_portrait'
    | 'professional_gallery'
    | 'casual_personal'
    | 'other_person'
    | 'not_personal_photo';
  professionalScore: number;
  caption: string;
}

async function fetchGoogleProfileImageBase64(
  url: string
): Promise<{ base64: string; mimeType: string } | null> {
  try {
    const parsed = new URL(url);
    if (
      !parsed.hostname.endsWith('googleusercontent.com') &&
      !parsed.hostname.endsWith('ggpht.com')
    ) {
      return null;
    }
    const res = await fetch(url);
    if (!res.ok) return null;
    const contentType = res.headers.get('content-type') || 'image/jpeg';
    if (!contentType.startsWith('image/')) return null;
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.byteLength === 0 || buf.byteLength > 4 * 1024 * 1024) return null;
    return {
      base64: buf.toString('base64'),
      mimeType: contentType.split(';')[0].trim(),
    };
  } catch {
    return null;
  }
}

async function verifyGoogleBearerToken(authHeader: string | undefined): Promise<boolean> {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return false;
  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) return false;
  try {
    const res = await fetch('https://www.googleapis.com/drive/v3/about?fields=user(emailAddress)', {
      headers: { Authorization: `Bearer ${token}` },
    });
    return res.ok;
  } catch {
    return false;
  }
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '16mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  // Check active seminar room metadata (for audience opening an invite link)
  app.get('/api/seminars/:roomId', (req: Request, res: Response) => {
    const roomId = sanitizeRoomId(String(req.params.roomId || ''));
    const room = seminarRooms.get(roomId);
    if (!room) {
      return res.json({ exists: false, roomId });
    }
    return res.json({
      exists: true,
      roomId: room.roomId,
      title: room.title,
      topic: room.topic,
      presenterName: room.presenterName,
      presenterOnline: Boolean(room.presenterClientId),
      participantCount: room.participants.size,
    });
  });

  app.post('/api/find-personal-portraits', async (req: Request, res: Response) => {
    try {
      const isAuthorized = await verifyGoogleBearerToken(req.headers.authorization);
      if (!isAuthorized) {
        return res.status(401).json({
          error: 'Google Drive sign-in is required to analyze your personal photos.',
        });
      }

      if (!process.env.GEMINI_API_KEY) {
        return res.status(503).json({
          error:
            'AI photo verification service is currently unavailable. Check GEMINI_API_KEY in Settings > Secrets.',
        });
      }

      const { ownerName, referencePhotoUrl, candidates } = req.body as {
        ownerName?: string;
        referencePhotoUrl?: string | null;
        candidates?: CandidateImageInput[];
      };

      if (!Array.isArray(candidates) || candidates.length === 0) {
        return res.status(400).json({ error: 'No candidate photos provided.' });
      }

      const safeCandidates = candidates
        .slice(0, 14)
        .filter(
          (c) =>
            c &&
            typeof c.id === 'string' &&
            typeof c.base64 === 'string' &&
            c.base64.length > 0 &&
            typeof c.mimeType === 'string' &&
            c.mimeType.startsWith('image/')
        );

      if (safeCandidates.length === 0) {
        return res.status(400).json({ error: 'No valid image thumbnails to inspect.' });
      }

      const referenceImage =
        typeof referencePhotoUrl === 'string' && referencePhotoUrl.startsWith('https://')
          ? await fetchGoogleProfileImageBase64(referencePhotoUrl)
          : null;

      const inputBlocks: Array<
        | { type: 'text'; text: string }
        | { type: 'image'; mime_type: string; data: string }
      > = [];

      const personLabel = (ownerName || 'Mathew Abisai').slice(0, 80);

      inputBlocks.push({
        type: 'text',
        text: referenceImage
          ? `You are curating an official university lecturer portfolio for ${personLabel} (University of Namibia). First, inspect the REFERENCE PROFILE PHOTO below of ${personLabel}. Then inspect each numbered candidate photo from Google Drive. Your job is to strictly identify ONLY genuine personal/professional photographs of ${personLabel} himself (matching the reference face when a clear face is visible, or clearly depicting him in a professional/academic/portrait context). STRICTLY REJECT screenshots, code editors, documents, PDFs, slides, diagrams, logos, icons, cars, shops, POS screens, receipts, food, empty buildings, landscapes without him, memes, or photos of completely different people.`
          : `You are curating an official university lecturer portfolio for ${personLabel} (University of Namibia). Inspect each numbered candidate photo from Google Drive. Your job is to strictly identify ONLY genuine personal or professional portrait photographs of a lecturer/individual suitable for a personal academic portfolio (headshots, formal portraits, graduation photos, conference/lecture speaking photos, professional campus portraits). STRICTLY REJECT screenshots, code editors, documents, PDFs, slides, diagrams, logos, icons, cars, shops, POS screens, receipts, food, empty landscapes, or random objects.`,
      });

      if (referenceImage) {
        inputBlocks.push({
          type: 'text',
          text: `REFERENCE PROFILE PHOTO of ${personLabel}:`,
        });
        inputBlocks.push({
          type: 'image',
          mime_type: referenceImage.mimeType,
          data: referenceImage.base64,
        });
      }

      safeCandidates.forEach((candidate, idx) => {
        inputBlocks.push({
          type: 'text',
          text: `CANDIDATE #${idx + 1} — id: "${candidate.id}", filename: "${candidate.name.slice(0, 120)}"`,
        });
        inputBlocks.push({
          type: 'image',
          mime_type: candidate.mimeType,
          data: candidate.base64,
        });
      });

      inputBlocks.push({
        type: 'text',
        text: `Return a JSON object with a "results" array containing exactly one classification entry for every candidate id provided.
Rules:
- "hero_portrait": crisp, well-lit, professional solo portrait or formal headshot of ${personLabel} (score 8-10).
- "professional_gallery": genuine personal photo of ${personLabel} in academic, conference, formal, graduation, or smart-casual setting (score 6-10).
- "casual_personal": genuine personal photo of ${personLabel}, but more casual or candid (score 4-7).
- "other_person": photo of a different person who does not match ${personLabel} (score 1-3, isPersonalPortrait: false).
- "not_personal_photo": screenshot, logo, document, car, landscape, building, UI mockup, receipt, or non-portrait image (score 0-2, isPersonalPortrait: false).
Keep "caption" concise (under 10 words, factual, no exclamation marks).`,
      });

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: inputBlocks,
        system_instruction:
          'You are a precise academic photo curator. Never guess that a non-portrait image is a portrait. Always return strictly valid JSON matching the schema.',
        generation_config: {
          thinking_level: 'low',
        },
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              results: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    id: { type: 'string' },
                    isPersonalPortrait: { type: 'boolean' },
                    matchesReferencePerson: { type: 'boolean' },
                    category: {
                      type: 'string',
                      enum: [
                        'hero_portrait',
                        'professional_gallery',
                        'casual_personal',
                        'other_person',
                        'not_personal_photo',
                      ],
                    },
                    professionalScore: { type: 'integer' },
                    caption: { type: 'string' },
                  },
                  required: [
                    'id',
                    'isPersonalPortrait',
                    'matchesReferencePerson',
                    'category',
                    'professionalScore',
                    'caption',
                  ],
                },
              },
            },
            required: ['results'],
          },
        },
      });

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        return res.status(502).json({
          error: 'Photo analysis returned an empty response. Please try again.',
        });
      }

      const parsed = JSON.parse(rawText) as { results?: PortraitClassification[] };
      const results = Array.isArray(parsed.results) ? parsed.results : [];

      return res.json({
        usedReferencePhoto: Boolean(referenceImage),
        results,
      });
    } catch (err: unknown) {
      console.error('Error analyzing personal portraits:', err);
      const message =
        err instanceof Error ? err.message : 'Failed to analyze Google Drive photos.';
      return res.status(500).json({ error: message });
    }
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const httpServer = http.createServer(app);

  // Real WebSocket server for Live Online Seminar presentations & WebRTC signaling
  const wss = new WebSocketServer({ server: httpServer, path: '/ws/seminar' });

  wss.on('connection', (ws: WebSocket) => {
    let joinedRoom: SeminarRoom | null = null;
    let clientId: string | null = null;

    ws.on('message', (raw) => {
      try {
        const msg = JSON.parse(raw.toString()) as Record<string, unknown>;
        const type = String(msg.type || '');

        if (type === 'room:join') {
          const roomId = sanitizeRoomId(String(msg.roomId || ''));
          const requestedClientId = String(msg.clientId || `peer-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`);
          const name = String(msg.name || 'Guest').trim().slice(0, 60) || 'Guest';
          const role = msg.role === 'presenter' ? 'presenter' : 'audience';

          const room = getOrCreateSeminarRoom(roomId, {
            title: typeof msg.title === 'string' ? msg.title : undefined,
            topic: typeof msg.topic === 'string' ? msg.topic : undefined,
            presenterName: role === 'presenter' ? name : undefined,
          });

          // Remove from previous room if rejoining
          if (joinedRoom && clientId) {
            joinedRoom.sockets.delete(clientId);
            joinedRoom.participants.delete(clientId);
          }

          joinedRoom = room;
          clientId = requestedClientId;

          const participant: SeminarParticipant = {
            clientId,
            name,
            role,
            handRaised: false,
            joinedAt: new Date().toISOString(),
          };

          room.sockets.set(clientId, ws);
          room.participants.set(clientId, participant);
          if (role === 'presenter') {
            room.presenterClientId = clientId;
            room.presenterName = name;
            if (typeof msg.title === 'string' && msg.title.trim()) {
              room.title = msg.title.trim().slice(0, 140);
            }
            if (typeof msg.topic === 'string' && msg.topic.trim()) {
              room.topic = msg.topic.trim().slice(0, 140);
            }
          }

          sendJson(ws, {
            type: 'room:state',
            clientId,
            room: serializeRoomState(room),
          });

          broadcastToRoom(
            room,
            {
              type: 'participant:joined',
              participant,
              presenterClientId: room.presenterClientId,
            },
            clientId
          );
          return;
        }

        if (!joinedRoom || !clientId) return;

        // Targeted WebRTC signaling relay (offer / answer / ice-candidate / renegotiate request)
        if (
          type === 'rtc:offer' ||
          type === 'rtc:answer' ||
          type === 'rtc:ice-candidate' ||
          type === 'rtc:request-offer'
        ) {
          const targetId = String(msg.targetId || '');
          const targetSocket = joinedRoom.sockets.get(targetId);
          if (targetSocket) {
            sendJson(targetSocket, {
              type,
              fromId: clientId,
              payload: msg.payload ?? null,
            });
          }
          return;
        }

        if (type === 'media:status') {
          const participant = joinedRoom.participants.get(clientId);
          if (participant?.role === 'presenter') {
            joinedRoom.media = {
              cameraOn: Boolean(msg.cameraOn),
              micOn: Boolean(msg.micOn),
              screenOn: Boolean(msg.screenOn),
            };
            broadcastToRoom(joinedRoom, {
              type: 'media:status',
              media: joinedRoom.media,
            });
          }
          return;
        }

        if (type === 'chat:send') {
          const text = String(msg.text || '').trim().slice(0, 500);
          if (!text) return;
          const sender = joinedRoom.participants.get(clientId);
          if (!sender) return;
          const msgId = String(msg.id || `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`);
          if (joinedRoom.messages.some((m) => m.id === msgId)) return;

          const chatEntry: SeminarChatMessage = {
            id: msgId,
            clientId,
            senderName: sender.name,
            senderRole: sender.role,
            text,
            isQuestion: Boolean(msg.isQuestion),
            timestamp: new Date().toISOString(),
          };
          joinedRoom.messages.push(chatEntry);
          if (joinedRoom.messages.length > 200) {
            joinedRoom.messages = joinedRoom.messages.slice(-150);
          }
          broadcastToRoom(joinedRoom, {
            type: 'chat:message',
            message: chatEntry,
          });
          return;
        }

        if (type === 'hand:toggle') {
          const participant = joinedRoom.participants.get(clientId);
          if (!participant) return;
          participant.handRaised = !participant.handRaised;
          broadcastToRoom(joinedRoom, {
            type: 'participant:updated',
            participant,
          });
          return;
        }

        if (type === 'slide:change') {
          const participant = joinedRoom.participants.get(clientId);
          if (participant?.role !== 'presenter') return;
          const nextIndex = Number(msg.index);
          if (
            Number.isInteger(nextIndex) &&
            nextIndex >= 0 &&
            nextIndex < joinedRoom.slides.length
          ) {
            joinedRoom.activeSlideIndex = nextIndex;
            broadcastToRoom(joinedRoom, {
              type: 'slide:changed',
              activeSlideIndex: joinedRoom.activeSlideIndex,
            });
          }
          return;
        }

        if (type === 'slide:add') {
          const participant = joinedRoom.participants.get(clientId);
          if (participant?.role !== 'presenter') return;
          const title = String(msg.title || '').trim().slice(0, 120);
          const subtitle = String(msg.subtitle || '').trim().slice(0, 140);
          const rawBullets = Array.isArray(msg.bullets)
            ? msg.bullets.map((b) => String(b).trim()).filter(Boolean).slice(0, 5)
            : [];
          if (!title) return;

          const newSlide: SeminarSlide = {
            id: `slide-${Date.now()}`,
            title,
            subtitle: subtitle || joinedRoom.topic,
            bullets: rawBullets.length > 0 ? rawBullets : ['Key discussion point'],
          };
          joinedRoom.slides.push(newSlide);
          joinedRoom.activeSlideIndex = joinedRoom.slides.length - 1;
          broadcastToRoom(joinedRoom, {
            type: 'slides:synced',
            slides: joinedRoom.slides,
            activeSlideIndex: joinedRoom.activeSlideIndex,
          });
          return;
        }

        if (type === 'poll:create') {
          const participant = joinedRoom.participants.get(clientId);
          if (participant?.role !== 'presenter') return;
          const question = String(msg.question || '').trim().slice(0, 180);
          const rawOptions = Array.isArray(msg.options)
            ? msg.options.map((o) => String(o).trim().slice(0, 80)).filter(Boolean).slice(0, 4)
            : [];
          if (!question || rawOptions.length < 2) return;

          joinedRoom.activePoll = {
            id: `poll-${Date.now()}`,
            question,
            options: rawOptions.map((label, idx) => ({
              id: `opt-${idx}`,
              label,
              votes: 0,
            })),
            voterChoices: {},
            isOpen: true,
          };

          broadcastToRoom(joinedRoom, {
            type: 'poll:updated',
            activePoll: {
              id: joinedRoom.activePoll.id,
              question: joinedRoom.activePoll.question,
              options: joinedRoom.activePoll.options,
              isOpen: joinedRoom.activePoll.isOpen,
            },
          });
          return;
        }

        if (type === 'poll:vote') {
          if (!joinedRoom.activePoll || !joinedRoom.activePoll.isOpen) return;
          const optionId = String(msg.optionId || '');
          const targetOpt = joinedRoom.activePoll.options.find((o) => o.id === optionId);
          if (!targetOpt) return;

          const prevChoice = joinedRoom.activePoll.voterChoices[clientId];
          if (prevChoice === optionId) return;
          if (prevChoice) {
            const prevOpt = joinedRoom.activePoll.options.find((o) => o.id === prevChoice);
            if (prevOpt && prevOpt.votes > 0) prevOpt.votes -= 1;
          }
          joinedRoom.activePoll.voterChoices[clientId] = optionId;
          targetOpt.votes += 1;

          broadcastToRoom(joinedRoom, {
            type: 'poll:updated',
            activePoll: {
              id: joinedRoom.activePoll.id,
              question: joinedRoom.activePoll.question,
              options: joinedRoom.activePoll.options,
              isOpen: joinedRoom.activePoll.isOpen,
            },
          });
          return;
        }

        if (type === 'poll:close') {
          const participant = joinedRoom.participants.get(clientId);
          if (participant?.role !== 'presenter' || !joinedRoom.activePoll) return;
          joinedRoom.activePoll.isOpen = false;
          broadcastToRoom(joinedRoom, {
            type: 'poll:updated',
            activePoll: {
              id: joinedRoom.activePoll.id,
              question: joinedRoom.activePoll.question,
              options: joinedRoom.activePoll.options,
              isOpen: false,
            },
          });
        }
      } catch (err) {
        console.error('WebSocket message error:', err);
      }
    });

    ws.on('close', () => {
      if (!joinedRoom || !clientId) return;
      const departed = joinedRoom.participants.get(clientId);
      joinedRoom.sockets.delete(clientId);
      joinedRoom.participants.delete(clientId);
      if (joinedRoom.presenterClientId === clientId) {
        joinedRoom.presenterClientId = null;
        joinedRoom.media = { cameraOn: false, micOn: false, screenOn: false };
      }

      broadcastToRoom(joinedRoom, {
        type: 'participant:left',
        clientId,
        wasPresenter: departed?.role === 'presenter',
        presenterClientId: joinedRoom.presenterClientId,
        media: joinedRoom.media,
      });

      // Garbage-collect completely empty rooms after 20 minutes
      const roomRef = joinedRoom;
      if (roomRef.participants.size === 0) {
        setTimeout(() => {
          const current = seminarRooms.get(roomRef.roomId);
          if (current && current.participants.size === 0) {
            seminarRooms.delete(roomRef.roomId);
          }
        }, 20 * 60 * 1000);
      }
    });
  });

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`UNAM Portfolio server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
