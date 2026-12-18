package expo.modules.smsuserconsent

import android.annotation.SuppressLint
import android.app.Activity
import android.content.ActivityNotFoundException
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.PackageManager
import android.os.Build
import android.os.Bundle
import android.util.Base64
import com.google.android.gms.auth.api.phone.SmsRetriever
import com.google.android.gms.common.api.CommonStatusCodes
import com.google.android.gms.common.api.Status
import expo.modules.kotlin.Promise
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.nio.charset.StandardCharsets
import java.security.MessageDigest

class SmsUserConsentModule : Module() {
  private var smsBroadcastReceiver: BroadcastReceiver? = null

  override fun definition() = ModuleDefinition {
    Name("SmsUserConsent")

    Events("onSmsReceived")

    // Compute the 11-character Google SMS Retriever app hash(es) for this package + signing cert.
    Function("getAppHashes") {
      val context = appContext.reactContext ?: return@Function emptyList<String>()
      computeAppHashes(context)
    }

    // Zero-tap SMS Retriever API (requires 11-character app hash at the end of the SMS).
    AsyncFunction("startSmsRetrieverAsync") { promise: Promise ->
      val context = appContext.reactContext
      if (context == null) {
        promise.resolve(false)
        return@AsyncFunction
      }

      unregisterReceiver()
      registerReceiver(context, isRetrieverMode = true)

      try {
        SmsRetriever.getClient(context)
          .startSmsRetriever()
          .addOnSuccessListener {
            promise.resolve(true)
          }
          .addOnFailureListener { e ->
            unregisterReceiver()
            promise.reject("ERR_SMS_RETRIEVER", e.message ?: "Failed to start SMS Retriever", e)
          }
      } catch (e: Exception) {
        unregisterReceiver()
        promise.reject("ERR_SMS_RETRIEVER", e.message ?: "Failed to start SMS Retriever", e)
      }
    }

    // One-tap SMS User Consent API (works without an app hash in the SMS).
    AsyncFunction("startAsync") { promise: Promise ->
      val context = appContext.reactContext
      if (context == null) {
        promise.resolve(false)
        return@AsyncFunction
      }

      unregisterReceiver()
      registerReceiver(context, isRetrieverMode = false)

      try {
        SmsRetriever.getClient(context)
          .startSmsUserConsent(null)
          .addOnSuccessListener {
            promise.resolve(true)
          }
          .addOnFailureListener { e ->
            unregisterReceiver()
            promise.reject("ERR_SMS_USER_CONSENT", e.message ?: "Failed to start SMS User Consent", e)
          }
      } catch (e: Exception) {
        unregisterReceiver()
        promise.reject("ERR_SMS_USER_CONSENT", e.message ?: "Failed to start SMS User Consent", e)
      }
    }

    Function("stop") {
      unregisterReceiver()
    }

    OnActivityResult { _, payload ->
      if (payload.requestCode == SMS_CONSENT_REQUEST_CODE) {
        // Copy to a local: Kotlin can't smart-cast `payload.data` (a property from another module).
        val data = payload.data
        if (payload.resultCode == Activity.RESULT_OK && data != null) {
          val message = data.getStringExtra(SmsRetriever.EXTRA_SMS_MESSAGE)
          if (!message.isNullOrEmpty()) {
            sendEvent("onSmsReceived", mapOf("message" to message))
          }
        }
      }
    }

    OnDestroy {
      unregisterReceiver()
    }
  }

  @SuppressLint("UnspecifiedRegisterReceiverFlag")
  private fun registerReceiver(context: Context, isRetrieverMode: Boolean) {
    val receiver = object : BroadcastReceiver() {
      override fun onReceive(ctx: Context?, intent: Intent?) {
        if (intent?.action != SmsRetriever.SMS_RETRIEVED_ACTION) return
        val extras = intent.extras ?: return
        val status = getParcelableCompat(extras, SmsRetriever.EXTRA_STATUS, Status::class.java)
          ?: return

        when (status.statusCode) {
          CommonStatusCodes.SUCCESS -> {
            if (isRetrieverMode) {
              val message = extras.getString(SmsRetriever.EXTRA_SMS_MESSAGE)
              if (!message.isNullOrEmpty()) {
                unregisterReceiver()
                sendEvent("onSmsReceived", mapOf("message" to message))
              }
            } else {
              val consentIntent = getParcelableCompat(
                extras,
                SmsRetriever.EXTRA_CONSENT_INTENT,
                Intent::class.java
              )
              if (consentIntent != null) {
                unregisterReceiver()
                val activity = appContext.currentActivity
                // Launch only Google Play services' consent screen, and never with URI grants
                // (Google's recommended check against intent redirection).
                if (activity == null || !isTrustedConsentIntent(activity, consentIntent)) return
                try {
                  activity.startActivityForResult(
                    consentIntent,
                    SMS_CONSENT_REQUEST_CODE
                  )
                } catch (_: ActivityNotFoundException) {
                  // Ignore if Play Services consent UI cannot be launched
                } catch (_: Exception) {
                  // Ignore activity launch failures
                }
              }
            }
          }
          CommonStatusCodes.TIMEOUT -> {
            unregisterReceiver()
          }
        }
      }
    }

    val filter = IntentFilter(SmsRetriever.SMS_RETRIEVED_ACTION)
    try {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
        context.registerReceiver(
          receiver,
          filter,
          SmsRetriever.SEND_PERMISSION,
          null,
          Context.RECEIVER_EXPORTED
        )
      } else {
        context.registerReceiver(
          receiver,
          filter,
          SmsRetriever.SEND_PERMISSION,
          null
        )
      }
      smsBroadcastReceiver = receiver
    } catch (_: Exception) {
      smsBroadcastReceiver = null
    }
  }

  private fun isTrustedConsentIntent(context: Context, intent: Intent): Boolean {
    val component = try {
      intent.resolveActivity(context.packageManager)
    } catch (_: Exception) {
      null
    } ?: return false
    val grantFlags = Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_GRANT_WRITE_URI_PERMISSION
    return component.packageName == GOOGLE_PLAY_SERVICES_PACKAGE && (intent.flags and grantFlags) == 0
  }

  private fun unregisterReceiver() {
    val receiver = smsBroadcastReceiver ?: return
    smsBroadcastReceiver = null
    try {
      appContext.reactContext?.unregisterReceiver(receiver)
    } catch (_: Exception) {
      // Receiver may already be unregistered
    }
  }

  private fun computeAppHashes(context: Context): List<String> {
    val hashes = mutableListOf<String>()
    try {
      val packageName = context.packageName
      val pm = context.packageManager
      val signatures = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
        val pkgInfo = pm.getPackageInfo(packageName, PackageManager.GET_SIGNING_CERTIFICATES)
        val signingInfo = pkgInfo.signingInfo
        if (signingInfo != null) {
          if (signingInfo.hasMultipleSigners()) {
            signingInfo.apkContentsSigners
          } else {
            signingInfo.signingCertificateHistory
          }
        } else {
          emptyArray()
        }
      } else {
        @Suppress("DEPRECATION")
        pm.getPackageInfo(packageName, PackageManager.GET_SIGNATURES).signatures ?: emptyArray()
      }

      for (sig in signatures) {
        val hash = hashPackageAndSignature(packageName, sig.toCharsString())
        if (hash != null && !hashes.contains(hash)) {
          hashes.add(hash)
        }
      }
    } catch (_: Exception) {
      // Ignore package manager failures
    }
    return hashes
  }

  private fun hashPackageAndSignature(packageName: String, signature: String): String? {
    return try {
      val appInfo = "$packageName $signature"
      val digest = MessageDigest.getInstance("SHA-256")
      digest.update(appInfo.toByteArray(StandardCharsets.UTF_8))
      val truncated = digest.digest().copyOfRange(0, NUM_HASHED_BYTES)
      val encoded = Base64.encodeToString(truncated, Base64.NO_PADDING or Base64.NO_WRAP)
      encoded.substring(0, NUM_BASE64_CHAR)
    } catch (_: Exception) {
      null
    }
  }

  private fun <T> getParcelableCompat(bundle: Bundle, key: String, clazz: Class<T>): T? {
    return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
      bundle.getParcelable(key, clazz)
    } else {
      @Suppress("DEPRECATION")
      bundle.getParcelable(key)
    }
  }

  companion object {
    private const val SMS_CONSENT_REQUEST_CODE = 20042
    private const val GOOGLE_PLAY_SERVICES_PACKAGE = "com.google.android.gms"
    private const val NUM_HASHED_BYTES = 9
    private const val NUM_BASE64_CHAR = 11
  }
}
