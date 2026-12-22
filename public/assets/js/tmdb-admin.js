const searchForm = document.getElementById("tmdb-search-form");
const discoverForm = document.getElementById("tmdb-discover-form");
const resultsHost = document.getElementById("tmdb-results");
const detailHost = document.getElementById("tmdb-detail");
const statusHost = document.getElementById("tmdb-status");
const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, ch => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[ch]));
const imageUrl = path => path ? "https://image.tmdb.org/t/p/w342" + path : "";
let selectedMovie = null;

async function checkTmdbStatus() {
  const settingsStatus = document.getElementById("tmdb-settings-status");
  try {
    const data = await requestJson("/api/admin/tmdb/status");
    if (settingsStatus) settingsStatus.textContent = data.configured ? "توکن ثبت شده است. مقدار آن به دلایل امنیتی نمایش داده نمی‌شود." : "هنوز توکنی ثبت نشده است.";
    if (!data.configured) statusHost.textContent = "ابتدا توکن دسترسی را در بخش تنظیم اتصال TMDB ثبت کنید.";
  } catch (error) {
    if (settingsStatus) settingsStatus.textContent = error.message;
    statusHost.textContent = error.message;
  }
}


const settingsForm = document.getElementById("tmdb-settings-form");
settingsForm?.addEventListener("submit", async event => {
  event.preventDefault();
  const input = document.getElementById("tmdb-access-token");
  const button = document.getElementById("tmdb-settings-save");
  const status = document.getElementById("tmdb-settings-status");
  const token = input.value.trim();
  if (!token) { status.textContent = "ابتدا توکن جدید را وارد کنید."; return; }
  button.disabled = true;
  status.textContent = "در حال ذخیره توکن...";
  try {
    const response = await fetch("/api/admin/tmdb/settings", {
      method: "POST", credentials: "same-origin", cache: "no-store",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ accessToken: token })
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || "ذخیره توکن انجام نشد.");
    input.value = "";
    status.textContent = "توکن با موفقیت ذخیره شد. مقدار آن دیگر در فرم قابل مشاهده نیست.";
    await checkTmdbStatus();
  } catch (error) { status.textContent = error.message; }
  finally { button.disabled = false; }
});
document.getElementById("tmdb-settings-clear")?.addEventListener("click", async () => {
  if (!confirm("توکن ذخیره‌شده TMDB حذف شود؟")) return;
  const status = document.getElementById("tmdb-settings-status");
  const button = document.getElementById("tmdb-settings-clear");
  button.disabled = true;
  try {
    const response = await fetch("/api/admin/tmdb/settings", {
      method: "POST", credentials: "same-origin", cache: "no-store",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ accessToken: "" })
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || "حذف توکن انجام نشد.");
    status.textContent = "توکن ذخیره‌شده حذف شد.";
  } catch (error) { status.textContent = error.message; }
  finally { button.disabled = false; }
});

async function requestJson(url) {
  const response = await fetch(url, { credentials: "same-origin", cache: "no-store" });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "درخواست ناموفق بود.");
  return data;
}

function renderResults(items) {
  resultsHost.innerHTML = items.map(movie => {
    const poster = imageUrl(movie.poster_path);
    return '<article class="tmdb-result">' +
      (poster ? '<img src="' + escapeHtml(poster) + '" alt="" loading="lazy">' : '<div class="tmdb-no-poster">بدون پوستر</div>') +
      '<div class="tmdb-result-body"><strong>' + escapeHtml(movie.title || movie.original_title) + '</strong>' +
      '<small>' + escapeHtml((movie.release_date || "").slice(0,4) || "سال نامشخص") + ' · امتیاز TMDB: ' + escapeHtml(movie.vote_average ?? "—") + ' (' + escapeHtml(movie.vote_count ?? 0) + ' رأی)</small>' +
      '<p>' + escapeHtml(movie.overview || "خلاصه داستان موجود نیست.") + '</p>' +
      '<button class="btn light" type="button" data-tmdb-id="' + Number(movie.id) + '">بررسی و انتخاب</button></div></article>';
  }).join("") || '<p class="section-help">نتیجه‌ای پیدا نشد.</p>';
}

async function searchMovies(event) {
  event?.preventDefault();
  const query = document.getElementById("tmdb-query").value.trim();
  const year = document.getElementById("tmdb-year").value.trim();
  if (query.length < 2) { statusHost.textContent = "حداقل دو نویسه برای جستجو وارد کنید."; return; }
  statusHost.textContent = "در حال جستجو در TMDB...";
  resultsHost.innerHTML = "";
  detailHost.innerHTML = "";
  try {
    const params = new URLSearchParams({ query, page: "1" });
    if (year) params.set("year", year);
    const data = await requestJson("/api/admin/tmdb/search?" + params);
    renderResults(data.results || []);
    statusHost.textContent = (data.total_results || 0) + " نتیجه در TMDB پیدا شد.";
  } catch (error) { statusHost.textContent = error.message; }
}

async function loadDetails(id) {
  statusHost.textContent = "در حال دریافت جزئیات، عوامل و شناسه‌های خارجی...";
  try {
    const data = await requestJson("/api/admin/tmdb/movie/" + id);
    selectedMovie = data;
    const director = data.credits?.crew?.find(person => person.job === "Director")?.name || "نامشخص";
    const cast = (data.credits?.cast || []).slice(0,5).map(person => person.name);
    const genres = (data.genres || []).map(genre => genre.name);
    const countries = (data.production_countries || []).map(country => country.name);
    const poster = imageUrl(data.poster_path);
    detailHost.innerHTML = '<div class="tmdb-detail-card">' +
      (poster ? '<img src="' + escapeHtml(poster) + '" alt="" loading="lazy">' : '') +
      '<div><h4>' + escapeHtml(data.title || data.original_title) + ' (' + escapeHtml((data.release_date || "").slice(0,4)) + ')</h4>' +
      '<p>' + escapeHtml(data.overview || "خلاصه داستان موجود نیست.") + '</p>' +
      '<div class="tmdb-meta"><span>کارگردان: ' + escapeHtml(director) + '</span><span>بازیگران: ' + escapeHtml(cast.join("، ") || "نامشخص") + '</span>' +
      '<span>ژانرها: ' + escapeHtml(genres.join("، ") || "نامشخص") + '</span><span>کشورها: ' + escapeHtml(countries.join("، ") || "نامشخص") + '</span>' +
      '<span>مدت: ' + escapeHtml(data.runtime || "—") + ' دقیقه</span><span>امتیاز TMDB: ' + escapeHtml(data.vote_average ?? "—") + ' از ۱۰ · ' + escapeHtml(data.vote_count ?? 0) + ' رأی</span>' +
      '<span>IMDb ID: ' + escapeHtml(data.external_ids?.imdb_id || "ندارد") + '</span></div>' +
      (data.library_film_id ? '<p class="tmdb-warning">این فیلم قبلاً در کتابخانه ثبت شده است (شناسه داخلی: ' + Number(data.library_film_id) + ').</p>' :
      '<button class="btn primary" type="button" id="tmdb-use-film">انتقال اطلاعات به فرم ثبت فیلم</button>') +
      '</div></div>';
    document.getElementById("tmdb-use-film")?.addEventListener("click", fillFilmForm);
    statusHost.textContent = "جزئیات دریافت شد. امتیاز TMDB و IMDb جدا نگهداری می‌شوند.";
  } catch (error) { statusHost.textContent = error.message; }
}

function setField(name, value) {
  const field = document.querySelector('#film-form [name="' + name + '"]');
  if (field) field.value = value ?? "";
}

function addTags(name, values) {
  const input = document.querySelector('[data-tag-editor="' + name + '"] input');
  if (!input) return;
  for (const value of values) {
    input.value = value;
    input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
  }
}

function fillFilmForm() {
  if (!selectedMovie) return;
  const movie = selectedMovie;
  const director = movie.credits?.crew?.find(person => person.job === "Director")?.name || "";
  const genres = (movie.genres || []).map(genre => genre.name);
  const actors = (movie.credits?.cast || []).slice(0,5).map(person => person.name);
  const countries = (movie.production_countries || []).map(country => country.name);
  const imdbId = movie.external_ids?.imdb_id || "";

  document.getElementById("new-film").click();
  setField("title_fa", movie.title || movie.original_title || "");
  setField("title_original", movie.original_title || movie.title || "");
  setField("release_year", (movie.release_date || "").slice(0,4));
  setField("director", director);
  setField("country", countries.join("، "));
  setField("runtime_minutes", movie.runtime || "");
  setField("synopsis", movie.overview || "");
  setField("imdb_url", imdbId ? "https://www.imdb.com/title/" + imdbId + "/" : "");
  setField("dubbed_fa", "unknown");
  setField("tmdb_id", movie.id);
  setField("tmdb_vote_average", movie.vote_average);
  setField("tmdb_vote_count", movie.vote_count);
  addTags("genres", genres);
  addTags("actors", actors);
  if (movie.poster_path) {
    const imageInput = document.getElementById("film-image-url");
    const addImage = document.getElementById("add-image-url");
    if (imageInput && addImage) {
      imageInput.value = "https://image.tmdb.org/t/p/w780" + movie.poster_path;
      addImage.click();
    }
  }
  const rating = document.querySelector('#film-form [name="imdb_rating"]');
  if (rating) { rating.value = ""; rating.focus(); }
  statusHost.textContent = "اطلاعات منتقل شد. عنوان فارسی و خلاصه را بازبینی و امتیاز واقعی IMDb را وارد کنید؛ امتیاز TMDB جایگزین IMDb نشده است.";
}

async function discoverMovies(event) {
  event?.preventDefault();
  const params = new URLSearchParams();
  for (const [field, key] of [["tmdb-discover-year","year"],["tmdb-discover-rating","minRating"],["tmdb-discover-votes","minVotes"],["tmdb-discover-sort","sort"]]) {
    const value = document.getElementById(field)?.value.trim();
    if (value) params.set(key, value);
  }
  statusHost.textContent = "در حال کشف فیلم‌ها با فیلترهای انتخاب‌شده...";
  resultsHost.innerHTML = "";
  detailHost.innerHTML = "";
  try {
    const data = await requestJson("/api/admin/tmdb/discover?" + params);
    renderResults(data.results || []);
    statusHost.textContent = (data.total_results || 0) + " فیلم مطابق فیلترها پیدا شد.";
  } catch (error) { statusHost.textContent = error.message; }
}

searchForm?.addEventListener("submit", searchMovies);
discoverForm?.addEventListener("submit", discoverMovies);
resultsHost?.addEventListener("click", event => {
  const button = event.target.closest("[data-tmdb-id]");
  if (button) loadDetails(Number(button.dataset.tmdbId));
});

document.querySelector('.navitem[data-tab="tools"]')?.addEventListener("click", checkTmdbStatus, { once: true });
