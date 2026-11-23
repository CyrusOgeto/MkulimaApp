package expo.modules.unsafedebughttp

import android.annotation.SuppressLint
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import okhttp3.OkHttpClient
import okhttp3.Request
import java.security.SecureRandom
import java.security.cert.X509Certificate
import javax.net.ssl.SSLContext
import javax.net.ssl.TrustManager
import javax.net.ssl.X509TrustManager

class UnsafeDebugHttpModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("UnsafeDebugHttp")

    AsyncFunction("getText") { url: String ->
      if (!BuildConfig.DEBUG) {
        throw IllegalStateException("UnsafeDebugHttp is restricted to DEBUG builds")
      }
      val client = buildUnsafeDebugClient()
      val request = Request.Builder().url(url).get().build()
      client.newCall(request).execute().use { response ->
        if (!response.isSuccessful) {
          throw RuntimeException("HTTP ${response.code}")
        }
        response.body?.string() ?: ""
      }
    }
  }

  private fun buildUnsafeDebugClient(): OkHttpClient {
    val trustAllCerts = arrayOf<TrustManager>(
      @SuppressLint("CustomX509TrustManager")
      object : X509TrustManager {
        @SuppressLint("TrustAllX509TrustManager")
        override fun checkClientTrusted(chain: Array<X509Certificate>, authType: String) = Unit

        @SuppressLint("TrustAllX509TrustManager")
        override fun checkServerTrusted(chain: Array<X509Certificate>, authType: String) = Unit

        override fun getAcceptedIssuers(): Array<X509Certificate> = emptyArray()
      }
    )
    val sslContext = SSLContext.getInstance("TLS").apply {
      init(null, trustAllCerts, SecureRandom())
    }
    return OkHttpClient.Builder()
      .sslSocketFactory(sslContext.socketFactory, trustAllCerts[0] as X509TrustManager)
      .hostnameVerifier { _, _ -> true }
      .build()
  }
}
