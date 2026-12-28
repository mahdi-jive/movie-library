package work.buildordev.movielibrary

import android.security.NetworkSecurityPolicy
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import java.net.HttpURLConnection
import java.net.URL

@RunWith(AndroidJUnit4::class)
class CleartextHttpTest {
    @Test
    fun cleartextPolicyAllowsAnyHost() {
        assertTrue(
            "HTTP must be permitted for arbitrary hosts by the app network security policy",
            NetworkSecurityPolicy.getInstance().isCleartextTrafficPermitted("example.com")
        )
    }

    @Test
    fun realHttpRequestSucceedsFromAndroidProcess() {
        val connection = (URL("http://neverssl.com/").openConnection() as HttpURLConnection).apply {
            requestMethod = "GET"
            connectTimeout = 15_000
            readTimeout = 15_000
            instanceFollowRedirects = false
        }

        try {
            val status = connection.responseCode
            assertTrue(
                "Expected an HTTP response (not a cleartext-policy rejection); got $status",
                status in 200..399
            )
        } finally {
            connection.disconnect()
        }
    }
}
