package work.buildordev.movielibrary

import android.net.Uri
import android.os.Bundle
import android.webkit.CookieManager
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.ArrowBack
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.viewinterop.AndroidView
import coil.compose.AsyncImage
import androidx.media3.common.MediaItem
import androidx.media3.exoplayer.ExoPlayer
import androidx.media3.exoplayer.source.DefaultMediaSourceFactory
import androidx.media3.datasource.DefaultHttpDataSource
import androidx.media3.ui.PlayerView
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONObject
import org.json.JSONArray
import java.net.HttpURLConnection
import java.net.URL

private const val BASE = "https://movie-library.buildordev.workers.dev"
private val bg = Color(0xFF090D16)
private val panel = Color(0xFF151D2B)
private val accent = Color(0xFF8B5CF6)
private val ink = Color(0xFFF4F5FA)

data class Film(val id:Int,val title:String,val original:String,val year:Int,val rating:String,val image:String?)
data class StreamLink(val id:Int,val title:String,val quality:String,val audio:String)

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) { super.onCreate(savedInstanceState); CookieManager.getInstance().setAcceptCookie(true); setContent { MovieApp() } }
}

private suspend fun request(path:String, method:String="GET", body:String?=null): String = withContext(Dispatchers.IO) {
    val c = (URL(BASE + path).openConnection() as HttpURLConnection).apply {
        requestMethod=method; connectTimeout=15000; readTimeout=30000
        setRequestProperty("Accept","application/json")
        if(method!="GET") { setRequestProperty("Content-Type","application/json"); setRequestProperty("Origin",BASE); doOutput=true }
        CookieManager.getInstance().getCookie(BASE)?.let { setRequestProperty("Cookie",it) }
    }
    if(body!=null) c.outputStream.use { it.write(body.toByteArray(Charsets.UTF_8)) }
    val stream=if(c.responseCode in 200..299)c.inputStream else c.errorStream
    val result=stream.bufferedReader().use{it.readText()}
    c.headerFields["Set-Cookie"]?.forEach { CookieManager.getInstance().setCookie(BASE,it) }
    CookieManager.getInstance().flush()
    if(c.responseCode !in 200..299) throw IllegalStateException(runCatching{JSONObject(result).optString("error")}.getOrDefault("خطا در ارتباط با سرور"))
    result
}

@Composable
fun MovieApp() {
    val scope= rememberCoroutineScope()
    var films by remember { mutableStateOf<List<Film>>(emptyList()) }
    var selected by remember { mutableStateOf<Film?>(null) }
    var links by remember { mutableStateOf<List<StreamLink>>(emptyList()) }
    var playing by remember { mutableStateOf<Pair<Film,StreamLink>?>(null) }
    var email by remember { mutableStateOf("") }; var password by remember { mutableStateOf("") }
    var authenticated by remember { mutableStateOf(CookieManager.getInstance().getCookie(BASE)?.contains("ml_session=")==true) }
    var showLogin by remember { mutableStateOf(false) }; var loading by remember { mutableStateOf(false) }
    var error by remember { mutableStateOf("") }; var search by remember { mutableStateOf("") }
    fun load() { scope.launch { loading=true; error=""; try { val j=JSONObject(request("/api/v1/films?page=1&pageSize=50&sort=release_year_desc")); val a=j.optJSONArray("items")?:JSONArray(); films=(0 until a.length()).map { val x=a.getJSONObject(it); Film(x.optInt("id"),x.optString("title_fa"),x.optString("title_original"),x.optInt("release_year"),x.optString("imdb_rating"),x.optString("primary_image_url").takeIf{v->v!="null"&&v.isNotBlank()}?.let{BASE+it}) } } catch(e:Exception){error=e.message?:"خطا"}; loading=false } }
    LaunchedEffect(Unit) { load() }
    MaterialTheme(colorScheme=darkColorScheme(primary=accent,background=bg,surface=panel,onBackground=ink,onSurface=ink)) {
        Surface(Modifier.fillMaxSize(),color=bg) {
            when {
                playing!=null -> VideoScreen(playing!!.first,playing!!.second) { playing=null }
                selected!=null -> Column(Modifier.fillMaxSize().padding(18.dp)) {
                    IconButton(onClick={selected=null}) { Icon(Icons.Default.ArrowBack,"بازگشت",tint=ink) }
                    Text(selected!!.title, fontSize=26.sp,fontWeight=FontWeight.Bold,color=ink)
                    Text("${selected!!.original}  •  ${selected!!.year}  •  IMDb ${selected!!.rating}",color=Color.LightGray)
                    Spacer(Modifier.height(20.dp))
                    Text("لینک‌های پخش",fontSize=19.sp,fontWeight=FontWeight.Bold,color=ink)
                    if(!authenticated) { Text("برای مشاهده لینک‌های پخش باید وارد حساب کاربری شوید.",color=Color.LightGray); Button(onClick={showLogin=true},modifier=Modifier.fillMaxWidth()){Text("ورود به حساب")} }
                    else if(links.isEmpty()) Text("برای این فیلم لینک پخش ثبت نشده است.",color=Color.LightGray)
                    links.forEach { link -> Card(Modifier.fillMaxWidth().padding(vertical=5.dp).clickable { playing=selected!! to link },colors=CardDefaults.cardColors(containerColor=panel)) { Row(Modifier.padding(16.dp),verticalAlignment=Alignment.CenterVertically){ Icon(Icons.Default.PlayArrow,null,tint=accent); Column(Modifier.weight(1f)){Text(link.title,color=ink,fontWeight=FontWeight.SemiBold);Text("${link.quality} • ${link.audio}",color=Color.LightGray,fontSize=12.sp)}; Text("پخش",color=accent) } } }
                }
                else -> Column(Modifier.fillMaxSize().padding(horizontal=16.dp)) {
                    Spacer(Modifier.height(24.dp))
                    Row(verticalAlignment=Alignment.CenterVertically){ Column(Modifier.weight(1f)){Text("MOVIE LIBRARY",color=accent,fontSize=12.sp,fontWeight=FontWeight.Bold);Text("دنیای سینما در جیب تو",color=ink,fontSize=23.sp,fontWeight=FontWeight.Bold)}; TextButton(onClick={showLogin=true}){Text(if(authenticated)"حساب کاربری" else "ورود",color=ink)} }
                    Spacer(Modifier.height(14.dp))
                    OutlinedTextField(search,{search=it},Modifier.fillMaxWidth(),placeholder={Text("جستجوی فیلم...")},singleLine=true,shape=RoundedCornerShape(14.dp))
                    Spacer(Modifier.height(12.dp))
                    if(loading) LinearProgressIndicator(Modifier.fillMaxWidth())
                    if(error.isNotBlank()) Text(error,color=Color(0xFFFF7777))
                    LazyColumn(verticalArrangement=Arrangement.spacedBy(10.dp),contentPadding=PaddingValues(bottom=24.dp)) {
                        items(films.filter{it.title.contains(search,true)||it.original.contains(search,true)}) { f ->
                            Card(Modifier.fillMaxWidth().clickable { selected=f; scope.launch { links=emptyList(); try { val x=JSONObject(request("/api/v1/films/${f.id}")); val a=x.optJSONArray("links")?:JSONArray(); links=(0 until a.length()).map{val l=a.getJSONObject(it);StreamLink(l.optInt("id"),l.optString("title"),l.optString("quality"),l.optString("audio_type"))} } catch(e:Exception){error=e.message?:"خطا"} } },shape=RoundedCornerShape(18.dp),colors=CardDefaults.cardColors(containerColor=panel)) {
                                Row(Modifier.padding(14.dp),verticalAlignment=Alignment.CenterVertically) {
                                    if(f.image!=null) AsyncImage(model=f.image,contentDescription=f.title,modifier=Modifier.size(width=76.dp,height=104.dp).background(Color(0xFF29344A),RoundedCornerShape(12.dp))) else Box(Modifier.size(width=76.dp,height=104.dp).background(Color(0xFF29344A),RoundedCornerShape(12.dp)),contentAlignment=Alignment.Center){Text("▶",color=accent,fontSize=22.sp)}
                                    Spacer(Modifier.width(13.dp)); Column(Modifier.weight(1f)){Text(f.title,color=ink,fontWeight=FontWeight.Bold,fontSize=17.sp);Text(f.original,color=Color.LightGray,fontSize=12.sp);Text("${f.year}  •  IMDb ${f.rating}",color=accent,fontSize=12.sp)}
                                    Text("جزئیات  ›",color=Color.LightGray,fontSize=12.sp)
                                }
                            }
                        }
                    }
                }
            }
            if(showLogin) AlertDialog(onDismissRequest={showLogin=false},containerColor=panel,title={Text("ورود به Movie Library",color=ink)},text={
                Column { OutlinedTextField(email,{email=it},label={Text("ایمیل")},singleLine=true,keyboardOptions=KeyboardOptions(keyboardType=KeyboardType.Email)); Spacer(Modifier.height(8.dp)); OutlinedTextField(password,{password=it},label={Text("رمز عبور")},visualTransformation=PasswordVisualTransformation(),singleLine=true); if(error.isNotBlank())Text(error,color=Color.Red) }
            },confirmButton={TextButton(onClick={scope.launch { loading=true; try { request("/auth/email","POST",JSONObject().put("email",email).put("password",password).toString()); authenticated=true; showLogin=false; selected?.let { val x=JSONObject(request("/api/v1/films/${it.id}")); val a=x.optJSONArray("links")?:JSONArray(); links=(0 until a.length()).map{n->val l=a.getJSONObject(n);StreamLink(l.optInt("id"),l.optString("title"),l.optString("quality"),l.optString("audio_type"))} } } catch(e:Exception){error=e.message?:"ورود ناموفق"}; loading=false } }){Text("ورود")}},dismissButton={TextButton(onClick={showLogin=false}){Text("انصراف")}})
        }
    }
}

@Composable
private fun VideoScreen(film:Film,link:StreamLink,onBack:()->Unit) {
    val context= androidx.compose.ui.platform.LocalContext.current
    val url="$BASE/api/v1/films/${film.id}/stream/${link.id}"
    val player= remember(url) { val cookie=CookieManager.getInstance().getCookie(BASE); val factory=DefaultHttpDataSource.Factory().setDefaultRequestProperties(if(cookie.isNullOrBlank()) emptyMap() else mapOf("Cookie" to cookie)); ExoPlayer.Builder(context).setMediaSourceFactory(DefaultMediaSourceFactory(factory)).build().apply { setMediaItem(MediaItem.fromUri(url)); prepare(); playWhenReady=true } }
    DisposableEffect(player){onDispose{player.release()}}
    Column(Modifier.fillMaxSize().background(Color.Black)) {
        Row(Modifier.fillMaxWidth().padding(8.dp),verticalAlignment=Alignment.CenterVertically){ IconButton(onClick=onBack){Icon(Icons.Default.ArrowBack,null,tint=Color.White)}; Text(film.title,color=Color.White,fontWeight=FontWeight.Bold) }
        AndroidView(factory={PlayerView(it).apply{this.player=player;useController=true}},modifier=Modifier.fillMaxWidth().weight(1f))
        Text("${link.title} • ${link.quality} • ${link.audio}",color=Color.White,modifier=Modifier.padding(16.dp))
    }
}
