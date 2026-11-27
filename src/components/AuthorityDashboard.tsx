import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Lock,
  LogOut,
  MapPin,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  Users,
  Wrench,
} from 'lucide-react';
import {
  AuthorityAuthStatus,
  COMPLAINT_CATEGORIES,
  COMPLAINT_STATUSES,
  ComplaintCategory,
  ComplaintRecord,
  ComplaintStatus,
} from '../types';
import { detectCommunityClusters } from '../lib/communityClusters';
import {
  claimAuthorityPasscode,
  deleteComplaint,
  fetchAuthorityStatus,
  hydrateComplaintMapPins,
  loginAuthority,
  logoutAuthority,
  updateComplaintStatus,
} from '../lib/api';
import { ComplaintsMap } from './ComplaintsMap';

interface AuthorityDashboardProps {
  complaints: ComplaintRecord[];
  mapsApiKey: string;
  realtimeConnected: boolean;
  onComplaintsUpdated: () => Promise<void>;
  onComplaintDeleted: (id: string) => void;
}

export function AuthorityDashboard({
  complaints,
  mapsApiKey,
  realtimeConnected,
  onComplaintsUpdated,
  onComplaintDeleted,
}: AuthorityDashboardProps) {
  const [authStatus, setAuthStatus] = useState<AuthorityAuthStatus | null>(null);
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [passcodeInput, setPasscodeInput] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<ComplaintCategory | 'All'>('All');
  const [statusFilter, setStatusFilter] = useState<ComplaintStatus | 'All'>('All');
  const [activeClusterKey, setActiveClusterKey] = useState<string | null>(null);
  const [selectedMapId, setSelectedMapId] = useState<string | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [actionMessage, setActionMessage] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const hydratedPinsRef = useRef(false);

  useEffect(() => {
    void loadAuthStatus();
  }, []);

  // Resolve real Google Maps Geocoding coordinates lazily once on Authority Dashboard mount
  useEffect(() => {
    if (hydratedPinsRef.current || !mapsApiKey) return;
    const needsHydration = complaints.some(
      (c) => typeof c.lat !== 'number' || typeof c.lng !== 'number',
    );
    if (needsHydration) {
      hydratedPinsRef.current = true;
      void hydrateComplaintMapPins();
    }
  }, [complaints, mapsApiKey]);

  const loadAuthStatus = async () => {
    try {
      const status = await fetchAuthorityStatus();
      setAuthStatus(status);
    } catch {
      setAuthStatus({ mode: 'unclaimed', storageMode: 'local' });
    }
  };

  const clusters = useMemo(() => detectCommunityClusters(complaints), [complaints]);

  const clusterCountById = useMemo(() => {
    const map = new Map<string, number>();
    for (const cluster of clusters) {
      for (const id of cluster.complaintIds) {
        map.set(id, cluster.count);
      }
    }
    return map;
  }, [clusters]);

  const metrics = useMemo(() => {
    let submitted = 0;
    let inProgress = 0;
    let resolved = 0;
    for (const c of complaints) {
      if (c.status === 'Submitted') submitted++;
      else if (c.status === 'In Progress') inProgress++;
      else if (c.status === 'Resolved') resolved++;
    }
    return { total: complaints.length, submitted, inProgress, resolved };
  }, [complaints]);

  const filteredComplaints = useMemo(() => {
    const activeCluster = activeClusterKey
      ? clusters.find((c) => c.key === activeClusterKey) || null
      : null;
    const q = searchQuery.trim().toLowerCase();

    return complaints.filter((c) => {
      if (activeCluster && !activeCluster.complaintIds.includes(c.id)) return false;
      if (categoryFilter !== 'All' && c.category !== categoryFilter) return false;
      if (statusFilter !== 'All' && c.status !== statusFilter) return false;
      if (q) {
        const haystack =
          `${c.id} ${c.location} ${c.category} ${c.description} ${c.rawTranscript}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [complaints, clusters, activeClusterKey, categoryFilter, statusFilter, searchQuery]);

  const geolocatedCount = useMemo(
    () =>
      filteredComplaints.filter((c) => typeof c.lat === 'number' && typeof c.lng === 'number')
        .length,
    [filteredComplaints],
  );

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!passcodeInput.trim()) return;
    setAuthLoading(true);
    setAuthError(null);
    try {
      const token =
        authStatus?.mode === 'unclaimed'
          ? await claimAuthorityPasscode(passcodeInput.trim())
          : await loginAuthority(passcodeInput.trim());
      setAuthToken(token);
      setPasscodeInput('');
      await loadAuthStatus();
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Sign-in failed');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSignOut = async () => {
    if (authToken) {
      await logoutAuthority(authToken);
    }
    setAuthToken(null);
  };

  const handleStatusChange = async (id: string, nextStatus: ComplaintStatus) => {
    if (!authToken) {
      setAuthError('Sign in above to update complaint status.');
      return;
    }
    setUpdatingId(id);
    setActionMessage(null);
    setAuthError(null);
    try {
      await updateComplaintStatus(id, nextStatus, authToken);
      await onComplaintsUpdated();
      setActionMessage(
        `Updated ${id} to ${nextStatus}. Citizens checking ${id} now see this live update.`,
      );
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Failed to update status');
    } finally {
      setUpdatingId(null);
    }
  };

  const handleDelete = async (id: string) => {
    if (!authToken) {
      setAuthError('Sign in above to delete complaints.');
      return;
    }
    setDeletingId(id);
    setActionMessage(null);
    setAuthError(null);
    try {
      await deleteComplaint(id, { authorityToken: authToken });
      onComplaintDeleted(id);
      setConfirmDeleteId(null);
      if (selectedMapId === id) setSelectedMapId(null);
      setActionMessage(`Deleted complaint ${id} across all live dashboards.`);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Failed to delete complaint');
    } finally {
      setDeletingId(null);
    }
  };

  const handleManualRefresh = async () => {
    setRefreshing(true);
    try {
      await onComplaintsUpdated();
    } finally {
      setRefreshing(false);
    }
  };

  const renderStatusText = (status: ComplaintStatus) => {
    if (status === 'Resolved') {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 whitespace-nowrap">
          <CheckCircle2 className="w-3.5 h-3.5" />
          <span>Resolved</span>
        </span>
      );
    }
    if (status === 'In Progress') {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700 whitespace-nowrap">
          <Wrench className="w-3.5 h-3.5" />
          <span>In Progress</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 whitespace-nowrap">
        <Clock className="w-3.5 h-3.5" />
        <span>Submitted</span>
      </span>
    );
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
            Water Authority Dashboard
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Monitor live citizen water reports on Google Maps, inspect clusters, and update repair status.
            {authStatus && (
              <span className="text-slate-500">
                {' '}
                · Storage: {authStatus.storageMode === 'supabase' ? 'Supabase' : 'Local persistent store'}
                {' · '}
                {realtimeConnected ? 'Live sync active' : 'Reconnecting live sync...'}
              </span>
            )}
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => void handleManualRefresh()}
            disabled={refreshing}
            className="min-h-[44px] px-4 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>

          {authToken && (
            <button
              type="button"
              onClick={() => void handleSignOut()}
              className="min-h-[44px] px-4 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span>Sign Out</span>
            </button>
          )}
        </div>
      </div>

      {/* Inline Authority Passcode Setup / Sign-In Bar */}
      {!authToken && authStatus && (
        <section className="bg-violet-50/70 border border-violet-200 rounded-2xl p-5 sm:p-6">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <Lock className="w-5 h-5 text-violet-700 shrink-0 mt-0.5" />
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  {authStatus.mode === 'unclaimed'
                    ? 'Set an Authority Passcode to unlock status updates'
                    : 'Authority Sign-In required to update or delete complaints'}
                </h2>
                <p className="mt-0.5 text-xs text-slate-600">
                  {authStatus.mode === 'unclaimed'
                    ? 'First-run setup: choose any passcode (4+ characters) to protect authority actions. You can also set AUTHORITY_PASSCODE in environment variables.'
                    : 'Enter your authority passcode to mark complaints as In Progress, Resolved, or remove mistaken entries.'}
                </p>
              </div>
            </div>

            <form
              onSubmit={handleAuthSubmit}
              className="flex flex-wrap sm:flex-nowrap items-center gap-2.5"
            >
              <input
                type="password"
                value={passcodeInput}
                onChange={(e) => setPasscodeInput(e.target.value)}
                placeholder={
                  authStatus.mode === 'unclaimed' ? 'Create passcode (4+ chars)' : 'Enter passcode'
                }
                aria-label="Authority passcode"
                className="min-h-[44px] w-56 px-3.5 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              />
              <button
                type="submit"
                disabled={authLoading || passcodeInput.trim().length < 4}
                className="min-h-[44px] px-5 rounded-xl bg-blue-700 hover:bg-blue-800 disabled:bg-slate-300 text-white text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer"
              >
                {authStatus.mode === 'unclaimed' ? 'Save & Unlock' : 'Sign In'}
              </button>
            </form>
          </div>
          {authError && (
            <p
              role="alert"
              className="mt-3 text-xs font-semibold text-red-700 flex items-center gap-1.5"
            >
              <AlertCircle className="w-4 h-4" />
              <span>{authError}</span>
            </p>
          )}
        </section>
      )}

      {authToken && (
        <div className="flex items-center justify-between gap-3 px-4 py-3 rounded-xl bg-emerald-50/70 border border-emerald-200 text-emerald-900 text-xs sm:text-sm">
          <div className="flex items-center gap-2 font-medium">
            <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" />
            <span>
              {actionMessage ||
                'Authority session active. Status updates and deletions broadcast live to citizens.'}
            </span>
          </div>
        </div>
      )}

      {/* 4-Column KPI Summary Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-2xl p-5">
          <p className="text-xs font-semibold text-slate-500">Total Complaints</p>
          <p className="mt-2 text-3xl font-bold text-slate-900 font-mono-tabular">
            {metrics.total}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-5">
          <p className="text-xs font-semibold text-blue-700">Submitted</p>
          <p className="mt-2 text-3xl font-bold text-blue-700 font-mono-tabular">
            {metrics.submitted}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-5">
          <p className="text-xs font-semibold text-amber-700">In Progress</p>
          <p className="mt-2 text-3xl font-bold text-amber-700 font-mono-tabular">
            {metrics.inProgress}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-5">
          <p className="text-xs font-semibold text-emerald-700">Resolved</p>
          <p className="mt-2 text-3xl font-bold text-emerald-700 font-mono-tabular">
            {metrics.resolved}
          </p>
        </div>
      </section>

      {/* Interactive Live Water Issues Google Map */}
      <section className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <MapPin className="w-5 h-5 text-blue-700" />
            <div>
              <h2 className="text-base font-bold text-slate-900">Live Water Complaints Map</h2>
              <p className="text-xs text-slate-500">
                Showing {geolocatedCount} mapped locations · Blue: Submitted · Amber: In Progress · Green: Resolved
              </p>
            </div>
          </div>
          {selectedMapId && (
            <button
              type="button"
              onClick={() => setSelectedMapId(null)}
              className="text-xs font-semibold text-blue-700 hover:underline cursor-pointer whitespace-nowrap"
            >
              Reset map view
            </button>
          )}
        </div>

        <ComplaintsMap
          apiKey={mapsApiKey}
          complaints={filteredComplaints}
          selectedId={selectedMapId}
          onSelectComplaint={(id) => setSelectedMapId(id)}
          heightClass="h-[340px] sm:h-[400px]"
        />
      </section>

      {/* Community Complaint Detection Panel */}
      {clusters.length > 0 && (
        <section className="bg-white border border-violet-200 rounded-2xl p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
            <div className="flex items-center gap-2.5">
              <Users className="w-5 h-5 text-violet-700" />
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Community Complaint Hotspots
                </h2>
                <p className="text-xs text-slate-500">
                  Detected clusters of similar open reports in nearby localities (individual records remain separate).
                </p>
              </div>
            </div>
            {activeClusterKey && (
              <button
                type="button"
                onClick={() => {
                  setActiveClusterKey(null);
                  setSelectedMapId(null);
                }}
                className="text-xs font-semibold text-blue-700 hover:underline cursor-pointer whitespace-nowrap"
              >
                Show all complaints
              </button>
            )}
          </div>

          <div className="mt-4 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {clusters.map((cluster) => {
              const selected = activeClusterKey === cluster.key;
              return (
                <button
                  key={cluster.key}
                  type="button"
                  onClick={() => {
                    const next = selected ? null : cluster.key;
                    setActiveClusterKey(next);
                    setSelectedMapId(next ? cluster.complaintIds[0] : null);
                  }}
                  className={`text-left p-4 rounded-xl border transition-colors cursor-pointer ${
                    selected
                      ? 'bg-violet-50 border-violet-500'
                      : 'bg-slate-50/70 border-slate-200 hover:border-violet-300'
                  }`}
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-sm font-bold text-slate-900">
                      {cluster.localityLabel}
                    </span>
                    <span className="text-xs font-mono-tabular font-bold text-violet-700 whitespace-nowrap">
                      {cluster.count} similar reports
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-600">
                    {cluster.category} · IDs: {cluster.complaintIds.join(', ')}
                  </p>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Search & Filter Controls + Complaint Table */}
      <section className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-200 flex flex-col lg:flex-row gap-3 lg:items-center justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by ID, location, or problem..."
              className="w-full min-h-[44px] pl-10 pr-4 rounded-xl border border-slate-300 bg-slate-50/60 text-sm text-slate-900 focus:bg-white focus:border-blue-600 focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value as ComplaintCategory | 'All')}
              aria-label="Filter by category"
              className="min-h-[44px] px-3.5 rounded-xl border border-slate-300 bg-white text-sm text-slate-800 focus:border-blue-600 focus:outline-none"
            >
              <option value="All">All Categories</option>
              {COMPLAINT_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>

            <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-xl">
              {(['All', ...COMPLAINT_STATUSES] as const).map((status) => (
                <button
                  key={status}
                  type="button"
                  onClick={() => setStatusFilter(status)}
                  className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    statusFilter === status
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {status}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Desktop High-Density Table */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-500">
                <th className="py-3.5 px-5">Complaint ID</th>
                <th className="py-3.5 px-4">Location & Problem</th>
                <th className="py-3.5 px-4">Category</th>
                <th className="py-3.5 px-4">Reported</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filteredComplaints.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-500">
                    No complaints match your current search and filters.
                  </td>
                </tr>
              ) : (
                filteredComplaints.map((c) => {
                  const clusterCount = clusterCountById.get(c.id) || 0;
                  const isMapFocused = selectedMapId === c.id;
                  return (
                    <tr
                      key={c.id}
                      className={`transition-colors ${
                        isMapFocused ? 'bg-blue-50/50' : 'hover:bg-slate-50/70'
                      }`}
                    >
                      <td className="py-4 px-5 align-top">
                        <button
                          type="button"
                          onClick={() => setSelectedMapId(c.id)}
                          className="font-mono-tabular font-semibold text-blue-700 hover:underline cursor-pointer"
                        >
                          {c.id}
                        </button>
                      </td>
                      <td className="py-4 px-4 align-top max-w-md">
                        <div className="font-semibold text-slate-900">
                          {c.location}
                          {clusterCount >= 2 && (
                            <span className="ml-2 text-xs font-semibold text-violet-700">
                              · {clusterCount} nearby
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 text-xs text-slate-600 leading-relaxed">
                          {c.description}
                        </p>
                        {c.duration && c.duration !== 'Not specified' && (
                          <p className="mt-0.5 text-xs text-slate-400">Duration: {c.duration}</p>
                        )}
                      </td>
                      <td className="py-4 px-4 align-top text-slate-700 whitespace-nowrap">
                        {c.category}
                      </td>
                      <td className="py-4 px-4 align-top text-xs text-slate-500 font-mono-tabular whitespace-nowrap">
                        {new Date(c.createdAt).toLocaleDateString()}
                        <br />
                        {new Date(c.createdAt).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </td>
                      <td className="py-4 px-4 align-top">{renderStatusText(c.status)}</td>
                      <td className="py-4 px-5 align-top text-right">
                        <div className="inline-flex items-center justify-end gap-2">
                          <select
                            value={c.status}
                            disabled={!authToken || updatingId === c.id}
                            onChange={(e) =>
                              void handleStatusChange(c.id, e.target.value as ComplaintStatus)
                            }
                            aria-label={`Update status for ${c.id}`}
                            className="min-h-[38px] px-3 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-800 disabled:bg-slate-100 disabled:text-slate-400 focus:border-blue-600 focus:outline-none cursor-pointer"
                          >
                            {COMPLAINT_STATUSES.map((s) => (
                              <option key={s} value={s}>
                                {s}
                              </option>
                            ))}
                          </select>

                          {authToken &&
                            (confirmDeleteId === c.id ? (
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  disabled={deletingId === c.id}
                                  onClick={() => void handleDelete(c.id)}
                                  className="min-h-[38px] px-2.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold cursor-pointer"
                                >
                                  Confirm
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(null)}
                                  className="min-h-[38px] px-2 rounded-lg border border-slate-200 text-slate-600 text-xs font-semibold cursor-pointer"
                                >
                                  Cancel
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(c.id)}
                                aria-label={`Delete ${c.id}`}
                                className="min-h-[38px] min-w-[38px] rounded-lg border border-slate-200 hover:border-red-300 hover:bg-red-50 text-slate-500 hover:text-red-700 inline-flex items-center justify-center cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            ))}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Mobile Stacked Rows */}
        <div className="md:hidden divide-y divide-slate-100">
          {filteredComplaints.length === 0 ? (
            <p className="py-10 px-4 text-center text-sm text-slate-500">
              No complaints match your current search and filters.
            </p>
          ) : (
            filteredComplaints.map((c) => {
              const clusterCount = clusterCountById.get(c.id) || 0;
              return (
                <div key={c.id} className="p-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedMapId(c.id)}
                      className="font-mono-tabular font-semibold text-sm text-blue-700 cursor-pointer"
                    >
                      {c.id}
                    </button>
                    {renderStatusText(c.status)}
                  </div>
                  <p className="text-sm font-bold text-slate-900">
                    {c.location}
                    {clusterCount >= 2 && (
                      <span className="ml-1.5 text-xs font-semibold text-violet-700">
                        · {clusterCount} nearby
                      </span>
                    )}
                  </p>
                  <p className="text-xs text-slate-600 leading-relaxed">{c.description}</p>
                  <div className="flex flex-wrap items-center justify-between gap-2.5 pt-1">
                    <span className="text-xs text-slate-500">
                      {c.category} · {new Date(c.createdAt).toLocaleDateString()}
                    </span>
                    <div className="flex items-center gap-2">
                      <select
                        value={c.status}
                        disabled={!authToken || updatingId === c.id}
                        onChange={(e) =>
                          void handleStatusChange(c.id, e.target.value as ComplaintStatus)
                        }
                        aria-label={`Update status for ${c.id}`}
                        className="min-h-[40px] px-3 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-800 disabled:bg-slate-100 disabled:text-slate-400"
                      >
                        {COMPLAINT_STATUSES.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>

                      {authToken &&
                        (confirmDeleteId === c.id ? (
                          <button
                            type="button"
                            disabled={deletingId === c.id}
                            onClick={() => void handleDelete(c.id)}
                            className="min-h-[40px] px-3 rounded-lg bg-red-600 text-white text-xs font-semibold cursor-pointer"
                          >
                            Confirm Delete
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(c.id)}
                            aria-label={`Delete ${c.id}`}
                            className="min-h-[40px] min-w-[40px] rounded-lg border border-slate-200 text-slate-500 hover:text-red-700 inline-flex items-center justify-center cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        ))}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </section>
    </div>
  );
}
