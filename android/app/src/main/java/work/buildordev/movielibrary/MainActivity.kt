package work.buildordev.movielibrary

import android.content.Intent
import android.net.Uri
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.runtime.mutableStateOf

class MainActivity : ComponentActivity() {
    private val githubAuthCode = mutableStateOf<String?>(null)

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        acceptAuthIntent(intent)
        setContent {
            MovieLibraryApp(
                githubAuthCode = githubAuthCode.value,
                onGithubAuthCodeHandled = { githubAuthCode.value = null }
            )
        }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        acceptAuthIntent(intent)
    }

    private fun acceptAuthIntent(intent: Intent?) {
        val uri: Uri = intent?.data ?: return
        if (uri.scheme == "movielibrary" && uri.host == "auth" && uri.path == "/callback") {
            githubAuthCode.value = uri.getQueryParameter("code")
        }
    }
}
