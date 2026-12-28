package work.buildordev.movielibrary

import android.app.DownloadManager
import android.content.Context
import android.content.ClipData
import android.content.Intent
import android.os.Environment
import android.net.Uri
import androidx.activity.compose.BackHandler
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.core.graphics.drawable.toBitmap
import androidx.compose.ui.viewinterop.AndroidView
import androidx.media3.common.MediaItem
import androidx.media3.common.Player
import androidx.media3.datasource.DefaultHttpDataSource
import androidx.media3.exoplayer.DefaultLoadControl
import androidx.media3.exoplayer.ExoPlayer
import androidx.media3.exoplayer.source.DefaultMediaSourceFactory
import androidx.media3.ui.AspectRatioFrameLayout
import androidx.media3.ui.PlayerView
import coil.compose.AsyncImage
import coil.imageLoader
import coil.request.ImageRequest
import androidx.palette.graphics.Palette
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONObject

private val Bg = Color(0xFF080B14)
private val Panel = Color(0xFF111827)
private val Raised = Color(0xFF1E293B)
private val Purple = Color(0xFF8B5CF6)
private val Teal = Color(0xFF22D3EE)
private val MainText = Color(0xFFF8FAFC)
private val Muted = Color(0xFF94A3B8)
private val Red = Color(0xFFF87171)
private enum class Tab(val title: String, val icon: androidx.compose.ui.graphics.vector.ImageVector) {
    Discover("کشف", Icons.Default.Explore), Films("فیلم‌ها", Icons.Default.Movie),
    List("فهرست من", Icons.Default.Bookmarks), Collections("مجموعه‌ها", Icons.Default.CollectionsBookmark),
    Account("حساب", Icons.Default.AccountCircle)
}

@Composable
internal fun MovieLibraryApp(githubAuthCode: String? = null, onGithubAuthCodeHandled: () -> Unit = {}) {
    val context = androidx.compose.ui.platform.LocalContext.current
    val api = remember { MovieApi(context.applicationContext) }
    val scope = rememberCoroutineScope()
    var tab by remember { mutableStateOf(Tab.Discover) }
    var films by remember { mutableStateOf(emptyList<Film>()) }
    var watchlist by remember { mutableStateOf(emptyList<Film>()) }
    var collections by remember { mutableStateOf(emptyList<MovieCollection>()) }
    var detail by remember { mutableStateOf<FilmDetails?>(null) }
    var activeCollection by remember { mutableStateOf<MovieCollection?>(null) }
    var collectionItems by remember { mutableStateOf(emptyList<Film>()) }
    var playing by remember { mutableStateOf<Pair<Film, StreamLink>?>(null) }
    var user by remember { mutableStateOf<JSONObject?>(null) }
    var permissions by remember { mutableStateOf(emptySet<String>()) }
    var signedIn by remember { mutableStateOf(false) }
    var query by remember { mutableStateOf("") }
    var genre by remember { mutableStateOf("") }
    var year by remember { mutableStateOf("") }
    var sort by remember { mutableStateOf("release_year_desc") }
    var page by remember { mutableIntStateOf(1) }
    var pages by remember { mutableIntStateOf(1) }
    var mood by remember { mutableStateOf("mind") }
    var moodFilms by remember { mutableStateOf(emptyList<Film>()) }
    var recommendation by remember { mutableStateOf<Film?>(null) }
    var watchFilter by remember { mutableStateOf("all") }
    var busy by remember { mutableStateOf(false) }
    var error by remember { mutableStateOf("") }
    var toast by remember { mutableStateOf("") }
    var authDialog by remember { mutableStateOf(false) }
    var registering by remember { mutableStateOf(false) }
    var createCollection by remember { mutableStateOf(false) }
    var collectionTitle by remember { mutableStateOf("") }
    var collectionDescription by remember { mutableStateOf("") }

    fun task(block: suspend () -> Unit) {
        scope.launch {
            busy = true
            error = ""
            try { block() } catch (e: Exception) { error = e.message ?: "خطای نامشخص" }
            busy = false
        }
    }
    suspend fun refreshIdentity() {
        val me = api.me()
        signedIn = me.optBoolean("authenticated")
        user = me.optJSONObject("user")
        val arr = me.optJSONArray("permissions")
        permissions = if (arr == null) emptySet() else (0 until arr.length()).map { arr.optString(it) }.toSet()
    }
    fun openFilm(film: Film) { task { detail = api.details(film.id) } }
    fun downloadFilm(film: Film, link: StreamLink) {
        if (!signedIn) { authDialog = true; return }
        val downloadId = enqueueMovieDownload(context, film, link)
        toast = if (downloadId != null) "دانلود به صف اضافه شد؛ از اعلان‌ها پیگیری کن" else "شروع دانلود ممکن نشد؛ لینک را بررسی کن"
    }
    fun refreshCurrent() {
        task {
            when (tab) {
                Tab.Discover -> moodFilms = api.mood(mood)
                Tab.Films -> { val p = api.films(page, query, sort, genre, year); films = p.items; pages = p.totalPages }
                Tab.List -> watchlist = api.watchlist()
                Tab.Collections -> collections = api.collections()
                Tab.Account -> refreshIdentity()
            }
        }
    }

    LaunchedEffect(githubAuthCode) {
        val code = githubAuthCode ?: return@LaunchedEffect
        task {
            api.exchangeGithubCode(code)
            refreshIdentity()
            if (signedIn) {
                watchlist = api.watchlist()
                collections = api.collections()
                detail?.let { detail = api.details(it.film.id) }
                authDialog = false
                toast = "ورود با GitHub موفق بود"
            }
        }
        onGithubAuthCodeHandled()
    }

    LaunchedEffect(Unit) {
        task {
            refreshIdentity()
            moodFilms = api.mood(mood)
            if (signedIn) { watchlist = api.watchlist(); collections = api.collections() }
        }
    }
    LaunchedEffect(query, genre, year, sort, tab) {
        if (tab == Tab.Films) {
            delay(400)
            runCatching {
                page = 1
                val result = api.films(1, query.trim(), sort, genre.trim(), year.trim())
                films = result.items
                pages = result.totalPages
            }.onFailure { error = it.message ?: "خطا در دریافت فهرست" }
        }
    }
    LaunchedEffect(tab) {
        if (signedIn && tab == Tab.List) runCatching { watchlist = api.watchlist() }
        if (signedIn && tab == Tab.Collections) runCatching { collections = api.collections() }
    }
    LaunchedEffect(toast) { if (toast.isNotBlank()) { delay(2200); toast = "" } }

    BackHandler(enabled = playing != null || detail != null || activeCollection != null) {
        when { playing != null -> playing = null; detail != null -> detail = null; activeCollection != null -> activeCollection = null }
    }

    MaterialTheme(
        colorScheme = darkColorScheme(primary = Purple, secondary = Teal, background = Bg, surface = Panel, onBackground = MainText, onSurface = MainText, error = Red),
        typography = Typography(
            headlineMedium = TextStyle(fontWeight = FontWeight.ExtraBold, fontSize = 28.sp, lineHeight = 34.sp),
            titleLarge = TextStyle(fontWeight = FontWeight.Bold, fontSize = 21.sp, lineHeight = 28.sp),
            titleMedium = TextStyle(fontWeight = FontWeight.SemiBold, fontSize = 16.sp, lineHeight = 22.sp),
            bodyMedium = TextStyle(fontSize = 14.sp, lineHeight = 21.sp),
            labelSmall = TextStyle(fontWeight = FontWeight.Medium, fontSize = 11.sp)
        ),
        shapes = Shapes(medium = RoundedCornerShape(16.dp), large = RoundedCornerShape(24.dp))
    ) {
      CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Rtl) {
        Surface(Modifier.fillMaxSize(), color = Bg) {
            when {
                playing != null -> PlayerScreen(playing!!.first, playing!!.second, { playing = null })
                detail != null -> DetailScreen(
                    details = detail!!, signedIn = signedIn, collections = collections,
                    back = { detail = null }, play = { playing = detail!!.film to it },
                    download = { downloadFilm(detail!!.film, it) },
                    login = { registering = false; authDialog = true },
                    save = { status, favorite ->
                        if (!signedIn) authDialog = true else task {
                            api.setWatchlist(detail!!.film.id, status, favorite)
                            watchlist = api.watchlist()
                            detail = api.details(detail!!.film.id)
                            toast = "فهرست به‌روزرسانی شد"
                        }
                    },
                    rate = { value ->
                        if (!signedIn) authDialog = true else task {
                            api.rate(detail!!.film.id, value)
                            detail = api.details(detail!!.film.id)
                            toast = "امتیاز ثبت شد"
                        }
                    },
                    comment = { value ->
                        if (!signedIn) authDialog = true else task {
                            api.comment(detail!!.film.id, value)
                            toast = "نظر برای بررسی ارسال شد"
                        }
                    },
                    addCollection = { id -> task { api.addToCollection(id, detail!!.film.id); toast = "به مجموعه اضافه شد" } },
                    openFilm = ::openFilm
                )
                activeCollection != null -> CollectionDetail(activeCollection!!, collectionItems, { activeCollection = null }, ::openFilm)
                else -> Scaffold(
                    containerColor = Bg,
                    bottomBar = {
                        NavigationBar(containerColor = Panel, tonalElevation = 10.dp, windowInsets = NavigationBarDefaults.windowInsets) {
                            Tab.entries.forEach { item ->
                                NavigationBarItem(
                                    selected = tab == item, onClick = { tab = item },
                                    icon = { Icon(item.icon, item.title) }, label = { Text(item.title, fontSize = 10.sp) },
                                    colors = NavigationBarItemDefaults.colors(selectedIconColor = Purple, selectedTextColor = Purple, indicatorColor = Purple.copy(alpha = .15f), unselectedIconColor = Muted, unselectedTextColor = Muted)
                                )
                            }
                        }
                    }
                ) { padding ->
                    Column(Modifier.fillMaxSize().padding(padding)) {
                        Header(signedIn, { registering = false; authDialog = true }, ::refreshCurrent)
                        if (busy) LinearProgressIndicator(Modifier.fillMaxWidth(), color = Purple, trackColor = Panel)
                        if (error.isNotBlank()) ErrorMessage(error) { error = "" }
                        when (tab) {
                            Tab.Discover -> DiscoverPage(
                                mood, moodFilms, recommendation, signedIn && "recommendations.use" in permissions,
                                { key -> mood = key; task { moodFilms = api.mood(key) } },
                                { if (!signedIn) authDialog = true else task { recommendation = api.nextRecommendation(recommendation?.id ?: 0) } },
                                { state -> recommendation?.let { f -> task { api.recommendationState(f.id, state); recommendation = null; toast = "وضعیت ثبت شد" } } },
                                ::openFilm
                            )
                            Tab.Films -> BrowsePage(
                                films, query, genre, year, sort, page, pages,
                                { query = it }, { genre = it }, { year = it }, { sort = it },
                                { next -> task { page = next; val p = api.films(next, query, sort, genre, year); films = p.items; pages = p.totalPages } },
                                ::openFilm
                            )
                            Tab.List -> WatchlistPage(
                                signedIn, watchlist, watchFilter, { watchFilter = it },
                                { registering = false; authDialog = true }, ::openFilm,
                                { f -> task { api.removeWatchlist(f.id); watchlist = api.watchlist() } },
                                { f -> task { api.setWatchlist(f.id, favorite = !f.favorite); watchlist = api.watchlist() } }
                            )
                            Tab.Collections -> CollectionsPage(
                                signedIn, collections, { registering = false; authDialog = true }, { createCollection = true },
                                { c -> task { collectionItems = api.collectionFilms(c.id); activeCollection = c } }
                            )
                            Tab.Account -> AccountPage(
                                signedIn, user, permissions,
                                { registering = false; authDialog = true },
                                { task { api.logout(); signedIn = false; user = null; permissions = emptySet(); watchlist = emptyList(); collections = emptyList(); toast = "از حساب خارج شدید" } }
                            )
                        }
                    }
                }
            }

            if (authDialog) AuthDialog(registering, { registering = it }, { authDialog = false }, { context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse("$BASE_URL/auth/github/mobile"))) }) { name, email, password, create ->
                task {
                    if (create) api.register(name, email, password) else api.login(email, password)
                    refreshIdentity()
                    if (signedIn) {
                        watchlist = api.watchlist()
                        collections = api.collections()
                        detail?.let { detail = api.details(it.film.id) }
                    }
                    authDialog = false
                    toast = if (create) "ثبت‌نام انجام شد" else "ورود موفق"
                }
            }
            if (createCollection) AlertDialog(
                onDismissRequest = { createCollection = false }, containerColor = Panel,
                title = { Text("ساخت مجموعه", color = MainText) },
                text = { Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedTextField(collectionTitle, { collectionTitle = it }, label = { Text("عنوان") }, singleLine = true)
                    OutlinedTextField(collectionDescription, { collectionDescription = it }, label = { Text("توضیحات") }, minLines = 2)
                } },
                confirmButton = { TextButton(onClick = { task {
                    api.createCollection(collectionTitle, collectionDescription)
                    collections = api.collections()
                    collectionTitle = ""
                    collectionDescription = ""
                    createCollection = false
                    toast = "مجموعه ساخته شد"
                } }, enabled = collectionTitle.isNotBlank()) { Text("ایجاد") } },
                dismissButton = { TextButton(onClick = { createCollection = false }) { Text("انصراف") } }
            )
            if (toast.isNotBlank()) Box(Modifier.fillMaxSize().padding(bottom = 78.dp), contentAlignment = Alignment.BottomCenter) {
                Surface(color = Raised, shape = RoundedCornerShape(18.dp), shadowElevation = 10.dp) { Text(toast, color = MainText, modifier = Modifier.padding(14.dp)) }
            }
        }
      }
    }
}

@Composable
private fun Header(signedIn: Boolean, login: () -> Unit, refresh: () -> Unit) {
    Row(
        Modifier.fillMaxWidth()
            .background(Brush.horizontalGradient(listOf(Color(0xFF202044), Color(0xFF101827), Bg)))
            .padding(start = 18.dp, end = 14.dp, top = 17.dp, bottom = 16.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(3.dp)) {
            Text("MOVIE LIBRARY", color = Teal, fontWeight = FontWeight.ExtraBold, fontSize = 10.sp, letterSpacing = 2.2.sp)
            Text("سینما، همیشه همراه تو", color = MainText, fontSize = 20.sp, fontWeight = FontWeight.ExtraBold)
            Text("راهنمای انتخاب فیلم‌های ارزشمند", color = Muted, fontSize = 11.sp)
        }
        IconButton(onClick = refresh) { Icon(Icons.Default.Refresh, null, tint = Muted) }
        FilledTonalButton(onClick = login, shape = RoundedCornerShape(13.dp)) {
            Icon(if (signedIn) Icons.Default.AccountCircle else Icons.Default.Login, null)
            Spacer(Modifier.width(5.dp))
            Text(if (signedIn) "حساب" else "ورود")
        }
    }
}

@Composable
private fun DiscoverPage(
    mood: String, films: List<Film>, recommendation: Film?, canRecommend: Boolean,
    chooseMood: (String) -> Unit, recommend: () -> Unit, mark: (String) -> Unit, open: (Film) -> Unit
) {
    val moods = listOf("mind" to "ذهنی", "adrenaline" to "هیجان", "mystery" to "معمایی", "dark" to "تاریک", "inspiring" to "الهام‌بخش", "adventure" to "ماجراجویی")
    LazyColumn(contentPadding = PaddingValues(14.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
        item {
            Column(Modifier.fillMaxWidth().clip(RoundedCornerShape(24.dp)).background(Brush.linearGradient(listOf(Color(0xFF49328A), Color(0xFF202C58), Color(0xFF123747)))).padding(18.dp)) {
                Text("پیشنهاد هوشمند", color = Teal, fontWeight = FontWeight.Bold, fontSize = 12.sp)
                Text("امشب چی ببینیم؟", color = MainText, fontWeight = FontWeight.ExtraBold, fontSize = 25.sp)
                Text("انتخابی بر اساس سلیقه و سابقه تماشای تو", color = Muted, fontSize = 12.sp)
                Spacer(Modifier.height(10.dp))
                Button(onClick = recommend, modifier = Modifier.fillMaxWidth(), colors = ButtonDefaults.buttonColors(containerColor = Purple)) {
                    Icon(Icons.Default.AutoAwesome, null)
                    Spacer(Modifier.width(6.dp))
                    Text(if (canRecommend) "پیشنهاد بعدی من" else "ورود برای پیشنهاد شخصی")
                }
                recommendation?.let { f ->
                    Spacer(Modifier.height(10.dp))
                    HorizontalFilm(f) { open(f) }
                    Row(horizontalArrangement = Arrangement.spacedBy(5.dp)) {
                        listOf("seen" to "دیدم", "skipped" to "بعدی", "never" to "پیشنهاد نده").forEach { (state, label) ->
                            OutlinedButton(onClick = { mark(state) }, modifier = Modifier.weight(1f), contentPadding = PaddingValues(horizontal = 4.dp)) { Text(label, fontSize = 10.sp) }
                        }
                    }
                }
            }
        }
        item {
            Section("کشف بر اساس حال‌وهوا")
            Column(verticalArrangement = Arrangement.spacedBy(5.dp)) {
                moods.chunked(3).forEach { row ->
                    Row(horizontalArrangement = Arrangement.spacedBy(5.dp)) {
                        row.forEach { (key, label) -> FilterChip(selected = mood == key, onClick = { chooseMood(key) }, label = { Text(label) }, modifier = Modifier.weight(1f)) }
                    }
                }
            }
        }
        item { Section("منتخب‌های این حال‌وهوا") }
        if (films.isEmpty()) item { Empty("فیلمی در این دسته پیدا نشد.") }
        items(films, key = { it.id }) { HorizontalFilm(it) { open(it) } }
    }
}

@Composable
private fun BrowsePage(
    films: List<Film>, query: String, genre: String, year: String, sort: String, page: Int, pages: Int,
    setQuery: (String) -> Unit, setGenre: (String) -> Unit, setYear: (String) -> Unit, setSort: (String) -> Unit,
    changePage: (Int) -> Unit, open: (Film) -> Unit
) {
    LazyColumn(contentPadding = PaddingValues(14.dp), verticalArrangement = Arrangement.spacedBy(9.dp)) {
        item {
            Surface(
                modifier = Modifier.fillMaxWidth(),
                color = Panel,
                shape = RoundedCornerShape(22.dp),
                border = androidx.compose.foundation.BorderStroke(1.dp, Color.White.copy(alpha = .055f))
            ) {
                Column(Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Column(verticalArrangement = Arrangement.spacedBy(3.dp)) {
                        Text("کتابخانه فیلم‌ها", color = MainText, fontWeight = FontWeight.ExtraBold, fontSize = 21.sp)
                        Text("فیلم موردنظرت را از میان آثار منتخب پیدا کن", color = Muted, fontSize = 11.sp)
                    }
                    OutlinedTextField(
                        query, setQuery, Modifier.fillMaxWidth(), singleLine = true,
                        shape = RoundedCornerShape(14.dp),
                        placeholder = { Text("جستجوی فارسی، انگلیسی، بازیگر...") },
                        leadingIcon = { Icon(Icons.Default.Search, null, tint = Teal) }
                    )
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        OutlinedTextField(genre, setGenre, Modifier.weight(1f), singleLine = true, shape = RoundedCornerShape(13.dp), placeholder = { Text("ژانر") })
                        OutlinedTextField(year, setYear, Modifier.weight(1f), singleLine = true, shape = RoundedCornerShape(13.dp), placeholder = { Text("سال") }, keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number))
                    }
                    Text("مرتب‌سازی", color = Muted, fontSize = 11.sp, fontWeight = FontWeight.SemiBold)
                    Row(horizontalArrangement = Arrangement.spacedBy(5.dp)) {
                        FilterChip(sort == "release_year_desc", { setSort("release_year_desc") }, label = { Text("جدیدترین") })
                        FilterChip(sort == "imdb_rating_desc", { setSort("imdb_rating_desc") }, label = { Text("امتیاز IMDb") })
                        FilterChip(sort == "release_year_asc", { setSort("release_year_asc") }, label = { Text("قدیمی‌ترین") })
                    }
                }
            }
        }
        if (films.isEmpty()) item { Empty("فیلمی مطابق جستجو پیدا نشد.") }
        items(films, key = { it.id }) { HorizontalFilm(it) { open(it) } }
        item {
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                Text("صفحه " + page + " از " + pages, color = Muted, fontSize = 12.sp)
                Row {
                    TextButton(onClick = { changePage(page - 1) }, enabled = page > 1) { Text("قبلی") }
                    TextButton(onClick = { changePage(page + 1) }, enabled = page < pages) { Text("بعدی") }
                }
            }
        }
    }
}

@Composable
private fun HorizontalFilm(film: Film, onClick: () -> Unit) {
    Row(
        Modifier.fillMaxWidth()
            .clip(RoundedCornerShape(20.dp))
            .background(Brush.horizontalGradient(listOf(Panel, Raised)))
            .border(1.dp, Color.White.copy(alpha = .055f), RoundedCornerShape(20.dp))
            .clickable(onClick = onClick)
            .padding(10.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Box(Modifier.size(88.dp, 120.dp).clip(RoundedCornerShape(14.dp))) {
            if (film.image != null) {
                AsyncImage(film.image, film.title, Modifier.fillMaxSize(), contentScale = ContentScale.Crop)
            } else {
                Box(Modifier.fillMaxSize().background(Raised), contentAlignment = Alignment.Center) {
                    Icon(Icons.Default.Movie, null, tint = Purple, modifier = Modifier.size(36.dp))
                }
            }
            Box(
                Modifier.align(Alignment.BottomStart).fillMaxWidth()
                    .background(Brush.verticalGradient(listOf(Color.Transparent, Color.Black.copy(alpha = .88f))))
                    .padding(horizontal = 7.dp, vertical = 6.dp)
            ) {
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(3.dp)) {
                    Icon(Icons.Default.Star, null, tint = Purple, modifier = Modifier.size(13.dp))
                    Text(film.rating, color = Color.White, fontWeight = FontWeight.Bold, fontSize = 11.sp)
                }
            }
        }
        Spacer(Modifier.width(13.dp))
        Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(6.dp)) {
            Text(film.title, color = MainText, fontWeight = FontWeight.Bold, fontSize = 15.sp, maxLines = 2, overflow = TextOverflow.Ellipsis)
            Text(film.original, color = Muted, fontSize = 11.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(5.dp)) {
                Surface(color = Purple.copy(alpha = .16f), shape = RoundedCornerShape(7.dp)) {
                    Text(film.year.toString(), color = Purple, fontSize = 10.sp, fontWeight = FontWeight.Bold, modifier = Modifier.padding(horizontal = 7.dp, vertical = 3.dp))
                }
                if (film.genres.isNotEmpty()) Text(film.genres.take(2).joinToString(" • "), color = Muted, fontSize = 10.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
            }
        }
        Icon(Icons.Default.ChevronRight, null, tint = Muted, modifier = Modifier.size(21.dp))
    }
}

@Composable
private fun WatchlistPage(
    signedIn: Boolean, films: List<Film>, filter: String, setFilter: (String) -> Unit,
    login: () -> Unit, open: (Film) -> Unit, remove: (Film) -> Unit, favorite: (Film) -> Unit
) {
    if (!signedIn) { Empty("برای مشاهده فهرست شخصی وارد حساب شوید.", "ورود", login); return }
    val filters = listOf("all" to "همه", "planned" to "می‌خواهم ببینم", "watched" to "تماشا کرده‌ام", "favorite" to "علاقه‌مندی", "never" to "پیشنهاد نده")
    val shown = films.filter { when (filter) { "planned" -> it.watchStatus == "planned"; "watched" -> it.watchStatus == "watched"; "favorite" -> it.favorite; "never" -> it.watchStatus == "never"; else -> true } }
    LazyColumn(contentPadding = PaddingValues(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
        item {
            Text("فهرست شخصی", color = MainText, fontSize = 21.sp, fontWeight = FontWeight.Bold)
            filters.chunked(3).forEach { group -> Row(horizontalArrangement = Arrangement.spacedBy(5.dp)) {
                group.forEach { (key, label) -> FilterChip(filter == key, { setFilter(key) }, label = { Text(label, fontSize = 10.sp) }) }
            } }
        }
        if (shown.isEmpty()) item { Empty("این بخش هنوز فیلمی ندارد.") }
        items(shown, key = { it.id }) { f ->
            Row(verticalAlignment = Alignment.CenterVertically) {
                Box(Modifier.weight(1f)) { HorizontalFilm(f) { open(f) } }
                Column {
                    IconButton(onClick = { favorite(f) }, enabled = f.watchStatus == "watched") { Icon(if (f.favorite) Icons.Default.Favorite else Icons.Default.FavoriteBorder, null, tint = if (f.favorite) Red else Muted) }
                    IconButton(onClick = { remove(f) }) { Icon(Icons.Default.DeleteOutline, null, tint = Muted) }
                }
            }
        }
    }
}

@Composable
private fun CollectionsPage(signedIn: Boolean, collections: List<MovieCollection>, login: () -> Unit, create: () -> Unit, open: (MovieCollection) -> Unit) {
    if (!signedIn) { Empty("برای ساخت و مدیریت مجموعه‌ها وارد شوید.", "ورود", login); return }
    LazyColumn(contentPadding = PaddingValues(15.dp), verticalArrangement = Arrangement.spacedBy(9.dp)) {
        item {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Column(Modifier.weight(1f)) { Text("مجموعه‌های من", color = MainText, fontSize = 21.sp, fontWeight = FontWeight.Bold); Text("فهرست‌های اختصاصی فیلم", color = Muted, fontSize = 11.sp) }
                FilledTonalButton(onClick = create) { Icon(Icons.Default.Add, null); Text("مجموعه") }
            }
        }
        if (collections.isEmpty()) item { Empty("هنوز مجموعه‌ای نساخته‌اید.") }
        items(collections, key = { it.id }) { c ->
            Row(Modifier.fillMaxWidth().clip(RoundedCornerShape(16.dp)).background(Panel).clickable { open(c) }.padding(15.dp), verticalAlignment = Alignment.CenterVertically) {
                Icon(Icons.Default.CollectionsBookmark, null, tint = Purple, modifier = Modifier.size(32.dp))
                Spacer(Modifier.width(12.dp))
                Column(Modifier.weight(1f)) { Text(c.title, color = MainText, fontWeight = FontWeight.Bold); Text(c.count.toString() + " فیلم • " + if (c.isPublic) "عمومی" else "خصوصی", color = Muted, fontSize = 11.sp) }
                Icon(Icons.Default.ChevronRight, null, tint = Muted)
            }
        }
    }
}

@Composable
private fun CollectionDetail(collection: MovieCollection, films: List<Film>, back: () -> Unit, open: (Film) -> Unit) {
    Column(Modifier.fillMaxSize()) {
        Row(Modifier.fillMaxWidth().padding(8.dp), verticalAlignment = Alignment.CenterVertically) {
            IconButton(onClick = back) { Icon(Icons.Default.ArrowBack, null, tint = MainText) }
            Column { Text(collection.title, color = MainText, fontSize = 18.sp, fontWeight = FontWeight.Bold); Text(films.size.toString() + " فیلم", color = Muted, fontSize = 11.sp) }
        }
        if (films.isEmpty()) Empty("این مجموعه خالی است.")
        else LazyColumn(contentPadding = PaddingValues(12.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) { items(films, key = { it.id }) { HorizontalFilm(it) { open(it) } } }
    }
}

@Composable
private fun AccountPage(signedIn: Boolean, user: JSONObject?, permissions: Set<String>, login: () -> Unit, logout: () -> Unit) {
    LazyColumn(contentPadding = PaddingValues(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
        item {
            Column(Modifier.fillMaxWidth().clip(RoundedCornerShape(22.dp)).background(Brush.linearGradient(listOf(Color(0xFF49328A), Color(0xFF182B40)))).padding(20.dp)) {
                Icon(Icons.Default.AccountCircle, null, tint = Teal, modifier = Modifier.size(46.dp))
                Text(if (signedIn) user?.optString("display_name", "کاربر") ?: "کاربر" else "به Movie Library خوش آمدید", color = MainText, fontSize = 21.sp, fontWeight = FontWeight.Bold)
                Text(if (signedIn) user?.optString("email", "") ?: "" else "ورود کنید تا فهرست و پیشنهادهای شما همگام شود.", color = Muted, fontSize = 12.sp)
            }
        }
        if (!signedIn) item { Button(onClick = login, modifier = Modifier.fillMaxWidth()) { Icon(Icons.Default.Login, null); Text("ورود یا ثبت‌نام") } }
        else {
            item { InfoRow("وضعیت نشست", "فعال • ذخیره‌سازی رمزگذاری‌شده") }
            item { InfoRow("مجوزهای حساب", permissions.size.toString() + " مجوز فعال") }
            item { OutlinedButton(onClick = logout, modifier = Modifier.fillMaxWidth(), colors = ButtonDefaults.outlinedButtonColors(contentColor = Red)) { Icon(Icons.Default.Logout, null); Text("خروج از حساب") } }
        }
        item { Text("نسخه 2.0 • Kotlin • Jetpack Compose • Media3", color = Muted, fontSize = 10.sp) }
    }
}

@Composable
private fun InfoRow(title: String, value: String) {
    Row(Modifier.fillMaxWidth().clip(RoundedCornerShape(14.dp)).background(Panel).padding(15.dp), verticalAlignment = Alignment.CenterVertically) {
        Column(Modifier.weight(1f)) { Text(title, color = Muted, fontSize = 11.sp); Text(value, color = MainText, fontWeight = FontWeight.SemiBold) }
        Icon(Icons.Default.VerifiedUser, null, tint = Teal)
    }
}

@Composable
private fun DetailScreen(
    details: FilmDetails, signedIn: Boolean, collections: List<MovieCollection>,
    back: () -> Unit, play: (StreamLink) -> Unit, download: (StreamLink) -> Unit, login: () -> Unit,
    save: (String?, Boolean?) -> Unit, rate: (Int) -> Unit, comment: (String) -> Unit,
    addCollection: (Int) -> Unit, openFilm: (Film) -> Unit
) {
    val f = details.film
    val posterAccent by rememberPosterAccent(f.image)
    var commentText by remember(f.id) { mutableStateOf("") }
    var rating by remember(f.id) { mutableIntStateOf(f.userRating ?: 0) }
    var collectionMenu by remember { mutableStateOf(false) }
    LazyColumn(contentPadding = PaddingValues(bottom = 25.dp), verticalArrangement = Arrangement.spacedBy(13.dp)) {
        item {
            Box(Modifier.fillMaxWidth().height(315.dp).background(Raised)) {
                f.image?.let { AsyncImage(it, f.title, Modifier.fillMaxSize(), contentScale = ContentScale.Crop) }
                Box(Modifier.fillMaxSize().background(Brush.verticalGradient(listOf(posterAccent.copy(alpha = .12f), Color.Transparent, Bg.copy(alpha = .99f)))))
                Box(Modifier.fillMaxWidth().height(100.dp).align(Alignment.BottomCenter).background(Brush.horizontalGradient(listOf(posterAccent.copy(alpha = .34f), Color.Transparent, Teal.copy(alpha = .18f)))))
                IconButton(onClick = back, modifier = Modifier.align(Alignment.TopStart).padding(10.dp).background(Color.Black.copy(alpha = .45f), RoundedCornerShape(50))) { Icon(Icons.Default.ArrowBack, null, tint = Color.White) }
                Column(Modifier.align(Alignment.BottomStart).padding(18.dp)) {
                    Text(f.title, color = MainText, fontSize = 25.sp, fontWeight = FontWeight.ExtraBold)
                    Text(f.original, color = Muted, fontSize = 12.sp)
                    Text(f.year.toString() + " • IMDb " + f.rating + " • " + (f.runtime?.let { it.toString() + " دقیقه" } ?: "مدت نامشخص"), color = Teal, fontSize = 12.sp)
                }
            }
        }
        item {
            Column(Modifier.padding(horizontal = 15.dp), verticalArrangement = Arrangement.spacedBy(7.dp)) {
                if (f.genres.isNotEmpty()) Row(horizontalArrangement = Arrangement.spacedBy(5.dp)) { f.genres.forEach { AssistChip(onClick = {}, label = { Text(it) }) } }
                if (f.synopsis.isNotBlank()) { Section("خلاصه داستان"); Text(f.synopsis, color = Muted, lineHeight = 21.sp) }
                listOf("کارگردان" to f.director, "کشور" to f.country, "بازیگران" to f.actors.joinToString("، "), "دوبله" to when (f.dubbed) { "yes" -> "دارد"; "no" -> "ندارد"; else -> "نامشخص" }).filter { it.second.isNotBlank() }.forEach { (a,b) -> Text(a + ": " + b, color = Muted, fontSize = 12.sp) }
            }
        }
        item {
            Column(Modifier.padding(horizontal = 15.dp)) {
                Section("فهرست شخصی")
                Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    OutlinedButton(onClick = { save("planned", null) }, modifier = Modifier.weight(1f), enabled = signedIn, contentPadding = PaddingValues(5.dp)) { Text("می‌خواهم ببینم", fontSize = 10.sp) }
                    OutlinedButton(onClick = { save("watched", null) }, modifier = Modifier.weight(1f), enabled = signedIn, contentPadding = PaddingValues(5.dp)) { Text("تماشا کرده‌ام", fontSize = 10.sp) }
                }
                Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    OutlinedButton(onClick = { save("never", null) }, modifier = Modifier.weight(1f), enabled = signedIn, contentPadding = PaddingValues(5.dp)) { Text("پیشنهاد نده", fontSize = 10.sp) }
                    OutlinedButton(onClick = { save(null, !f.favorite) }, modifier = Modifier.weight(1f), enabled = signedIn && f.watchStatus == "watched", contentPadding = PaddingValues(5.dp)) { Icon(Icons.Default.Favorite, null, tint = Red); Text("علاقه‌مندی", fontSize = 10.sp) }
                }
                if (!signedIn) TextButton(onClick = login) { Text("برای ذخیره فیلم وارد شوید") }
            }
        }
        item {
            Column(Modifier.padding(horizontal = 15.dp)) {
                Section("امتیاز کاربران", (f.averageRating ?: "—") + " از ۱۰ • " + f.ratingCount + " رأی")
                Row(horizontalArrangement = Arrangement.spacedBy(2.dp)) { (1..10).forEach { v ->
                    FilterChip(rating == v, { rating = v; rate(v) }, enabled = signedIn, label = { Text(v.toString(), fontSize = 9.sp) })
                } }
            }
        }
        item {
            Column(Modifier.padding(horizontal = 15.dp), verticalArrangement = Arrangement.spacedBy(7.dp)) {
                Section("تماشا و دریافت", "لینک‌های اختصاصی اعضا")
                if (!signedIn) Button(onClick = login, modifier = Modifier.fillMaxWidth()) { Text("ورود برای نمایش لینک‌های پخش") }
                else if (details.links.isEmpty()) Text("برای این فیلم لینک پخشی ثبت نشده است.", color = Muted)
                else details.links.forEach { link ->
                    Row(Modifier.fillMaxWidth().clip(RoundedCornerShape(14.dp)).background(Panel).padding(horizontal = 10.dp, vertical = 7.dp), verticalAlignment = Alignment.CenterVertically) {
                        Column(Modifier.weight(1f).clickable { play(link) }.padding(vertical = 6.dp)) {
                            Text(link.title, color = MainText, fontWeight = FontWeight.SemiBold)
                            Text(link.quality + " • " + if (link.audio == "dubbed") "دوبله" else "زبان اصلی", color = Muted, fontSize = 11.sp)
                        }
                        IconButton(onClick = { play(link) }) { Icon(Icons.Default.PlayCircleFilled, "پخش", tint = Purple, modifier = Modifier.size(27.dp)) }
                        IconButton(onClick = { download(link) }) { Icon(Icons.Default.Download, "دانلود", tint = Teal, modifier = Modifier.size(25.dp)) }
                    }
                }
            }
        }
        if (details.awards.isNotEmpty()) item { Column(Modifier.padding(horizontal = 15.dp)) { Section("جوایز"); details.awards.forEach { Text("🏆 " + it, color = Muted, fontSize = 12.sp) } } }
        item {
            Column(Modifier.padding(horizontal = 15.dp)) {
                Section("افزودن به مجموعه")
                if (!signedIn) TextButton(onClick = login) { Text("ورود برای مدیریت مجموعه‌ها") }
                else if (collections.isEmpty()) Text("ابتدا در بخش مجموعه‌ها یک فهرست بسازید.", color = Muted, fontSize = 12.sp)
                else Box {
                    OutlinedButton(onClick = { collectionMenu = true }) { Icon(Icons.Default.PlaylistAdd, null); Text("انتخاب مجموعه") }
                    DropdownMenu(expanded = collectionMenu, onDismissRequest = { collectionMenu = false }) {
                        collections.forEach { c -> DropdownMenuItem(text = { Text(c.title) }, onClick = { collectionMenu = false; addCollection(c.id) }) }
                    }
                }
            }
        }
        item {
            Column(Modifier.padding(horizontal = 15.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                Section("ثبت نظر", "نظر پس از تأیید مدیر نمایش داده می‌شود")
                OutlinedTextField(commentText, { commentText = it }, Modifier.fillMaxWidth(), minLines = 2, placeholder = { Text("دیدگاه شما درباره فیلم...") })
                Button(onClick = { comment(commentText); commentText = "" }, enabled = signedIn && commentText.trim().length >= 3, modifier = Modifier.align(Alignment.End)) { Icon(Icons.Default.Send, null); Text("ارسال نظر") }
                details.comments.forEach { (name, body) -> Column(Modifier.fillMaxWidth().clip(RoundedCornerShape(12.dp)).background(Panel).padding(11.dp)) { Text(name, color = Teal, fontWeight = FontWeight.Bold, fontSize = 11.sp); Text(body, color = Muted, fontSize = 12.sp) } }
            }
        }
        if (details.similar.isNotEmpty()) item { Column(Modifier.padding(horizontal = 15.dp)) { Section("فیلم‌های مشابه"); details.similar.forEach { HorizontalFilm(it) { openFilm(it) } } } }
    }
}

@Composable
private fun PlayerScreen(film: Film, link: StreamLink, back: () -> Unit) {
    val context = androidx.compose.ui.platform.LocalContext.current
    // The source URL is delivered only by the authenticated film-details endpoint.
    // Playing it directly avoids an unnecessary Worker streaming hop and matches the website/MX Player path.
    val stream = link.sourceUrl
    var playbackError by remember(stream) { mutableStateOf("") }
    var playerState by remember(stream) { mutableIntStateOf(Player.STATE_IDLE) }
    var slowStart by remember(stream) { mutableStateOf(false) }
    var retry by remember(stream) { mutableIntStateOf(0) }
    val exoPlayer = remember(stream, retry) {
        val source = DefaultHttpDataSource.Factory()
            .setUserAgent("Mozilla/5.0 (Linux; Android 10; Mobile) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36")
            .setConnectTimeoutMs(12_000)
            .setReadTimeoutMs(20_000)
            .setAllowCrossProtocolRedirects(true)
            .setDefaultRequestProperties(mapOf("Accept" to "*/*", "Accept-Encoding" to "identity"))
        val buffer = DefaultLoadControl.Builder()
            .setBufferDurationsMs(15_000, 60_000, 1_500, 3_000)
            .build()
        ExoPlayer.Builder(context)
            .setLoadControl(buffer)
            .setMediaSourceFactory(DefaultMediaSourceFactory(source))
            .build()
            .apply {
                val mediaItem = MediaItem.Builder()
                    .setUri(stream)
                    .apply { link.mimeType?.let { setMimeType(it) } }
                    .build()
                setMediaItem(mediaItem)
                playWhenReady = true
                addListener(object : Player.Listener {
                    override fun onPlaybackStateChanged(playbackState: Int) {
                        playerState = playbackState
                        if (playbackState == Player.STATE_READY) slowStart = false
                    }
                    override fun onPlayerError(error: androidx.media3.common.PlaybackException) {
                        val causes = generateSequence(error as Throwable?) { it.cause }
                            .take(4)
                            .mapNotNull { cause -> cause.message?.takeIf { it.isNotBlank() }?.take(180) }
                            .distinct()
                            .joinToString(" | ")
                        playbackError = buildString {
                            append("خطای پخش: ")
                            append(error.errorCodeName)
                            append(" (")
                            append(error.errorCode)
                            append(")")
                            if (causes.isNotBlank()) append(" — ").append(causes)
                        }
                    }
                })
                prepare()
            }
    }
    DisposableEffect(exoPlayer) { onDispose { exoPlayer.release() } }
    LaunchedEffect(exoPlayer) {
        delay(15_000)
        if (playerState != Player.STATE_READY && playbackError.isBlank()) slowStart = true
    }
    fun openExternalPlayer() {
        val intent = Intent(Intent.ACTION_VIEW).setDataAndType(Uri.parse(link.sourceUrl), "video/*")
        runCatching { context.startActivity(Intent.createChooser(intent, "پخش با برنامه دیگر")) }
            .onFailure { playbackError = "هیچ برنامه پخشی برای این فایل پیدا نشد." }
    }
    Column(Modifier.fillMaxSize().background(Color.Black)) {
        Row(Modifier.fillMaxWidth().background(Panel).padding(8.dp), verticalAlignment = Alignment.CenterVertically) {
            IconButton(onClick = back) { Icon(Icons.Default.ArrowBack, null, tint = MainText) }
            Column(Modifier.weight(1f)) {
                Text(film.title, color = MainText, fontWeight = FontWeight.Bold, maxLines = 1)
                Text(link.title + " • " + link.quality, color = Muted, fontSize = 10.sp)
            }
            IconButton(onClick = { openExternalPlayer() }) { Icon(Icons.Default.OpenInNew, "پخش با برنامه دیگر", tint = Teal) }
            IconButton(onClick = {
                val id = enqueueMovieDownload(context, film, link)
                android.widget.Toast.makeText(context, if (id != null) "دانلود به صف اضافه شد" else "شروع دانلود ممکن نشد", android.widget.Toast.LENGTH_SHORT).show()
            }) { Icon(Icons.Default.Download, "دانلود", tint = Teal) }
        }
        Box(Modifier.fillMaxWidth().weight(1f), contentAlignment = Alignment.Center) {
        AndroidView(factory = { ctx ->
            PlayerView(ctx).apply {
                resizeMode = AspectRatioFrameLayout.RESIZE_MODE_FIT
                useController = true
                setShowBuffering(PlayerView.SHOW_BUFFERING_WHEN_PLAYING)
            }
        }, update = { view -> view.player = exoPlayer }, modifier = Modifier.fillMaxSize())
        if (playerState == Player.STATE_BUFFERING || slowStart) {
            Surface(color = Color.Black.copy(alpha = .68f), shape = RoundedCornerShape(18.dp)) {
                Column(Modifier.padding(22.dp), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    CircularProgressIndicator(color = Teal)
                    Text(if (slowStart) "شروع پخش طول کشیده است" else "در حال دریافت ویدئو…", color = MainText, fontWeight = FontWeight.SemiBold)
                    if (slowStart) Text("می‌توانی فایل را با پلیر نصب‌شده باز کنی.", color = Muted, fontSize = 11.sp)
                }
            }
        }
        }
        if (playbackError.isNotBlank() || slowStart) {
            Column(Modifier.fillMaxWidth().background(Red.copy(alpha = .10f)).padding(14.dp)) {
                Text(playbackError, color = Red, fontSize = 12.sp)
                Spacer(Modifier.height(8.dp))
                OutlinedButton(
                    onClick = {
                        val text = playbackError.ifBlank { "شروع پخش طول کشیده است؛ هنوز خطای دقیق ثبت نشده." }
                        val clipboard = context.getSystemService(Context.CLIPBOARD_SERVICE) as android.content.ClipboardManager
                        clipboard.setPrimaryClip(ClipData.newPlainText("Movie Library playback error", text))
                        android.widget.Toast.makeText(context, "متن خطا کپی شد", android.widget.Toast.LENGTH_SHORT).show()
                    },
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Icon(Icons.Default.ContentCopy, null)
                    Spacer(Modifier.width(6.dp))
                    Text("کپی متن خطا")
                }
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedButton(onClick = { playbackError = ""; slowStart = false; retry++ }, modifier = Modifier.weight(1f)) {
                        Icon(Icons.Default.Refresh, null)
                        Spacer(Modifier.width(4.dp))
                        Text("تلاش دوباره")
                    }
                    Button(onClick = { openExternalPlayer() }, modifier = Modifier.weight(1f)) {
                        Icon(Icons.Default.OpenInNew, null)
                        Spacer(Modifier.width(4.dp))
                        Text("پخش با پلیر دیگر")
                    }
                }
            }
        }
        Text("پخش مستقیم منبع مجاز حساب کاربری • دانلود از مسیر امن سایت", color = Muted, modifier = Modifier.padding(14.dp), fontSize = 10.sp)
    }
}


@Composable
private fun rememberPosterAccent(imageUrl: String?): androidx.compose.runtime.State<Color> {
    val context = androidx.compose.ui.platform.LocalContext.current
    return produceState(initialValue = Purple, key1 = imageUrl) {
        if (imageUrl.isNullOrBlank()) return@produceState
        runCatching {
            val request = ImageRequest.Builder(context).data(imageUrl).allowHardware(false).build()
            val drawable = context.imageLoader.execute(request).drawable
            val rgb = withContext(Dispatchers.Default) {
                drawable?.toBitmap()?.let { bitmap ->
                    Palette.from(bitmap).generate().getVibrantColor(0xFFFFB547.toInt())
                }
            }
            value = rgb?.let(::Color) ?: Purple
        }
    }
}

private fun enqueueMovieDownload(context: Context, film: Film, link: StreamLink): Long? {
    return runCatching {
        val streamUrl = "$BASE_URL/api/v1/films/${film.id}/stream/${link.id}"
        val extension = when (link.mimeType) {
            androidx.media3.common.MimeTypes.VIDEO_MATROSKA -> "mkv"
            androidx.media3.common.MimeTypes.VIDEO_MP4 -> "mp4"
            androidx.media3.common.MimeTypes.VIDEO_WEBM -> "webm"
            else -> "media"
        }
        val safeTitle = film.title.replace(Regex("[^\\p{L}\\p{N}._ -]"), "_").trim().take(80).ifBlank { "movie-${film.id}" }
        val request = DownloadManager.Request(Uri.parse(streamUrl))
            .setTitle(film.title + " • " + link.quality)
            .setDescription("Movie Library • دانلود فیلم")
            .setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED)
            .setAllowedOverMetered(true)
            .setAllowedOverRoaming(false)
            .setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, "${safeTitle}.$extension")
        SessionStore.read(context)?.takeIf { it.isNotBlank() }?.let { request.addRequestHeader("Cookie", it) }
        link.mimeType?.let { request.setMimeType(it) }
        (context.getSystemService(Context.DOWNLOAD_SERVICE) as DownloadManager).enqueue(request)
    }.getOrNull()
}

@Composable
private fun AuthDialog(register: Boolean, mode: (Boolean) -> Unit, dismiss: () -> Unit, githubLogin: () -> Unit, submit: (String, String, String, Boolean) -> Unit) {
    var name by remember { mutableStateOf("") }
    var email by remember { mutableStateOf("") }
    var password by remember { mutableStateOf("") }
    AlertDialog(
        onDismissRequest = dismiss, containerColor = Panel,
        title = { Text(if (register) "ساخت حساب کاربری" else "ورود به Movie Library", color = MainText, fontWeight = FontWeight.Bold) },
        text = { Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
            if (register) OutlinedTextField(name, { name = it }, Modifier.fillMaxWidth(), label = { Text("نام نمایشی") }, singleLine = true)
            OutlinedTextField(email, { email = it }, Modifier.fillMaxWidth(), label = { Text("ایمیل") }, singleLine = true, keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Email))
            OutlinedTextField(password, { password = it }, Modifier.fillMaxWidth(), label = { Text("رمز عبور") }, singleLine = true, visualTransformation = PasswordVisualTransformation(), keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Password))
            if (!register) OutlinedButton(onClick = githubLogin, modifier = Modifier.fillMaxWidth()) { Icon(Icons.Default.AccountCircle, null); Spacer(Modifier.width(8.dp)); Text("ورود با GitHub") }
            TextButton(onClick = { mode(!register) }, modifier = Modifier.align(Alignment.End)) { Text(if (register) "ورود به حساب موجود" else "ساخت حساب جدید") }
        } },
        confirmButton = { Button(onClick = { submit(name.trim(), email.trim(), password, register) }, enabled = email.contains("@") && password.isNotBlank() && (!register || name.trim().length >= 2)) { Text(if (register) "ثبت‌نام" else "ورود") } },
        dismissButton = { TextButton(onClick = dismiss) { Text("انصراف") } }
    )
}

@Composable
private fun Section(title: String, subtitle: String = "") {
    Row(
        Modifier.fillMaxWidth().padding(bottom = 5.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Box(Modifier.width(4.dp).height(if (subtitle.isBlank()) 22.dp else 34.dp)
            .clip(RoundedCornerShape(4.dp)).background(Teal))
        Spacer(Modifier.width(10.dp))
        Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
            Text(title, color = MainText, fontWeight = FontWeight.ExtraBold, fontSize = 16.sp)
            if (subtitle.isNotBlank()) Text(subtitle, color = Muted, fontSize = 11.sp)
        }
    }
}

@Composable
private fun Empty(message: String, action: String? = null, onAction: (() -> Unit)? = null) {
    Surface(
        modifier = Modifier.fillMaxWidth().padding(vertical = 8.dp),
        color = Panel,
        shape = RoundedCornerShape(22.dp),
        border = androidx.compose.foundation.BorderStroke(1.dp, Color.White.copy(alpha = .05f))
    ) {
        Column(
            Modifier.fillMaxWidth().padding(horizontal = 24.dp, vertical = 30.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(11.dp)
        ) {
            Box(Modifier.size(64.dp).clip(RoundedCornerShape(22.dp)).background(Purple.copy(alpha = .13f)), contentAlignment = Alignment.Center) {
                Icon(Icons.Default.MovieFilter, null, tint = Purple, modifier = Modifier.size(31.dp))
            }
            Text(message, color = Muted, fontSize = 13.sp, textAlign = androidx.compose.ui.text.style.TextAlign.Center)
            if (action != null && onAction != null) Button(onClick = onAction, shape = RoundedCornerShape(13.dp)) { Text(action) }
        }
    }
}

@Composable
private fun ErrorMessage(message: String, dismiss: () -> Unit) {
    Surface(
        Modifier.fillMaxWidth().padding(horizontal = 14.dp, vertical = 6.dp),
        color = Red.copy(alpha = .10f),
        shape = RoundedCornerShape(14.dp),
        border = androidx.compose.foundation.BorderStroke(1.dp, Red.copy(alpha = .22f))
    ) {
        Row(Modifier.padding(start = 12.dp, end = 5.dp, top = 7.dp, bottom = 7.dp), verticalAlignment = Alignment.CenterVertically) {
            Icon(Icons.Default.WarningAmber, null, tint = Red, modifier = Modifier.size(18.dp))
            Spacer(Modifier.width(8.dp))
            Text(message, Modifier.weight(1f), color = MainText, fontSize = 11.sp)
            IconButton(onClick = dismiss, modifier = Modifier.size(32.dp)) { Icon(Icons.Default.Close, null, tint = Red) }
        }
    }
}
