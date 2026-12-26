package work.buildordev.movielibrary

import android.content.Context
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Base64
import java.security.KeyStore
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

/** Stores the opaque server session cookie encrypted with a key protected by Android Keystore. */
internal object SessionStore {
    private const val PREFS = "secure_session"
    private const val VALUE = "cookie"
    private const val EXPIRY = "expires_at"
    private const val ALIAS = "movie_library_session_v1"
    private const val KEYSTORE = "AndroidKeyStore"

    @Synchronized
    fun read(context: Context): String? {
        val prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
        if (prefs.getLong(EXPIRY, 0L) <= System.currentTimeMillis()) {
            clear(context)
            return null
        }
        val packed = prefs.getString(VALUE, null) ?: return null
        return runCatching {
            val bytes = Base64.decode(packed, Base64.NO_WRAP)
            val iv = bytes.copyOfRange(0, 12)
            val encrypted = bytes.copyOfRange(12, bytes.size)
            val cipher = Cipher.getInstance("AES/GCM/NoPadding")
            cipher.init(Cipher.DECRYPT_MODE, secretKey(), GCMParameterSpec(128, iv))
            cipher.doFinal(encrypted).toString(Charsets.UTF_8).takeIf { it.startsWith("ml_session=") }
        }.getOrElse {
            clear(context)
            null
        }
    }

    @Synchronized
    fun save(context: Context, setCookieHeaders: List<String>) {
        val cookie = setCookieHeaders.firstNotNullOfOrNull { header ->
            header.substringBefore(';').trim().takeIf { it.startsWith("ml_session=") && it.length > 12 }
        } ?: return
        val cipher = Cipher.getInstance("AES/GCM/NoPadding")
        cipher.init(Cipher.ENCRYPT_MODE, secretKey())
        val packed = cipher.iv + cipher.doFinal(cookie.toByteArray(Charsets.UTF_8))
        val maxAge = setCookieHeaders.firstNotNullOfOrNull { Regex("(?i)max-age=(\\d+)").find(it)?.groupValues?.get(1)?.toLongOrNull() }
            ?: 86_400L
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit()
            .putString(VALUE, Base64.encodeToString(packed, Base64.NO_WRAP))
            .putLong(EXPIRY, System.currentTimeMillis() + maxAge.coerceIn(60L, 86_400L) * 1000L)
            .apply()
    }

    @Synchronized
    fun clear(context: Context) {
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().clear().apply()
    }

    private fun secretKey(): SecretKey {
        val store = KeyStore.getInstance(KEYSTORE).apply { load(null) }
        (store.getKey(ALIAS, null) as? SecretKey)?.let { return it }
        val generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, KEYSTORE)
        generator.init(
            KeyGenParameterSpec.Builder(
                ALIAS,
                KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT
            ).setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                .setRandomizedEncryptionRequired(true)
                .build()
        )
        return generator.generateKey()
    }
}
