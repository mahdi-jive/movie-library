package work.buildordev.movielibrary

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

internal const val BASE_URL = "https://movie-library.buildordev.workers.dev"

internal data class Film(
    val id: Int,
    val title: String,
    val original: String,
    val year: Int,
    val rating: String,
    val image: String?,
    val synopsis: String = "",
    val director: String = "",
    val country: String = "",
    val runtime: Int? = null,
    val genres: List<String> = emptyList(),
    val actors: List<String> = emptyList(),
    val dubbed: String = "unknown",
    val watchStatus: String? = null,
    val favorite: Boolean = false,
    val userRating: Int? = null,
    val averageRating: String? = null,
    val ratingCount: Int = 0
)

internal data class StreamLink(val id: Int, val title: String, val quality: String, val audio: String, val mimeType: String? = null, val sourceUrl: String)
internal data class FilmDetails(
    val film: Film,
    val links: List<StreamLink>,
    val awards: List<String>,
    val comments: List<Pair<String, String>>,
    val similar: List<Film>
)
internal data class MoviePage(val items: List<Film>, val total: Int, val page: Int, val totalPages: Int)
internal data class MovieCollection(val id: Int, val title: String, val description: String, val isPublic: Boolean, val slug: String, val count: Int)
internal data class CollectionDetails(val collection: MovieCollection, val films: List<Film>)

internal class MovieApi(private val context: Context) {
    private fun cookie(): String? = SessionStore.read(context)

    suspend fun request(path: String, method: String = "GET", body: JSONObject? = null): JSONObject =
        withContext(Dispatchers.IO) {
            val connection = (URL(BASE_URL + path).openConnection() as HttpURLConnection).apply {
                requestMethod = method
                connectTimeout = 12_000
                readTimeout = 25_000
                useCaches = true
                setRequestProperty("Accept", "application/json")
                setRequestProperty("Cache-Control", "no-cache")
                cookie()?.let { setRequestProperty("Cookie", it) }
                if (body != null) {
                    setRequestProperty("Content-Type", "application/json; charset=utf-8")
                    setRequestProperty("Origin", BASE_URL)
                    doOutput = true
                }
            }
            try {
                if (body != null) connection.outputStream.use { it.write(body.toString().toByteArray(Charsets.UTF_8)) }
                val headers = connection.headerFields.entries
                    .filter { it.key.equals("Set-Cookie", true) }
                    .flatMap { it.value.orEmpty() }
                SessionStore.save(context, headers)
                val code = connection.responseCode
                val stream = if (code in 200..299) connection.inputStream else connection.errorStream
                val raw = stream?.bufferedReader(Charsets.UTF_8)?.use { it.readText() }.orEmpty()
                if (code !in 200..299) {
                    val message = runCatching { JSONObject(raw).optString("error") }.getOrNull()
                    throw ApiException(message?.takeIf { it.isNotBlank() } ?: "خطای ارتباط با سرور (HTTP $code)", code)
                }
                if (raw.isBlank()) JSONObject() else JSONObject(raw)
            } finally {
                connection.disconnect()
            }
        }

    suspend fun films(page: Int = 1, query: String = "", sort: String = "release_year_desc", genre: String = "", year: String = ""): MoviePage {
        val params = buildString {
            append("?page=").append(page).append("&pageSize=24&sort=").append(sort)
            if (query.isNotBlank()) append("&q=").append(query.urlEncode())
            if (genre.isNotBlank()) append("&genre=").append(genre.urlEncode())
            if (year.isNotBlank()) append("&year=").append(year.urlEncode())
        }
        val json = request("/api/v1/films$params")
        return MoviePage(json.films("items"), json.optInt("total"), json.optInt("page", page), json.optInt("totalPages", 1))
    }

    suspend fun details(id: Int): FilmDetails {
        val json = request("/api/v1/films/$id")
        var film = json.toFilm()
        val saved = runCatching { request("/api/watchlist/$id") }.getOrNull()
        if (saved?.optBoolean("saved") == true) film = film.copy(watchStatus = saved.optString("status"), favorite = saved.optBoolean("is_favorite"))
        val links = json.optJSONArray("links").asObjects().map {
            val sourceUrl = it.optString("url")
            val extension = sourceUrl.substringBefore('?').substringBefore('#').substringAfterLast('.', "").lowercase()
            val mimeType = when (extension) {
                "mkv" -> androidx.media3.common.MimeTypes.VIDEO_MATROSKA
                "mp4", "m4v" -> androidx.media3.common.MimeTypes.VIDEO_MP4
                "webm" -> androidx.media3.common.MimeTypes.VIDEO_WEBM
                else -> null
            }
            StreamLink(it.optInt("id"), it.optString("title"), it.optString("quality"), it.optString("audio_type"), mimeType, sourceUrl)
        }
        val awards = json.optJSONArray("awards").asObjects().map {
            "${it.optString("name")} • ${it.optString("category")} (${it.optString("year")})"
        }
        val comments = json.optJSONArray("comments").asObjects().map {
            it.optString("display_name") to it.optString("body")
        }
        val similar = runCatching { request("/api/v1/films/$id/similar").films("items") }.getOrDefault(emptyList())
        return FilmDetails(film, links, awards, comments, similar)
    }

    suspend fun watchlist(): List<Film> = request("/api/watchlist").films("items")
    suspend fun setWatchlist(id: Int, status: String? = null, favorite: Boolean? = null) {
        val body = JSONObject()
        if (status != null) body.put("status", status)
        if (favorite != null) body.put("is_favorite", favorite)
        request("/api/watchlist/$id", "PUT", body)
    }
    suspend fun removeWatchlist(id: Int) { request("/api/watchlist/$id", "DELETE") }
    suspend fun mood(key: String): List<Film> = request("/api/v1/discovery/moods?mood=$key").films("items")
    suspend fun nextRecommendation(exclude: Int = 0): Film? =
        request("/api/recommendations/next?exclude=$exclude").optJSONObject("film")?.toFilm()
    suspend fun recommendationState(id: Int, state: String) {
        request("/api/recommendations/$id/state", "POST", JSONObject().put("state", state))
    }
    suspend fun rate(id: Int, rating: Int) { request("/api/films/$id/rating", "PUT", JSONObject().put("rating", rating)) }
    suspend fun comment(id: Int, body: String) { request("/api/films/$id/comments", "POST", JSONObject().put("body", body)) }
    suspend fun collections(): List<MovieCollection> = request("/api/collections").optJSONArray("items").asObjects().map {
        MovieCollection(it.optInt("id"), it.optString("title"), it.optString("description"), it.optInt("is_public") == 1, it.optString("slug"), it.optInt("film_count"))
    }
    suspend fun collectionFilms(id: Int): List<Film> = request("/api/collections/$id").optJSONObject("collection")?.films("films") ?: emptyList()
    suspend fun createCollection(title: String, description: String) {
        request("/api/collections", "POST", JSONObject().put("title", title).put("description", description).put("is_public", false))
    }
    suspend fun addToCollection(collectionId: Int, filmId: Int) {
        request("/api/collections/$collectionId/films", "POST", JSONObject().put("film_id", filmId))
    }
    suspend fun logout() {
        request("/api/logout", "POST", JSONObject())
        SessionStore.clear(context)
    }
    suspend fun me(): JSONObject = request("/api/me")
    suspend fun exchangeGithubCode(code: String) {
        request("/auth/github/mobile/exchange", "POST", JSONObject().put("code", code))
    }

    suspend fun login(email: String, password: String) {
        request("/auth/email", "POST", JSONObject().put("email", email).put("password", password))
    }
    suspend fun register(name: String, email: String, password: String) {
        request("/auth/register", "POST", JSONObject().put("displayName", name).put("email", email).put("password", password))
    }

    suspend fun streamUrl(filmId: Int, linkId: Int): String {
        // The player calls the same member-only proxy and forwards the encrypted session cookie.
        return "$BASE_URL/api/v1/films/$filmId/stream/$linkId"
    }
}

internal class ApiException(message: String, val status: Int) : Exception(message)

private fun String.urlEncode(): String = java.net.URLEncoder.encode(this, "UTF-8")
private fun JSONObject.films(key: String): List<Film> = optJSONArray(key).asObjects().map { it.toFilm() }
private fun JSONArray?.asObjects(): List<JSONObject> = if (this == null) emptyList() else (0 until length()).mapNotNull { optJSONObject(it) }
private fun JSONObject.toFilm(): Film {
    val imagePath = optString("primary_image_url").takeIf { it.isNotBlank() && it != "null" }
    val image = imagePath?.let { if (it.startsWith("http")) it else BASE_URL + it }
    val rating = opt("imdb_rating")?.toString()?.takeIf { it != "null" } ?: "—"
    val stats = optJSONObject("userRating")
    return Film(
        id = optInt("id"),
        title = optString("title_fa"),
        original = optString("title_original"),
        year = optInt("release_year"),
        rating = rating,
        image = image,
        synopsis = optString("synopsis"),
        director = optString("director"),
        country = optString("country"),
        runtime = optInt("runtime_minutes").takeIf { it > 0 },
        genres = optJSONArray("genres").asStrings(),
        actors = optJSONArray("actors").asStrings(),
        dubbed = optString("dubbed_fa", "unknown"),
        watchStatus = optString("watchlist_status").takeIf { it.isNotBlank() && it != "null" },
        favorite = optInt("watchlist_favorite") == 1,
        userRating = stats?.optInt("mine")?.takeIf { it > 0 },
        averageRating = stats?.opt("average")?.toString()?.takeIf { it != "null" },
        ratingCount = stats?.optInt("count") ?: 0
    )
}
private fun JSONArray?.asStrings(): List<String> = if (this == null) emptyList() else (0 until length()).mapNotNull { optString(it).takeIf(String::isNotBlank) }
