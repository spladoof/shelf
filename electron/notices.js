const FEED = 'https://raw.githubusercontent.com/spladoof/shelf/main/notices.json';
const MAX_NOTICES = 30;
const LIMIT = { title: 120, body: 1000 };

const clamp = (value, max) => String(value).replace(/\s+/g, ' ').trim().slice(0, max);

/**
 * Fetch the announcements feed.
 *
 * The feed is a plain JSON file in the repository, so publishing a notice is a
 * commit rather than a deployment. Entries are trimmed and length-capped here,
 * and the renderer prints them as text - a notice is a message to read, never
 * markup to execute.
 *
 * Being offline is the normal case for a launcher, not an error worth
 * surfacing, so a failed fetch returns nothing at all.
 */
export async function fetchNotices() {
  let response;
  try {
    response = await fetch(FEED, {
      signal: AbortSignal.timeout(8000),
      // Otherwise the CDN keeps serving a stale copy long after a notice is
      // published, which makes the feed feel broken.
      cache: 'no-cache',
    });
  } catch {
    return [];
  }
  if (!response.ok) return [];

  let parsed;
  try {
    parsed = await response.json();
  } catch {
    return [];
  }
  if (!Array.isArray(parsed)) return [];

  return parsed
    .filter((n) => n && typeof n.id === 'string' && typeof n.title === 'string')
    .slice(0, MAX_NOTICES)
    .map((n) => ({
      id: n.id,
      title: clamp(n.title, LIMIT.title),
      body: n.body ? clamp(n.body, LIMIT.body) : '',
      date: typeof n.date === 'string' ? n.date : null,
    }));
}
