import { CommunityCluster, ComplaintRecord } from '../types';

const LOCATION_STOP_WORDS = new Set([
  'near',
  'opposite',
  'behind',
  'beside',
  'next',
  'to',
  'in',
  'at',
  'on',
  'of',
  'the',
  'and',
  'road',
  'rd',
  'street',
  'st',
  'main',
  'cross',
  'lane',
  'gali',
  'area',
  'locality',
  'ward',
  'block',
  'stage',
  'phase',
  'sector',
  'colony',
  'nagar',
  'layout',
  'circle',
  'chowk',
  'hatra',
  'ke',
  'paas',
  'pass',
]);

function extractLocalityTokens(location: string): string[] {
  return location
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((token) => token.length >= 3 && !LOCATION_STOP_WORDS.has(token) && !/^\d+$/.test(token));
}

function areNearbyLocations(locA: string, locB: string): boolean {
  const normA = locA.trim().toLowerCase();
  const normB = locB.trim().toLowerCase();
  if (!normA || !normB) return false;
  if (normA === normB || normA.includes(normB) || normB.includes(normA)) {
    return true;
  }

  const tokensA = extractLocalityTokens(normA);
  const tokensB = new Set(extractLocalityTokens(normB));
  if (tokensA.length === 0 || tokensB.size === 0) return false;

  const shared = tokensA.filter((token) => tokensB.has(token));
  return shared.length >= 1;
}

function chooseLocalityLabel(locations: string[]): string {
  const tokenFrequency = new Map<string, number>();
  for (const loc of locations) {
    const unique = new Set(extractLocalityTokens(loc));
    for (const token of unique) {
      tokenFrequency.set(token, (tokenFrequency.get(token) ?? 0) + 1);
    }
  }

  const topTokens = Array.from(tokenFrequency.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 2)
    .map(([token]) => token.charAt(0).toUpperCase() + token.slice(1));

  if (topTokens.length > 0) {
    return `${topTokens.join(' / ')} area`;
  }
  return locations[0] || 'Local area';
}

/**
 * Identifies community clusters of individual complaints sharing the same category
 * and nearby/overlapping locations without merging or mutating individual records.
 */
export function detectCommunityClusters(complaints: ComplaintRecord[]): CommunityCluster[] {
  const active = complaints.filter((c) => c.status !== 'Resolved');
  const visited = new Set<string>();
  const clusters: CommunityCluster[] = [];

  for (let i = 0; i < active.length; i++) {
    const seed = active[i];
    if (visited.has(seed.id)) continue;

    const group: ComplaintRecord[] = [seed];
    visited.add(seed.id);

    for (let j = i + 1; j < active.length; j++) {
      const candidate = active[j];
      if (visited.has(candidate.id)) continue;
      if (candidate.category !== seed.category) continue;

      if (group.some((member) => areNearbyLocations(member.location, candidate.location))) {
        group.push(candidate);
        visited.add(candidate.id);
      }
    }

    if (group.length >= 2) {
      const sortedDates = group
        .map((g) => g.createdAt)
        .sort((a, b) => new Date(b).getTime() - new Date(a).getTime());

      clusters.push({
        key: `${seed.category}::${group.map((g) => g.id).sort().join('-')}`,
        category: seed.category,
        localityLabel: chooseLocalityLabel(group.map((g) => g.location)),
        complaintIds: group.map((g) => g.id),
        count: group.length,
        latestAt: sortedDates[0] ?? seed.createdAt,
      });
    }
  }

  return clusters.sort((a, b) => b.count - a.count);
}

export function getSimilarReportCountForComplaint(
  complaint: ComplaintRecord,
  allComplaints: ComplaintRecord[],
): number {
  const clusters = detectCommunityClusters(allComplaints);
  const match = clusters.find((cluster) => cluster.complaintIds.includes(complaint.id));
  return match ? match.count : 0;
}
