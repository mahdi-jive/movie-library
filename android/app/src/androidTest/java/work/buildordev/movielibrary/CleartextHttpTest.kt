package work.buildordev.movielibrary

import android.net.Uri
import android.security.NetworkSecurityPolicy
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import androidx.media3.common.MediaItem
import androidx.media3.common.PlaybackException
import androidx.media3.common.Player
import androidx.media3.exoplayer.ExoPlayer
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import java.net.HttpURLConnection
import java.net.URL
import java.util.concurrent.CountDownLatch
import java.util.concurrent.TimeUnit
import java.util.concurrent.atomic.AtomicReference

@RunWith(AndroidJUnit4::class)
class CleartextHttpTest {
    private val sampleVideoUrl =
        "http://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerFun.mp4"

    @Test
    fun cleartextPolicyAllowsAnyHost() {
        assertTrue(
            "HTTP must be permitted for arbitrary hosts by the app network security policy",
            NetworkSecurityPolicy.getInstance().isCleartextTrafficPermitted("example.com")
        )
    }

    @Test
    fun sampleMp4SupportsHttpByteRangeRequests() {
        val connection = (URL(sampleVideoUrl).openConnection() as HttpURLConnection).apply {
            requestMethod = "GET"
            setRequestProperty("Range", "bytes=0-1023")
            setRequestProperty("Accept-Encoding", "identity")
            connectTimeout = 20_000
            readTimeout = 20_000
            instanceFollowRedirects = true
        }

        try {
            val status = connection.responseCode
            assertEquals(
                "Expected HTTP 206 for a byte-range request; verify the sample server is reachable and supports streaming ranges",
                HttpURLConnection.HTTP_PARTIAL,
                status
            )
            val bytes = ByteArray(12)
            val count = connection.inputStream.use { it.read(bytes) }
            assertTrue("Response was too short to be an MP4 file", count >= 8)
            assertEquals("MP4 ftyp signature was not found", "ftyp", String(bytes, 4, 4, Charsets.US_ASCII))
        } finally {
            connection.disconnect()
        }
    }

    @Test
    fun media3ExoPlayerCanPrepareHttpSampleVideo() {
        val context = InstrumentationRegistry.getInstrumentation().targetContext
        val completed = CountDownLatch(1)
        val playerError = AtomicReference<PlaybackException?>()
        val playerRef = AtomicReference<ExoPlayer?>()

        try {
            InstrumentationRegistry.getInstrumentation().runOnMainSync {
                val player = ExoPlayer.Builder(context).build()
                playerRef.set(player)
                player.addListener(object : Player.Listener {
                    override fun onPlaybackStateChanged(playbackState: Int) {
                        if (playbackState == Player.STATE_READY) completed.countDown()
                    }

                    override fun onPlayerError(error: PlaybackException) {
                        playerError.set(error)
                        completed.countDown()
                    }
                })
                player.setMediaItem(MediaItem.fromUri(Uri.parse(sampleVideoUrl)))
                player.prepare()
            }

            assertTrue(
                "Media3 did not reach STATE_READY within 60 seconds. Player error: ${playerError.get()?.message ?: "none"}",
                completed.await(60, TimeUnit.SECONDS)
            )
            assertEquals(
                "Media3 failed while preparing the HTTP MP4",
                null,
                playerError.get()
            )
            InstrumentationRegistry.getInstrumentation().runOnMainSync {
                assertEquals("Media3 did not enter STATE_READY", Player.STATE_READY, playerRef.get()?.playbackState)
            }
        } finally {
            InstrumentationRegistry.getInstrumentation().runOnMainSync {
                playerRef.getAndSet(null)?.release()
            }
        }
    }
}
