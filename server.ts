import 'dotenv/config';
import crypto from 'crypto';
import fs from 'fs';
import http from 'http';
import path from 'path';
import express, { Request, Response, NextFunction } from 'express';
import { WebSocketServer, WebSocket } from 'ws';
import {
  GoogleGenAI,
  ThinkingLevel,
  Type,
} from '@google/genai';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import {
  AiConverseRequest,
  AiConverseResponse,
  COMPLAINT_CATEGORIES,
  COMPLAINT_STATUSES,
  ComplaintCategory,
  ComplaintRecord,
  ComplaintStatus,
  Language,
  MapsGroundingPlace,
  RealtimeComplaintEvent,
} from './src/types';

const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const COMPLAINTS_FILE = path.resolve(DATA_DIR, 'complaints.json');
const AUTH_FILE = path.resolve(DATA_DIR, 'authority_auth.json');
const DELETE_TOKENS_FILE = path.resolve(DATA_DIR, 'delete_tokens.json');

function assertConfinedPath(targetPath: string): string {
  const resolved = path.resolve(targetPath);
  if (!resolved.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Invalid storage path');
  }
  return resolved;
}

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

const SEED_COMPLAINTS: ComplaintRecord[] = [
  {
    id: 'JS1001',
    category: 'No water supply',
    location: 'Mandya, near Bus Stand',
    duration: '3 days',
    description: 'No municipal water supply in the street near Mandya bus stand for three days.',
    rawTranscript: 'There has been no water supply in my street for three days near Mandya bus stand.',
    language: 'en',
    status: 'In Progress',
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 30).toISOString(),
    updatedAt: new Date(Date.now() - 1000 * 60 * 60 * 6).toISOString(),
  },
  {
    id: 'JS1002',
    category: 'No water supply',
    location: 'Mandya Bus Stand 2nd Cross',
    duration: '3 days',
    description: 'Taps have been completely dry since Monday morning in 2nd Cross near Mandya bus stand.',
    rawTranscript: 'ಮಂಡ್ಯ ಬಸ್ ಸ್ಟ್ಯಾಂಡ್ ಎರಡನೇ ಕ್ರಾಸ್‌ನಲ್ಲಿ ಮೂರು ದಿನದಿಂದ ನೀರು ಬರುತ್ತಿಲ್ಲ.',
    language: 'kn',
    status: 'Submitted',
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 22).toISOString(),
    updatedAt: new Date(Date.now() - 1000 * 60 * 60 * 22).toISOString(),
  },
  {
    id: 'JS1003',
    category: 'No water supply',
    location: 'Mandya, opposite Bus Stand Market',
    duration: '2 days',
    description: 'Morning water supply stopped for all houses opposite the bus stand market.',
    rawTranscript: 'ಮಂಡ್ಯ ಬಸ್ ಸ್ಟ್ಯಾಂಡ್ ಮಾರ್ಕೆಟ್ ಎದುರು ಎರಡು ದಿನದಿಂದ ನೀರಿನ ಪೂರೈಕೆ ನಿಂತಿದೆ.',
    language: 'kn',
    status: 'Submitted',
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 14).toISOString(),
    updatedAt: new Date(Date.now() - 1000 * 60 * 60 * 14).toISOString(),
  },
  {
    id: 'JS1004',
    category: 'Pipeline leakage',
    location: 'Vijayanagar 2nd Stage, Mysuru',
    duration: 'Since yesterday morning',
    description: 'Main drinking water pipeline has burst near the corner grocery shop and water is flooding the road.',
    rawTranscript: 'Vijayanagar 2nd Stage Mysuru main road pipeline is leaking badly since yesterday.',
    language: 'en',
    status: 'In Progress',
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 18).toISOString(),
    updatedAt: new Date(Date.now() - 1000 * 60 * 60 * 3).toISOString(),
  },
  {
    id: 'JS1005',
    category: 'Pipeline leakage',
    location: 'Vijayanagar Water Tank Road, Mysuru',
    duration: '1 day',
    description: 'Continuous underground water leakage near the overhead tank road.',
    rawTranscript: 'ಮೈಸೂರು ವಿಜಯನಗರ ವಾಟರ್ ಟ್ಯಾಂಕ್ ರಸ್ತೆಯಲ್ಲಿ ಪೈಪ್ ಸೋರಿಕೆಯಾಗುತ್ತಿದೆ.',
    language: 'kn',
    status: 'Submitted',
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 9).toISOString(),
    updatedAt: new Date(Date.now() - 1000 * 60 * 60 * 9).toISOString(),
  },
  {
    id: 'JS1006',
    category: 'Dirty or contaminated water',
    location: 'Malviya Nagar Sector 4, Jaipur',
    duration: '2 days',
    description: 'Muddy brown water with a foul smell is coming through household taps.',
    rawTranscript: 'जयपुर मालवीय नगर सेक्टर 4 में दो दिन से नल से गंदा और बदबूदार पानी आ रहा है।',
    language: 'hi',
    status: 'Submitted',
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 11).toISOString(),
    updatedAt: new Date(Date.now() - 1000 * 60 * 60 * 11).toISOString(),
  },
  {
    id: 'JS1007',
    category: 'Dirty or contaminated water',
    location: 'Malviya Nagar Main Market, Jaipur',
    duration: '2 days',
    description: 'Drinking water appears cloudy and contaminated in lanes around Malviya Nagar market.',
    rawTranscript: 'जयपुर मालवीय नगर मेन मार्केट के पास पीने का पानी गंदा आ रहा है।',
    language: 'hi',
    status: 'In Progress',
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 7).toISOString(),
    updatedAt: new Date(Date.now() - 1000 * 60 * 60 * 2).toISOString(),
  },
  {
    id: 'JS1008',
    category: 'Low water pressure',
    location: 'Lanka Chowk, Varanasi',
    duration: '4 days',
    description: 'Water pressure is extremely low during morning supply hours and does not reach upper floors.',
    rawTranscript: 'वाराणसी लंका चौक में चार दिन से पानी का प्रेशर बहुत कम आ रहा है।',
    language: 'hi',
    status: 'Resolved',
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 72).toISOString(),
    updatedAt: new Date(Date.now() - 1000 * 60 * 60 * 12).toISOString(),
  },
];

// Optional Supabase client (server-side only via environment variables)
const supabaseUrl = process.env.SUPABASE_URL?.trim() || '';
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() || '';
const supabase: SupabaseClient | null =
  supabaseUrl && supabaseServiceKey ? createClient(supabaseUrl, supabaseServiceKey) : null;

interface SupabaseComplaintRow {
  id: string;
  description: string;
  raw_transcript: string;
  category: ComplaintCategory;
  location: string;
  formatted_address?: string | null;
  lat?: number | null;
  lng?: number | null;
  duration: string;
  language: Language;
  status: ComplaintStatus;
  created_at: string;
  updated_at: string;
}

function mapRowToComplaint(row: SupabaseComplaintRow): ComplaintRecord {
  return {
    id: row.id,
    description: row.description,
    rawTranscript: row.raw_transcript,
    category: row.category,
    location: row.location,
    formattedAddress: row.formatted_address ?? undefined,
    lat: typeof row.lat === 'number' ? row.lat : undefined,
    lng: typeof row.lng === 'number' ? row.lng : undefined,
    duration: row.duration,
    language: row.language,
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function readLocalComplaints(): ComplaintRecord[] {
  ensureDataDir();
  const safePath = assertConfinedPath(COMPLAINTS_FILE);
  if (!fs.existsSync(safePath)) {
    fs.writeFileSync(safePath, JSON.stringify(SEED_COMPLAINTS, null, 2), 'utf8');
    return [...SEED_COMPLAINTS];
  }
  try {
    const raw = fs.readFileSync(safePath, 'utf8');
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed as ComplaintRecord[];
    }
  } catch {
    // Re-seed if corrupted
  }
  fs.writeFileSync(safePath, JSON.stringify(SEED_COMPLAINTS, null, 2), 'utf8');
  return [...SEED_COMPLAINTS];
}

function writeLocalComplaints(records: ComplaintRecord[]): void {
  ensureDataDir();
  const safePath = assertConfinedPath(COMPLAINTS_FILE);
  fs.writeFileSync(safePath, JSON.stringify(records, null, 2), 'utf8');
}

// --- Citizen Delete Token Store (hashed tokens for deleting mistaken complaints) ---
function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value).digest('hex');
}

function readDeleteTokenMap(): Record<string, string> {
  try {
    const safePath = assertConfinedPath(DELETE_TOKENS_FILE);
    if (!fs.existsSync(safePath)) return {};
    const parsed = JSON.parse(fs.readFileSync(safePath, 'utf8'));
    if (parsed && typeof parsed === 'object') {
      return parsed as Record<string, string>;
    }
  } catch {
    return {};
  }
  return {};
}

function writeDeleteTokenMap(map: Record<string, string>): void {
  ensureDataDir();
  const safePath = assertConfinedPath(DELETE_TOKENS_FILE);
  fs.writeFileSync(safePath, JSON.stringify(map, null, 2), 'utf8');
}

function registerDeleteTokenForComplaint(id: string): string {
  const token = crypto.randomBytes(16).toString('hex');
  const map = readDeleteTokenMap();
  map[id.toUpperCase()] = sha256Hex(token);
  writeDeleteTokenMap(map);
  return token;
}

function verifyCitizenDeleteToken(id: string, providedToken: string): boolean {
  if (!providedToken) return false;
  const map = readDeleteTokenMap();
  const storedHash = map[id.toUpperCase()];
  if (!storedHash) return false;
  const candidate = Buffer.from(sha256Hex(providedToken), 'hex');
  const expected = Buffer.from(storedHash, 'hex');
  if (candidate.length !== expected.length) return false;
  return crypto.timingSafeEqual(candidate, expected);
}

function clearDeleteTokenForComplaint(id: string): void {
  const map = readDeleteTokenMap();
  if (map[id.toUpperCase()]) {
    delete map[id.toUpperCase()];
    writeDeleteTokenMap(map);
  }
}

// --- Transient in-memory Geocoding cache (within ToS 30-day limits, never LLM-sourced) ---
interface GeocodeResult {
  lat: number;
  lng: number;
  formattedAddress: string;
}

const geocodeCache = new Map<string, GeocodeResult>();

function getGoogleMapsApiKey(): string {
  return (
    process.env.GOOGLE_MAPS_API_KEY?.trim() ||
    process.env.VITE_GOOGLE_MAPS_API_KEY?.trim() ||
    ''
  );
}

async function geocodeIndianLocation(
  locationQuery: string,
): Promise<{ result: GeocodeResult | null; quotaExceeded?: boolean }> {
  const normalized = locationQuery.trim().toLowerCase();
  if (!normalized) return { result: null };
  const cached = geocodeCache.get(normalized);
  if (cached) return { result: cached };

  const apiKey = getGoogleMapsApiKey();
  if (!apiKey) return { result: null };

  const url = new URL('https://maps.googleapis.com/maps/api/geocode/json');
  url.searchParams.set('address', locationQuery.trim());
  url.searchParams.set('region', 'in');
  url.searchParams.set('components', 'country:IN');
  url.searchParams.set('key', apiKey);

  const response = await fetch(url.toString());
  if (response.status === 429) {
    return { result: null, quotaExceeded: true };
  }
  if (!response.ok) {
    return { result: null };
  }
  const data = (await response.json()) as {
    status: string;
    results?: Array<{
      formatted_address?: string;
      geometry?: { location?: { lat: number; lng: number } };
    }>;
  };

  if (data.status === 'OVER_QUERY_LIMIT' || data.status === 'OVER_DAILY_LIMIT') {
    return { result: null, quotaExceeded: true };
  }

  const first = data.results?.[0];
  const loc = first?.geometry?.location;
  if (data.status === 'OK' && loc && typeof loc.lat === 'number' && typeof loc.lng === 'number') {
    const resolved: GeocodeResult = {
      lat: loc.lat,
      lng: loc.lng,
      formattedAddress: first.formatted_address || locationQuery.trim(),
    };
    geocodeCache.set(normalized, resolved);
    return { result: resolved };
  }
  return { result: null };
}

async function reverseGeocodeCoords(
  lat: number,
  lng: number,
): Promise<{ formattedAddress: string | null; quotaExceeded?: boolean }> {
  const apiKey = getGoogleMapsApiKey();
  if (!apiKey) return { formattedAddress: null };

  const url = new URL('https://maps.googleapis.com/maps/api/geocode/json');
  url.searchParams.set('latlng', `${lat},${lng}`);
  url.searchParams.set('key', apiKey);

  const response = await fetch(url.toString());
  if (response.status === 429) {
    return { formattedAddress: null, quotaExceeded: true };
  }
  if (!response.ok) return { formattedAddress: null };

  const data = (await response.json()) as {
    status: string;
    results?: Array<{ formatted_address?: string }>;
  };

  if (data.status === 'OVER_QUERY_LIMIT' || data.status === 'OVER_DAILY_LIMIT') {
    return { formattedAddress: null, quotaExceeded: true };
  }

  return { formattedAddress: data.results?.[0]?.formatted_address || null };
}

// --- Storage Operations ---
async function listAllComplaints(): Promise<ComplaintRecord[]> {
  if (supabase) {
    const { data, error } = await supabase
      .from('complaints')
      .select('*')
      .order('created_at', { ascending: false });
    if (error) {
      throw new Error(`Supabase read failed: ${error.message}`);
    }
    return ((data ?? []) as SupabaseComplaintRow[]).map(mapRowToComplaint);
  }
  return readLocalComplaints().sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );
}

async function findComplaintById(id: string): Promise<ComplaintRecord | null> {
  const cleanId = id.trim().toUpperCase();
  if (supabase) {
    const { data, error } = await supabase
      .from('complaints')
      .select('*')
      .eq('id', cleanId)
      .maybeSingle();
    if (error) {
      throw new Error(`Supabase lookup failed: ${error.message}`);
    }
    return data ? mapRowToComplaint(data as SupabaseComplaintRow) : null;
  }
  const all = readLocalComplaints();
  return all.find((c) => c.id.toUpperCase() === cleanId) || null;
}

function computeNextId(existing: ComplaintRecord[]): string {
  let maxNum = 1000;
  for (const item of existing) {
    const match = item.id.match(/^JS(\d+)$/i);
    if (match) {
      const n = Number(match[1]);
      if (Number.isFinite(n) && n > maxNum) {
        maxNum = n;
      }
    }
  }
  return `JS${maxNum + 1}`;
}

async function updateComplaintGeo(
  id: string,
  geo: GeocodeResult,
): Promise<ComplaintRecord | null> {
  const cleanId = id.trim().toUpperCase();
  if (supabase) {
    // Only update if columns exist; ignore schema mismatch cleanly
    const { data, error } = await supabase
      .from('complaints')
      .update({
        lat: geo.lat,
        lng: geo.lng,
        formatted_address: geo.formattedAddress,
      })
      .eq('id', cleanId)
      .select('*')
      .maybeSingle();
    if (error || !data) return null;
    return mapRowToComplaint(data as SupabaseComplaintRow);
  }

  const all = readLocalComplaints();
  const idx = all.findIndex((c) => c.id.toUpperCase() === cleanId);
  if (idx === -1) return null;
  all[idx] = {
    ...all[idx],
    lat: geo.lat,
    lng: geo.lng,
    formattedAddress: geo.formattedAddress,
  };
  writeLocalComplaints(all);
  return all[idx];
}

async function insertComplaint(input: {
  category: ComplaintCategory;
  location: string;
  duration: string;
  description: string;
  rawTranscript: string;
  language: Language;
  lat?: number;
  lng?: number;
  formattedAddress?: string;
}): Promise<{ complaint: ComplaintRecord; deleteToken: string }> {
  const now = new Date().toISOString();
  const existing = await listAllComplaints();
  const newId = computeNextId(existing);

  const record: ComplaintRecord = {
    id: newId,
    category: input.category,
    location: input.location,
    formattedAddress: input.formattedAddress,
    lat: typeof input.lat === 'number' && Number.isFinite(input.lat) ? input.lat : undefined,
    lng: typeof input.lng === 'number' && Number.isFinite(input.lng) ? input.lng : undefined,
    duration: input.duration || 'Not specified',
    description: input.description,
    rawTranscript: input.rawTranscript,
    language: input.language,
    status: 'Submitted',
    createdAt: now,
    updatedAt: now,
  };

  if (supabase) {
    const insertPayload: Record<string, unknown> = {
      id: record.id,
      category: record.category,
      location: record.location,
      duration: record.duration,
      description: record.description,
      raw_transcript: record.rawTranscript,
      language: record.language,
      status: record.status,
      created_at: record.createdAt,
      updated_at: record.updatedAt,
    };
    const { data, error } = await supabase
      .from('complaints')
      .insert(insertPayload)
      .select('*')
      .single();

    if (error) {
      throw new Error(`Supabase insert failed: ${error.message}`);
    }
    const created = mapRowToComplaint(data as SupabaseComplaintRow);
    const deleteToken = registerDeleteTokenForComplaint(created.id);
    return { complaint: created, deleteToken };
  }

  const all = readLocalComplaints();
  all.unshift(record);
  writeLocalComplaints(all);
  const deleteToken = registerDeleteTokenForComplaint(record.id);
  return { complaint: record, deleteToken };
}

async function setComplaintStatus(
  id: string,
  status: ComplaintStatus,
): Promise<ComplaintRecord | null> {
  const cleanId = id.trim().toUpperCase();
  const now = new Date().toISOString();

  if (supabase) {
    const { data, error } = await supabase
      .from('complaints')
      .update({ status, updated_at: now })
      .eq('id', cleanId)
      .select('*')
      .maybeSingle();
    if (error) {
      throw new Error(`Supabase update failed: ${error.message}`);
    }
    return data ? mapRowToComplaint(data as SupabaseComplaintRow) : null;
  }

  const all = readLocalComplaints();
  const index = all.findIndex((c) => c.id.toUpperCase() === cleanId);
  if (index === -1) return null;

  all[index] = {
    ...all[index],
    status,
    updatedAt: now,
  };
  writeLocalComplaints(all);
  return all[index];
}

async function deleteComplaintById(id: string): Promise<boolean> {
  const cleanId = id.trim().toUpperCase();
  if (supabase) {
    const { data, error } = await supabase
      .from('complaints')
      .delete()
      .eq('id', cleanId)
      .select('id');
    if (error) {
      throw new Error(`Supabase delete failed: ${error.message}`);
    }
    clearDeleteTokenForComplaint(cleanId);
    return Array.isArray(data) && data.length > 0;
  }

  const all = readLocalComplaints();
  const next = all.filter((c) => c.id.toUpperCase() !== cleanId);
  if (next.length === all.length) return false;
  writeLocalComplaints(next);
  clearDeleteTokenForComplaint(cleanId);
  return true;
}

// --- Authority Passcode Auth (scrypt + server-side Bearer sessions) ---
interface StoredAuthorityHash {
  salt: string;
  hash: string;
}

const activeSessions = new Map<string, number>();
const SESSION_TTL_MS = 1000 * 60 * 60 * 8;

function hashPasscode(passcode: string, saltHex?: string): StoredAuthorityHash {
  const salt = saltHex || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(passcode, salt, 64).toString('hex');
  return { salt, hash: derived };
}

function verifyPasscodeHash(passcode: string, stored: StoredAuthorityHash): boolean {
  const derived = crypto.scryptSync(passcode, stored.salt, 64);
  const expected = Buffer.from(stored.hash, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

function readStoredAuthorityHash(): StoredAuthorityHash | null {
  try {
    const safePath = assertConfinedPath(AUTH_FILE);
    if (!fs.existsSync(safePath)) return null;
    const parsed = JSON.parse(fs.readFileSync(safePath, 'utf8')) as Partial<StoredAuthorityHash>;
    if (typeof parsed.salt === 'string' && typeof parsed.hash === 'string') {
      return { salt: parsed.salt, hash: parsed.hash };
    }
  } catch {
    return null;
  }
  return null;
}

function saveStoredAuthorityHash(stored: StoredAuthorityHash): void {
  ensureDataDir();
  const safePath = assertConfinedPath(AUTH_FILE);
  fs.writeFileSync(safePath, JSON.stringify(stored, null, 2), 'utf8');
}

function getAuthorityAuthMode(): 'env' | 'claimed' | 'unclaimed' {
  if (process.env.AUTHORITY_PASSCODE && process.env.AUTHORITY_PASSCODE.trim().length > 0) {
    return 'env';
  }
  return readStoredAuthorityHash() ? 'claimed' : 'unclaimed';
}

function createSessionToken(): string {
  const token = crypto.randomBytes(32).toString('hex');
  activeSessions.set(token, Date.now() + SESSION_TTL_MS);
  return token;
}

function isValidAuthorityBearer(authHeader: string): boolean {
  if (!authHeader.startsWith('Bearer ')) return false;
  const token = authHeader.slice(7).trim();
  const expiresAt = activeSessions.get(token);
  if (!expiresAt || expiresAt < Date.now()) {
    activeSessions.delete(token);
    return false;
  }
  return true;
}

function requireAuthorityAuth(req: Request, res: Response, next: NextFunction): void {
  if (!isValidAuthorityBearer(req.headers.authorization || '')) {
    res.status(401).json({ error: 'Authority sign-in required for this action.' });
    return;
  }
  next();
}

// --- Gemini Server-Side AI Client ---
function getGeminiClient(apiVersion?: 'v1beta'): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }
  return new GoogleGenAI({
    apiKey,
    ...(apiVersion ? { apiVersion } : {}),
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

const LANGUAGE_NAMES: Record<Language, string> = {
  en: 'English (simple, warm Indian English)',
  hi: 'Hindi (Devanagari script, polite everyday spoken Hindi)',
  kn: 'Kannada (Kannada script, polite everyday spoken Kannada)',
};

const AI_RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    intent: {
      type: Type.STRING,
      description:
        'One of: report_complaint, confirm_yes, confirm_no, check_status, unclear, help, cancel',
    },
    reply: {
      type: Type.STRING,
      description:
        'Short, polite, natural spoken response (max 1-2 short sentences) in the requested target language.',
    },
    extracted: {
      type: Type.OBJECT,
      properties: {
        category: {
          type: Type.STRING,
          description:
            'Must be exactly one of: "No water supply", "Pipeline leakage", "Low water pressure", "Dirty or contaminated water", "Other water-related issues", or empty string "" if not yet clear.',
        },
        location: {
          type: Type.STRING,
          description:
            'Village, town, city, ward, street, or landmark in clean readable text. Empty string "" if not yet provided.',
        },
        duration: {
          type: Type.STRING,
          description:
            'How long the issue has lasted (e.g., "3 days"). Empty string "" if not mentioned.',
        },
        description: {
          type: Type.STRING,
          description: 'Concise 1-sentence summary of the citizen water problem.',
        },
        complaintId: {
          type: Type.STRING,
          description: 'Normalized complaint ID like "JS1001" if user checks a complaint, else "".',
        },
      },
      required: ['category', 'location', 'duration', 'description', 'complaintId'],
    },
    readyForConfirmation: {
      type: Type.BOOLEAN,
      description:
        'True ONLY if both category and location are clearly known and the reply asks the user to confirm.',
    },
    needsClarification: {
      type: Type.BOOLEAN,
      description: 'True if speech was unclear or location/problem is missing.',
    },
  },
  required: ['intent', 'reply', 'extracted', 'readyForConfirmation', 'needsClarification'],
};

async function runGeminiWithRetry<T>(fn: () => Promise<T>, maxRetries = 2): Promise<T> {
  let attempt = 0;
  let lastError: unknown;
  while (attempt <= maxRetries) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);
      const isNonRetryable =
        msg.includes('API_KEY_INVALID') ||
        msg.includes('PERMISSION_DENIED') ||
        msg.includes('400') ||
        msg.includes('403') ||
        msg.includes('404') ||
        msg.includes('not configured');
      if (isNonRetryable || attempt === maxRetries) {
        throw err;
      }
      await new Promise((r) => setTimeout(r, 300 * Math.pow(2, attempt)));
      attempt += 1;
    }
  }
  throw lastError;
}

const VALID_LANGUAGES = new Set<Language>(['en', 'hi', 'kn']);
const VALID_CATEGORIES = new Set<string>(COMPLAINT_CATEGORIES);
const VALID_STATUSES = new Set<string>(COMPLAINT_STATUSES);

const TTS_VOICE_STYLES: Record<Language, string> = {
  en: 'Warm, polite, natural Indian English female voice (en-IN accent), speaking clearly and reassuringly like a helpful Indian municipal water helpline assistant',
  hi: 'Warm, polite, natural Indian Hindi female voice, speaking clearly and reassuringly like a helpful civic helpline assistant',
  kn: 'Warm, polite, natural Indian Kannada female voice, speaking clearly and reassuringly like a helpful civic helpline assistant',
};

const ttsAudioCache = new Map<string, string>();
const MAX_TTS_CACHE_ITEMS = 40;

async function startServer(): Promise<void> {
  const app = express();
  app.use(express.json({ limit: '256kb' }));

  const httpServer = http.createServer(app);
  const realtimeWss = new WebSocketServer({ noServer: true });

  const broadcastRealtime = (event: RealtimeComplaintEvent): void => {
    const payload = JSON.stringify(event);
    for (const client of realtimeWss.clients) {
      if (client.readyState === WebSocket.OPEN) {
        client.send(payload);
      }
    }
  };

  // Helper to enrich newly created complaint with Google Geocoding coordinates asynchronously
  const enrichComplaintGeoInBackground = (complaint: ComplaintRecord): void => {
    if (typeof complaint.lat === 'number' && typeof complaint.lng === 'number') return;
    void (async () => {
      try {
        const { result } = await geocodeIndianLocation(complaint.location);
        if (!result) return;
        const updated = await updateComplaintGeo(complaint.id, result);
        if (updated) {
          broadcastRealtime({ type: 'complaint:updated', complaint: updated });
        }
      } catch {
        // Non-blocking enrichment
      }
    })();
  };

  // --- Real-Time Complaints WebSocket (/ws/realtime) ---
  realtimeWss.on('connection', async (ws) => {
    try {
      const complaints = await listAllComplaints();
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: 'init', complaints } satisfies RealtimeComplaintEvent));
      }
    } catch {
      // Client will fall back to HTTP fetch
    }
  });

  // Route WebSocket upgrades cleanly by path
  httpServer.on('upgrade', (request, socket, head) => {
    const pathname = new URL(request.url || '/', 'http://localhost').pathname;
    if (pathname === '/ws/realtime') {
      realtimeWss.handleUpgrade(request, socket, head, (ws) => {
        realtimeWss.emit('connection', ws, request);
      });
    } else {
      socket.destroy();
    }
  });

  // --- REST API Routes ---

  app.post('/api/ai/tts', async (req: Request, res: Response) => {
    const text =
      typeof req.body?.text === 'string' ? req.body.text.trim().slice(0, 400) : '';
    const language: Language =
      typeof req.body?.language === 'string' && VALID_LANGUAGES.has(req.body.language as Language)
        ? (req.body.language as Language)
        : 'en';

    if (!text) {
      res.status(400).json({ error: 'Text is required for speech generation.' });
      return;
    }

    const cacheKey = `${language}:${text}`;
    const cached = ttsAudioCache.get(cacheKey);
    if (cached) {
      const sep = cached.indexOf('::');
      const mimeType = sep > 0 ? cached.slice(0, sep) : 'audio/wav';
      const audioBase64 = sep > 0 ? cached.slice(sep + 2) : cached;
      res.json({ audioBase64, mimeType });
      return;
    }

    try {
      const ai = getGeminiClient('v1beta');
      const callTts = async (useMetadata: boolean, modelName: string) => {
        const part = useMetadata
          ? {
              text,
              speechMetadata: {
                style: TTS_VOICE_STYLES[language],
              },
            }
          : {
              text:
                language === 'en'
                  ? `Speak in a warm, clear, natural Indian English accent: ${text}`
                  : text,
            };

        return ai.models.generateContent({
          model: modelName,
          contents: [{ role: 'user', parts: [part] }],
          config: {
            responseModalities: ['AUDIO'],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: { voiceName: 'Kore' },
              },
            },
          },
        });
      };

      let response;
      try {
        response = await callTts(true, 'gemini-3.8-flash-lite-tts');
      } catch (firstErr) {
        const firstMsg = firstErr instanceof Error ? firstErr.message : String(firstErr);
        console.error('TTS primary attempt failed:', firstMsg);
        response = await callTts(false, 'gemini-3.8-flash-tts');
      }

      const inlineAudio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData;
      const audioBase64 = inlineAudio?.data;
      const mimeType = inlineAudio?.mimeType || 'audio/wav';

      if (!audioBase64) {
        res.status(502).json({ error: 'No audio returned by TTS model.' });
        return;
      }

      if (ttsAudioCache.size >= MAX_TTS_CACHE_ITEMS) {
        const firstKey = ttsAudioCache.keys().next().value;
        if (firstKey) ttsAudioCache.delete(firstKey);
      }
      ttsAudioCache.set(cacheKey, `${mimeType}::${audioBase64}`);

      res.json({ audioBase64, mimeType });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'TTS failed';
      console.error('POST /api/ai/tts error:', msg);
      res.status(502).json({ error: 'Natural voice temporarily unavailable.' });
    }
  });

  app.get('/api/maps/config', (_req: Request, res: Response) => {
    res.json({ apiKey: getGoogleMapsApiKey() });
  });

  app.post('/api/maps/geocode', async (req: Request, res: Response) => {
    const location =
      typeof req.body?.location === 'string' ? req.body.location.trim().slice(0, 200) : '';
    if (!location) {
      res.status(400).json({ error: 'Location string is required.' });
      return;
    }
    try {
      const { result, quotaExceeded } = await geocodeIndianLocation(location);
      if (quotaExceeded) {
        res.status(429).json({ error: 'RESOURCE_EXHAUSTED' });
        return;
      }
      res.json({ result });
    } catch {
      res.status(502).json({ error: 'Failed to geocode location.' });
    }
  });

  app.post('/api/maps/reverse-geocode', async (req: Request, res: Response) => {
    const lat = Number(req.body?.lat);
    const lng = Number(req.body?.lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
      res.status(400).json({ error: 'Valid latitude and longitude are required.' });
      return;
    }
    try {
      const { formattedAddress, quotaExceeded } = await reverseGeocodeCoords(lat, lng);
      if (quotaExceeded) {
        res.status(429).json({ error: 'RESOURCE_EXHAUSTED' });
        return;
      }
      res.json({ formattedAddress });
    } catch {
      res.status(502).json({ error: 'Could not look up address for your coordinates.' });
    }
  });

  app.post('/api/maps/hydrate-pins', async (_req: Request, res: Response) => {
    try {
      const all = await listAllComplaints();
      const missing = all.filter((c) => typeof c.lat !== 'number' || typeof c.lng !== 'number').slice(0, 10);
      let quotaExceeded = false;
      const updatedList: ComplaintRecord[] = [];

      for (const item of missing) {
        const { result, quotaExceeded: q } = await geocodeIndianLocation(item.location);
        if (q) {
          quotaExceeded = true;
          break;
        }
        if (result) {
          const updated = await updateComplaintGeo(item.id, result);
          if (updated) {
            updatedList.push(updated);
            broadcastRealtime({ type: 'complaint:updated', complaint: updated });
          }
        }
      }

      if (quotaExceeded) {
        res.status(429).json({ error: 'RESOURCE_EXHAUSTED', updatedCount: updatedList.length });
        return;
      }
      res.json({ updatedCount: updatedList.length });
    } catch {
      res.status(500).json({ error: 'Could not resolve complaint map pins.' });
    }
  });

  app.post('/api/ai/maps-grounding', async (req: Request, res: Response) => {
    const location =
      typeof req.body?.location === 'string' ? req.body.location.trim().slice(0, 200) : '';
    const language: Language =
      typeof req.body?.language === 'string' && VALID_LANGUAGES.has(req.body.language as Language)
        ? (req.body.language as Language)
        : 'en';
    const lat = typeof req.body?.lat === 'number' && Number.isFinite(req.body.lat) ? req.body.lat : undefined;
    const lng = typeof req.body?.lng === 'number' && Number.isFinite(req.body.lng) ? req.body.lng : undefined;

    if (!location && (lat === undefined || lng === undefined)) {
      res.status(400).json({ error: 'Location or coordinates are required.' });
      return;
    }

    try {
      const ai = getGeminiClient();
      const query = location
        ? `Find nearby municipal water supply offices, Jal Board / Water Works offices, or local town panchayat / municipal corporation offices near ${location}, India that handle public drinking water complaints. Provide a concise, helpful 2-sentence guide in ${LANGUAGE_NAMES[language]}.`
        : `Find nearby municipal water supply offices, Jal Board offices, or municipal corporation help centers near the user's current location in India. Provide a concise 2-sentence guide in ${LANGUAGE_NAMES[language]}.`;

      const config: {
        tools: Array<{ googleMaps: Record<string, never> }>;
        toolConfig?: { retrievalConfig: { latLng: { latitude: number; longitude: number } } };
      } = {
        tools: [{ googleMaps: {} }],
      };

      if (lat !== undefined && lng !== undefined) {
        config.toolConfig = {
          retrievalConfig: {
            latLng: { latitude: lat, longitude: lng },
          },
        };
      }

      const response = await runGeminiWithRetry(() =>
        ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: query,
          config,
        }),
      );

      const summary = (response.text ?? '').trim();
      const rawChunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
      const seenUris = new Set<string>();
      const places: MapsGroundingPlace[] = [];

      for (const chunk of rawChunks) {
        const mapsData = (
          chunk as {
            maps?: {
              uri?: string;
              title?: string;
              placeAnswerSources?: {
                reviewSnippets?: Array<{ content?: string; googleMapsUri?: string }>;
              };
            };
          }
        ).maps;

        if (mapsData?.uri && !seenUris.has(mapsData.uri)) {
          // Validate URL scheme strictly
          if (mapsData.uri.startsWith('https://') || mapsData.uri.startsWith('http://')) {
            seenUris.add(mapsData.uri);
            const snippets = (mapsData.placeAnswerSources?.reviewSnippets ?? [])
              .map((s) => (typeof s.content === 'string' ? s.content.trim() : ''))
              .filter(Boolean)
              .slice(0, 2);

            places.push({
              title: mapsData.title?.trim() || 'View on Google Maps',
              uri: mapsData.uri,
              snippets,
            });
          }
        }
      }

      res.json({ summary, places });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Maps grounding failed';
      console.error('POST /api/ai/maps-grounding error:', msg);
      if (msg.includes('RESOURCE_EXHAUSTED') || msg.includes('429')) {
        res.status(429).json({ error: 'RESOURCE_EXHAUSTED' });
        return;
      }
      res.status(502).json({ error: 'Could not look up nearby water offices right now.' });
    }
  });

  app.get('/api/complaints', async (_req: Request, res: Response) => {
    try {
      const complaints = await listAllComplaints();
      res.json({ complaints });
    } catch (err) {
      console.error('GET /api/complaints error:', err);
      res.status(500).json({ error: 'Failed to load complaints.' });
    }
  });

  app.get('/api/complaints/:id', async (req: Request, res: Response) => {
    const rawId = String(req.params.id || '').trim().toUpperCase();
    if (!/^JS\d{3,6}$/.test(rawId)) {
      res.status(400).json({ error: 'Invalid complaint ID format. Expected format like JS1001.' });
      return;
    }
    try {
      const complaint = await findComplaintById(rawId);
      if (!complaint) {
        res.status(404).json({ error: `Complaint ${rawId} not found.` });
        return;
      }
      res.json({ complaint });
    } catch (err) {
      console.error('GET /api/complaints/:id error:', err);
      res.status(500).json({ error: 'Failed to look up complaint.' });
    }
  });

  app.post('/api/complaints', async (req: Request, res: Response) => {
    const body = req.body as Partial<{
      category: string;
      location: string;
      duration: string;
      description: string;
      rawTranscript: string;
      language: string;
      lat: number;
      lng: number;
      formattedAddress: string;
    }>;

    const category = typeof body.category === 'string' ? body.category.trim() : '';
    const location = typeof body.location === 'string' ? body.location.trim().slice(0, 200) : '';
    const duration = typeof body.duration === 'string' ? body.duration.trim().slice(0, 100) : '';
    const description =
      typeof body.description === 'string' ? body.description.trim().slice(0, 600) : '';
    const rawTranscript =
      typeof body.rawTranscript === 'string' ? body.rawTranscript.trim().slice(0, 800) : description;
    const language: Language =
      typeof body.language === 'string' && VALID_LANGUAGES.has(body.language as Language)
        ? (body.language as Language)
        : 'en';
    const lat = typeof body.lat === 'number' && Number.isFinite(body.lat) ? body.lat : undefined;
    const lng = typeof body.lng === 'number' && Number.isFinite(body.lng) ? body.lng : undefined;
    const formattedAddress =
      typeof body.formattedAddress === 'string' ? body.formattedAddress.trim().slice(0, 250) : undefined;

    if (!VALID_CATEGORIES.has(category)) {
      res.status(400).json({ error: 'Please select a valid water complaint category.' });
      return;
    }
    if (location.length < 2) {
      res.status(400).json({ error: 'Location is required before registering a complaint.' });
      return;
    }
    if (description.length < 3) {
      res.status(400).json({ error: 'Problem description is required.' });
      return;
    }

    try {
      const { complaint, deleteToken } = await insertComplaint({
        category: category as ComplaintCategory,
        location,
        duration: duration || 'Not specified',
        description,
        rawTranscript: rawTranscript || description,
        language,
        lat,
        lng,
        formattedAddress,
      });

      broadcastRealtime({ type: 'complaint:created', complaint });
      enrichComplaintGeoInBackground(complaint);

      res.status(201).json({ complaint, deleteToken });
    } catch (err) {
      console.error('POST /api/complaints error:', err);
      res.status(500).json({ error: 'Could not save complaint right now.' });
    }
  });

  app.delete('/api/complaints/:id', async (req: Request, res: Response) => {
    const rawId = String(req.params.id || '').trim().toUpperCase();
    if (!/^JS\d{3,6}$/.test(rawId)) {
      res.status(400).json({ error: 'Invalid complaint ID.' });
      return;
    }

    const isAuthority = isValidAuthorityBearer(req.headers.authorization || '');
    const citizenDeleteToken = String(req.headers['x-delete-token'] || '').trim();
    const isVerifiedCitizenOwner = verifyCitizenDeleteToken(rawId, citizenDeleteToken);

    if (!isAuthority && !isVerifiedCitizenOwner) {
      res.status(403).json({
        error:
          'Only the device that registered this complaint or a signed-in Water Authority can delete it.',
      });
      return;
    }

    try {
      const deleted = await deleteComplaintById(rawId);
      if (!deleted) {
        res.status(404).json({ error: `Complaint ${rawId} not found.` });
        return;
      }
      broadcastRealtime({ type: 'complaint:deleted', id: rawId });
      res.json({ deleted: true, id: rawId });
    } catch (err) {
      console.error('DELETE /api/complaints/:id error:', err);
      res.status(500).json({ error: 'Could not delete complaint right now.' });
    }
  });

  app.get('/api/authority/status', (_req: Request, res: Response) => {
    res.json({
      mode: getAuthorityAuthMode(),
      storageMode: supabase ? 'supabase' : 'local',
    });
  });

  app.post('/api/authority/setup', (req: Request, res: Response) => {
    const mode = getAuthorityAuthMode();
    if (mode !== 'unclaimed') {
      res.status(409).json({ error: 'Authority passcode is already configured. Please sign in.' });
      return;
    }
    const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode.trim() : '';
    if (passcode.length < 4 || passcode.length > 64) {
      res.status(400).json({ error: 'Please choose a passcode between 4 and 64 characters.' });
      return;
    }
    const stored = hashPasscode(passcode);
    saveStoredAuthorityHash(stored);
    const token = createSessionToken();
    res.status(201).json({ token });
  });

  app.post('/api/authority/login', (req: Request, res: Response) => {
    const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode.trim() : '';
    if (!passcode) {
      res.status(400).json({ error: 'Passcode is required.' });
      return;
    }

    const envPasscode = process.env.AUTHORITY_PASSCODE?.trim();
    if (envPasscode) {
      const a = Buffer.from(passcode);
      const b = Buffer.from(envPasscode);
      if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
        res.status(401).json({ error: 'Incorrect authority passcode.' });
        return;
      }
      res.json({ token: createSessionToken() });
      return;
    }

    const stored = readStoredAuthorityHash();
    if (!stored) {
      res.status(400).json({ error: 'No authority passcode has been claimed yet.' });
      return;
    }
    if (!verifyPasscodeHash(passcode, stored)) {
      res.status(401).json({ error: 'Incorrect authority passcode.' });
      return;
    }
    res.json({ token: createSessionToken() });
  });

  app.post('/api/authority/logout', (req: Request, res: Response) => {
    const authHeader = req.headers.authorization || '';
    if (authHeader.startsWith('Bearer ')) {
      activeSessions.delete(authHeader.slice(7).trim());
    }
    res.json({ ok: true });
  });

  app.patch(
    '/api/complaints/:id/status',
    requireAuthorityAuth,
    async (req: Request, res: Response) => {
      const rawId = String(req.params.id || '').trim().toUpperCase();
      if (!/^JS\d{3,6}$/.test(rawId)) {
        res.status(400).json({ error: 'Invalid complaint ID.' });
        return;
      }
      const status = typeof req.body?.status === 'string' ? req.body.status.trim() : '';
      if (!VALID_STATUSES.has(status)) {
        res.status(400).json({ error: 'Invalid status value.' });
        return;
      }

      try {
        const updated = await setComplaintStatus(rawId, status as ComplaintStatus);
        if (!updated) {
          res.status(404).json({ error: `Complaint ${rawId} not found.` });
          return;
        }
        broadcastRealtime({ type: 'complaint:updated', complaint: updated });
        res.json({ complaint: updated });
      } catch (err) {
        console.error('PATCH /api/complaints/:id/status error:', err);
        res.status(500).json({ error: 'Could not update complaint status.' });
      }
    },
  );

  app.post('/api/ai/converse', async (req: Request, res: Response) => {
    const body = req.body as Partial<AiConverseRequest>;
    const transcript = typeof body.transcript === 'string' ? body.transcript.trim().slice(0, 800) : '';
    const language: Language =
      typeof body.language === 'string' && VALID_LANGUAGES.has(body.language as Language)
        ? (body.language as Language)
        : 'en';
    const mode = body.mode === 'track' ? 'track' : 'register';
    const history = Array.isArray(body.conversationHistory)
      ? body.conversationHistory.slice(-6).map((turn) => ({
          role: turn.role === 'app' ? 'app' : 'user',
          text: String(turn.text || '').slice(0, 300),
        }))
      : [];
    const draft = body.currentDraft || {
      category: '',
      location: '',
      duration: '',
      description: '',
      rawTranscript: '',
    };

    if (!transcript) {
      res.status(400).json({ error: 'No speech or text was provided.' });
      return;
    }

    try {
      const ai = getGeminiClient();

      const systemInstruction = `You are JalSuno, a fast, polite voice assistant for reporting water problems in India.
Reply strictly in ${LANGUAGE_NAMES[language]} in 1 short sentence. Understand English, Hindi, Kannada, and mixed languages.
Allowed categories (exact English): "No water supply", "Pipeline leakage", "Low water pressure", "Dirty or contaminated water", "Other water-related issues".
Rules:
- Keep valid fields from currentDraft unless corrected. Never invent location or complaint ID.
- If user checks an ID (e.g. JS1001), set intent="check_status" and complaintId="JS...".
- If awaiting confirmation and user agrees (yes/ok/haan/हाँ/howdu/ಹೌದು/confirm), set intent="confirm_yes", readyForConfirmation=true.
- If user declines/cancels (no/nahi/नहीं/illa/ಬೇಡ), set intent="cancel", readyForConfirmation=false.
- If category or location is missing, ask 1 quick follow-up question (readyForConfirmation=false).
- When BOTH category and location are known, give a 1-sentence summary and immediately ask "Should I register this complaint?" (in ${LANGUAGE_NAMES[language]}), with readyForConfirmation=true.`;

      const prompt = JSON.stringify({
        mode,
        targetLanguage: language,
        currentDraft: {
          category: draft.category || '',
          location: draft.location || '',
          duration: draft.duration || '',
          description: draft.description || '',
        },
        recentConversation: history,
        latestUserInput: transcript,
      });

      const response = await runGeminiWithRetry(() =>
        ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: prompt,
          config: {
            systemInstruction,
            responseMimeType: 'application/json',
            responseSchema: AI_RESPONSE_SCHEMA,
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          },
        }),
      );

      const rawText = (response.text ?? '').trim();
      const parsed = JSON.parse(rawText) as AiConverseResponse;

      const normalizedCategory: ComplaintCategory | '' = VALID_CATEGORIES.has(
        parsed.extracted?.category,
      )
        ? (parsed.extracted.category as ComplaintCategory)
        : '';

      const sanitized: AiConverseResponse = {
        intent: parsed.intent || 'unclear',
        reply: typeof parsed.reply === 'string' && parsed.reply.trim() ? parsed.reply.trim() : '',
        extracted: {
          category: normalizedCategory,
          location: typeof parsed.extracted?.location === 'string' ? parsed.extracted.location.trim() : '',
          duration: typeof parsed.extracted?.duration === 'string' ? parsed.extracted.duration.trim() : '',
          description:
            typeof parsed.extracted?.description === 'string'
              ? parsed.extracted.description.trim()
              : '',
          complaintId:
            typeof parsed.extracted?.complaintId === 'string'
              ? parsed.extracted.complaintId.trim().toUpperCase()
              : '',
        },
        readyForConfirmation: Boolean(
          parsed.readyForConfirmation &&
            normalizedCategory &&
            parsed.extracted?.location?.trim(),
        ),
        needsClarification: Boolean(parsed.needsClarification),
      };

      res.json(sanitized);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unknown Gemini API error';
      console.error('POST /api/ai/converse error:', msg);
      if (msg.includes('PERMISSION_DENIED') || msg.includes('API_KEY_INVALID') || msg.includes('not configured')) {
        res.status(503).json({
          error:
            'AI service key is missing or invalid on the server. Please verify GEMINI_API_KEY in Settings > Secrets.',
        });
        return;
      }
      if (msg.includes('RESOURCE_EXHAUSTED') || msg.includes('429')) {
        res.status(429).json({
          error: 'AI assistant is temporarily busy. Please wait a moment and try again.',
        });
        return;
      }
      res.status(502).json({
        error: 'Could not process your request right now. Please try speaking or sending again.',
      });
    }
  });

  // --- Frontend Serving (Vite Dev Middleware or Static Production Build) ---
  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`JalSuno real-time server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start JalSuno server:', err);
  process.exit(1);
});
