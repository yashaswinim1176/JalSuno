import {
  AiConverseRequest,
  AiConverseResponse,
  AuthorityAuthStatus,
  ComplaintCategory,
  ComplaintRecord,
  ComplaintStatus,
  Language,
  MapsGroundingResult,
} from '../types';

const LOCAL_MY_IDS_KEY = 'jalsuno_my_complaint_ids_v1';
const LOCAL_DELETE_TOKENS_KEY = 'jalsuno_delete_tokens_v1';
const LOCAL_CACHE_KEY = 'jalsuno_complaints_cache_v1';

function notifyMapsQuotaExceeded(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
  }
}

export function getSavedMyComplaintIds(): string[] {
  try {
    const raw = localStorage.getItem(LOCAL_MY_IDS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export function rememberMyComplaintId(id: string, deleteToken?: string): void {
  try {
    const existing = getSavedMyComplaintIds();
    const updated = [id, ...existing.filter((item) => item !== id)].slice(0, 30);
    localStorage.setItem(LOCAL_MY_IDS_KEY, JSON.stringify(updated));

    if (deleteToken) {
      const tokens = getSavedDeleteTokens();
      tokens[id.toUpperCase()] = deleteToken;
      localStorage.setItem(LOCAL_DELETE_TOKENS_KEY, JSON.stringify(tokens));
    }
  } catch {
    // Ignore storage quota errors
  }
}

export function forgetMyComplaintId(id: string): void {
  try {
    const clean = id.toUpperCase();
    const existing = getSavedMyComplaintIds().filter((item) => item.toUpperCase() !== clean);
    localStorage.setItem(LOCAL_MY_IDS_KEY, JSON.stringify(existing));

    const tokens = getSavedDeleteTokens();
    if (tokens[clean]) {
      delete tokens[clean];
      localStorage.setItem(LOCAL_DELETE_TOKENS_KEY, JSON.stringify(tokens));
    }
  } catch {
    // Ignore storage errors
  }
}

export function getSavedDeleteTokens(): Record<string, string> {
  try {
    const raw = localStorage.getItem(LOCAL_DELETE_TOKENS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, string>) : {};
  } catch {
    return {};
  }
}

export function getDeleteTokenForComplaint(id: string): string | null {
  const tokens = getSavedDeleteTokens();
  return tokens[id.toUpperCase()] || null;
}

export function saveComplaintsCache(records: ComplaintRecord[]): void {
  try {
    localStorage.setItem(LOCAL_CACHE_KEY, JSON.stringify(records));
  } catch {
    // Ignore storage errors
  }
}

export function loadComplaintsCache(): ComplaintRecord[] {
  try {
    const raw = localStorage.getItem(LOCAL_CACHE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as ComplaintRecord[]) : [];
  } catch {
    return [];
  }
}

export async function fetchPublicMapsApiKey(): Promise<string> {
  const envKey = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined)?.trim();
  if (envKey) return envKey;
  try {
    const res = await fetch('/api/maps/config');
    if (!res.ok) return '';
    const data = (await res.json()) as { apiKey?: string };
    return data.apiKey?.trim() || '';
  } catch {
    return '';
  }
}

export async function reverseGeocodeLocation(
  lat: number,
  lng: number,
): Promise<string | null> {
  const res = await fetch('/api/maps/reverse-geocode', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ lat, lng }),
  });
  if (res.status === 429) {
    notifyMapsQuotaExceeded();
    throw new Error('Google Maps quota reached.');
  }
  if (!res.ok) return null;
  const data = (await res.json()) as { formattedAddress?: string | null };
  return data.formattedAddress || null;
}

export async function hydrateComplaintMapPins(): Promise<void> {
  const res = await fetch('/api/maps/hydrate-pins', { method: 'POST' });
  if (res.status === 429) {
    notifyMapsQuotaExceeded();
  }
}

export async function fetchNearbyWaterOffices(params: {
  location: string;
  language: Language;
  lat?: number;
  lng?: number;
}): Promise<MapsGroundingResult> {
  const res = await fetch('/api/ai/maps-grounding', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  const data = (await res.json()) as MapsGroundingResult & { error?: string };
  if (res.status === 429 || data.error === 'RESOURCE_EXHAUSTED') {
    notifyMapsQuotaExceeded();
    throw new Error('Nearby search quota reached. Please try again later.');
  }
  if (!res.ok) {
    throw new Error(data.error || 'Could not find nearby water offices.');
  }
  return {
    summary: data.summary || '',
    places: Array.isArray(data.places) ? data.places : [],
  };
}

export async function fetchComplaints(): Promise<ComplaintRecord[]> {
  try {
    const res = await fetch('/api/complaints');
    if (!res.ok) {
      throw new Error(`Failed to load complaints (${res.status})`);
    }
    const data = (await res.json()) as { complaints: ComplaintRecord[] };
    saveComplaintsCache(data.complaints);
    return data.complaints;
  } catch (err) {
    const cached = loadComplaintsCache();
    if (cached.length > 0) return cached;
    throw err;
  }
}

export async function fetchComplaintById(id: string): Promise<ComplaintRecord | null> {
  const cleanId = id.trim().toUpperCase();
  const res = await fetch(`/api/complaints/${encodeURIComponent(cleanId)}`);
  if (res.status === 404) return null;
  if (!res.ok) {
    throw new Error(`Could not check complaint status (${res.status})`);
  }
  const data = (await res.json()) as { complaint: ComplaintRecord };
  return data.complaint;
}

export async function createComplaint(payload: {
  category: ComplaintCategory;
  location: string;
  duration: string;
  description: string;
  rawTranscript: string;
  language: Language;
  lat?: number;
  lng?: number;
  formattedAddress?: string;
}): Promise<ComplaintRecord> {
  const res = await fetch('/api/complaints', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = (await res.json()) as {
    complaint?: ComplaintRecord;
    deleteToken?: string;
    error?: string;
  };
  if (!res.ok || !data.complaint) {
    throw new Error(data.error || 'Could not save complaint');
  }
  rememberMyComplaintId(data.complaint.id, data.deleteToken);
  const cached = loadComplaintsCache();
  saveComplaintsCache([data.complaint, ...cached.filter((c) => c.id !== data.complaint!.id)]);
  return data.complaint;
}

export async function deleteComplaint(
  id: string,
  options?: { authorityToken?: string | null },
): Promise<void> {
  const cleanId = id.trim().toUpperCase();
  const headers: Record<string, string> = {};
  if (options?.authorityToken) {
    headers.Authorization = `Bearer ${options.authorityToken}`;
  } else {
    const citizenToken = getDeleteTokenForComplaint(cleanId);
    if (citizenToken) {
      headers['X-Delete-Token'] = citizenToken;
    }
  }

  const res = await fetch(`/api/complaints/${encodeURIComponent(cleanId)}`, {
    method: 'DELETE',
    headers,
  });
  const data = (await res.json()) as { deleted?: boolean; error?: string };
  if (!res.ok) {
    throw new Error(data.error || 'Could not delete complaint');
  }
  forgetMyComplaintId(cleanId);
  const cached = loadComplaintsCache().filter((c) => c.id.toUpperCase() !== cleanId);
  saveComplaintsCache(cached);
}

export async function converseWithAi(payload: AiConverseRequest): Promise<AiConverseResponse> {
  const res = await fetch('/api/ai/converse', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = (await res.json()) as AiConverseResponse & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || `AI request failed (${res.status})`);
  }
  return data;
}

export async function fetchAuthorityStatus(): Promise<AuthorityAuthStatus> {
  const res = await fetch('/api/authority/status');
  if (!res.ok) {
    throw new Error('Could not check authority portal status');
  }
  return (await res.json()) as AuthorityAuthStatus;
}

export async function claimAuthorityPasscode(passcode: string): Promise<string> {
  const res = await fetch('/api/authority/setup', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ passcode }),
  });
  const data = (await res.json()) as { token?: string; error?: string };
  if (!res.ok || !data.token) {
    throw new Error(data.error || 'Could not configure authority passcode');
  }
  return data.token;
}

export async function loginAuthority(passcode: string): Promise<string> {
  const res = await fetch('/api/authority/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ passcode }),
  });
  const data = (await res.json()) as { token?: string; error?: string };
  if (!res.ok || !data.token) {
    throw new Error(data.error || 'Invalid passcode');
  }
  return data.token;
}

export async function logoutAuthority(token: string): Promise<void> {
  await fetch('/api/authority/logout', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
  });
}

export async function updateComplaintStatus(
  id: string,
  status: ComplaintStatus,
  token: string,
): Promise<ComplaintRecord> {
  const res = await fetch(`/api/complaints/${encodeURIComponent(id)}/status`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ status }),
  });
  const data = (await res.json()) as { complaint?: ComplaintRecord; error?: string };
  if (!res.ok || !data.complaint) {
    throw new Error(data.error || 'Could not update complaint status');
  }
  return data.complaint;
}
