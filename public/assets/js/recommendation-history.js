export const RECOMMENDATION_COOLDOWN_MS = 7 * 24 * 60 * 60 * 1000;

export function readRecommendationHistory(storage, key) {
  try {
    const value = JSON.parse(storage.getItem(key) || "[]");
    if (!Array.isArray(value)) return [];
    return value.filter(item =>
      Number.isSafeInteger(Number(item?.id)) &&
      Number.isFinite(Number(item?.shownAt)) &&
      Number(item.id) > 0
    ).map(item => ({ id: Number(item.id), shownAt: Number(item.shownAt) }));
  } catch {
    return [];
  }
}

export function recordRecommendation(history, filmId, shownAt = Date.now()) {
  const id = Number(filmId);
  if (!Number.isSafeInteger(id) || id < 1) return history;
  return [...history.filter(item => Number(item.id) !== id), { id, shownAt }].slice(-500);
}

export function chooseRecommendation(films, history, now = Date.now(), random = Math.random) {
  if (!Array.isArray(films) || films.length === 0) return null;
  const shownAtById = new Map((history || []).map(item => [Number(item.id), Number(item.shownAt)]));
  const fresh = films.filter(film => {
    const shownAt = shownAtById.get(Number(film.id));
    return !Number.isFinite(shownAt) || now - shownAt >= RECOMMENDATION_COOLDOWN_MS;
  });
  if (fresh.length) return fresh[Math.min(fresh.length - 1, Math.floor(random() * fresh.length))];

  const oldestShownAt = Math.min(...films.map(film => shownAtById.get(Number(film.id)) ?? 0));
  const oldest = films.filter(film => (shownAtById.get(Number(film.id)) ?? 0) === oldestShownAt);
  return oldest[Math.min(oldest.length - 1, Math.floor(random() * oldest.length))];
}
