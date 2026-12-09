package expo.modules.hindispeech

import android.Manifest
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.provider.Settings
import android.speech.RecognitionListener
import android.speech.RecognizerIntent
import android.speech.SpeechRecognizer
import android.speech.tts.TextToSpeech
import android.speech.tts.UtteranceProgressListener
import expo.modules.kotlin.Promise
import expo.modules.kotlin.functions.Queues
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.util.Locale

class HindiSpeechModule : Module() {
  private val handler = Handler(Looper.getMainLooper())
  private val hindi = Locale.forLanguageTag("hi-IN")
  private var tts: TextToSpeech? = null
  private var ready = false
  private var initializing = false
  private val scanRequests = mutableListOf<Promise>()
  private var recognizer: SpeechRecognizer? = null
  private var recognition: Promise? = null
  private val timeout = Runnable { finishRecognition("silence") }

  private fun voiceList() = if (!ready) emptyList() else
    tts?.voices.orEmpty().filter { it.locale.language == hindi.language && !it.isNetworkConnectionRequired }
      .sortedWith(compareByDescending<android.speech.tts.Voice> { it.locale.country == "IN" }.thenByDescending { it.quality }.thenBy { it.name })
      .map { mapOf("id" to it.name, "language" to it.locale.toLanguageTag()) }

  private fun finishRecognition(status: String, text: String = "") {
    handler.removeCallbacks(timeout)
    val pending = recognition
    recognition = null
    recognizer?.destroy()
    recognizer = null
    pending?.resolve(mapOf("status" to status, "text" to text))
  }

  override fun definition() = ModuleDefinition {
    Name("HindiSpeech")
    Events("onPlayback")

    AsyncFunction("status") { promise: Promise ->
      val context = appContext.reactContext
      if (context == null) {
        promise.reject("E_CONTEXT", "Android speech service is unavailable.", null)
        return@AsyncFunction
      }
      val onDevice = Build.VERSION.SDK_INT >= 31 && SpeechRecognizer.isOnDeviceRecognitionAvailable(context)
      if (ready) {
        promise.resolve(mapOf("voices" to voiceList(), "recognition" to onDevice))
        return@AsyncFunction
      }
      scanRequests.add(promise)
      if (initializing) return@AsyncFunction
      initializing = true
      tts?.shutdown()
      tts = TextToSpeech(context) { result ->
        handler.post {
          initializing = false
          ready = result == TextToSpeech.SUCCESS
          tts?.setOnUtteranceProgressListener(object : UtteranceProgressListener() {
            override fun onStart(id: String?) { sendEvent("onPlayback", mapOf("playing" to true)) }
            override fun onDone(id: String?) { sendEvent("onPlayback", mapOf("playing" to false)) }
            @Deprecated("Required by Android")
            override fun onError(id: String?) { sendEvent("onPlayback", mapOf("playing" to false)) }
          })
          scanRequests.toList().also { scanRequests.clear() }.forEach {
            it.resolve(mapOf("voices" to voiceList(), "recognition" to onDevice))
          }
        }
      }
    }.runOnQueue(Queues.MAIN)

    AsyncFunction("speak") { text: String, rate: Double, voiceName: String ->
      val engine = tts ?: return@AsyncFunction false
      val voices = voiceList()
      val selected = voices.firstOrNull { it["id"] == voiceName } ?: voices.firstOrNull() ?: return@AsyncFunction false
      val voice = engine.voices?.firstOrNull { it.name == selected["id"] && !it.isNetworkConnectionRequired }
        ?: return@AsyncFunction false
      if (engine.setVoice(voice) != TextToSpeech.SUCCESS) return@AsyncFunction false
      engine.setSpeechRate(rate.toFloat().coerceIn(0.5f, 1.0f))
      engine.speak(text, TextToSpeech.QUEUE_FLUSH, null, System.nanoTime().toString()) == TextToSpeech.SUCCESS
    }.runOnQueue(Queues.MAIN)

    AsyncFunction("stop") {
      tts?.stop()
      sendEvent("onPlayback", mapOf("playing" to false))
    }.runOnQueue(Queues.MAIN)

    AsyncFunction("openSettings") {
      val context = appContext.reactContext ?: return@AsyncFunction false
      try {
        context.startActivity(Intent("com.android.settings.TTS_SETTINGS").addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
      } catch (_: Exception) {
        context.startActivity(Intent(Settings.ACTION_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
      }
      true
    }.runOnQueue(Queues.MAIN)

    AsyncFunction("recognize") { promise: Promise ->
      val context = appContext.reactContext
      if (context == null || Build.VERSION.SDK_INT < 31 || !SpeechRecognizer.isOnDeviceRecognitionAvailable(context)) {
        promise.resolve(mapOf("status" to "unavailable", "text" to ""))
        return@AsyncFunction
      }
      if (context.checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
        promise.resolve(mapOf("status" to "permission", "text" to ""))
        return@AsyncFunction
      }
      tts?.stop()
      finishRecognition("cancelled")
      recognition = promise
      try {
        val service = SpeechRecognizer.createOnDeviceSpeechRecognizer(context)
        recognizer = service
        service.setRecognitionListener(object : RecognitionListener {
          override fun onReadyForSpeech(params: Bundle?) {}
          override fun onBeginningOfSpeech() {}
          override fun onRmsChanged(rmsdB: Float) {}
          override fun onBufferReceived(buffer: ByteArray?) {}
          override fun onEndOfSpeech() {}
          override fun onPartialResults(partialResults: Bundle?) {}
          override fun onEvent(eventType: Int, params: Bundle?) {}
          override fun onError(error: Int) {
            if (recognizer !== service) return
            finishRecognition(when (error) {
              SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS -> "permission"
              SpeechRecognizer.ERROR_NO_MATCH, SpeechRecognizer.ERROR_SPEECH_TIMEOUT -> "silence"
              else -> "unavailable"
            })
          }
          override fun onResults(results: Bundle?) {
            if (recognizer !== service) return
            val text = results?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)?.firstOrNull().orEmpty()
            finishRecognition(if (text.isEmpty()) "silence" else "ok", text)
          }
        })
        val intent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH)
          .putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
          .putExtra(RecognizerIntent.EXTRA_LANGUAGE, hindi.toLanguageTag())
          .putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1)
        if (Build.VERSION.SDK_INT >= 33) {
          service.checkRecognitionSupport(intent, context.mainExecutor, object : android.speech.RecognitionSupportCallback {
            override fun onSupportResult(support: android.speech.RecognitionSupport) {
              if (recognizer !== service) return
              if (support.installedOnDeviceLanguages.any { Locale.forLanguageTag(it).language == hindi.language }) {
                try { service.startListening(intent) } catch (_: Exception) { finishRecognition("unavailable") }
              } else finishRecognition("unavailable")
            }
            override fun onError(error: Int) {
              if (recognizer === service) finishRecognition("unavailable")
            }
          })
        } else service.startListening(intent)
        handler.postDelayed(timeout, 15_000)
      } catch (_: Exception) {
        finishRecognition("unavailable")
      }
    }.runOnQueue(Queues.MAIN)

    AsyncFunction("cancel") { finishRecognition("cancelled") }.runOnQueue(Queues.MAIN)

    OnDestroy {
      handler.post {
        finishRecognition("cancelled")
        tts?.shutdown()
        tts = null
        ready = false
      }
    }
  }
}
