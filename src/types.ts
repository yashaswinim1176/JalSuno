export type Language = 'en' | 'hi' | 'kn';

export type ComplaintCategory =
  | 'No water supply'
  | 'Pipeline leakage'
  | 'Low water pressure'
  | 'Dirty or contaminated water'
  | 'Other water-related issues';

export type ComplaintStatus = 'Submitted' | 'In Progress' | 'Resolved';

export type AppView = 'home' | 'complaints' | 'help' | 'authority';

export interface ComplaintRecord {
  id: string;
  description: string;
  rawTranscript: string;
  category: ComplaintCategory;
  location: string;
  formattedAddress?: string;
  lat?: number;
  lng?: number;
  duration: string;
  language: Language;
  status: ComplaintStatus;
  createdAt: string;
  updatedAt: string;
}

export interface ComplaintDraft {
  category: ComplaintCategory | '';
  location: string;
  duration: string;
  description: string;
  rawTranscript: string;
  lat?: number;
  lng?: number;
}

export interface ChatTurn {
  id: string;
  role: 'app' | 'user';
  text: string;
  timestamp: string;
}

export interface AiConverseRequest {
  transcript: string;
  language: Language;
  mode: 'register' | 'track';
  conversationHistory: Array<{ role: 'app' | 'user'; text: string }>;
  currentDraft: ComplaintDraft;
}

export interface AiConverseResponse {
  intent:
    | 'report_complaint'
    | 'confirm_yes'
    | 'confirm_no'
    | 'check_status'
    | 'unclear'
    | 'help'
    | 'cancel';
  reply: string;
  extracted: {
    category: ComplaintCategory | '';
    location: string;
    duration: string;
    description: string;
    complaintId: string;
  };
  readyForConfirmation: boolean;
  needsClarification: boolean;
}

export interface MapsGroundingPlace {
  title: string;
  uri: string;
  snippets: string[];
}

export interface MapsGroundingResult {
  summary: string;
  places: MapsGroundingPlace[];
}

export interface CommunityCluster {
  key: string;
  category: ComplaintCategory;
  localityLabel: string;
  complaintIds: string[];
  count: number;
  latestAt: string;
}

export interface AuthorityAuthStatus {
  mode: 'env' | 'claimed' | 'unclaimed';
  storageMode: 'supabase' | 'local';
}

export type RealtimeComplaintEvent =
  | { type: 'init'; complaints: ComplaintRecord[] }
  | { type: 'complaint:created'; complaint: ComplaintRecord }
  | { type: 'complaint:updated'; complaint: ComplaintRecord }
  | { type: 'complaint:deleted'; id: string };

export const COMPLAINT_CATEGORIES: ComplaintCategory[] = [
  'No water supply',
  'Pipeline leakage',
  'Low water pressure',
  'Dirty or contaminated water',
  'Other water-related issues',
];

export const COMPLAINT_STATUSES: ComplaintStatus[] = [
  'Submitted',
  'In Progress',
  'Resolved',
];
