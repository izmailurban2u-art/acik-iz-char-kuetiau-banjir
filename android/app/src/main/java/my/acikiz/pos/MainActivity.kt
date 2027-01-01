package my.acikiz.pos

import android.Manifest
import android.app.Activity
import android.bluetooth.BluetoothAdapter
import android.bluetooth.BluetoothDevice
import android.bluetooth.BluetoothSocket
import android.content.pm.PackageManager
import android.os.Build
import android.os.Bundle
import android.webkit.JavascriptInterface
import android.webkit.WebChromeClient
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.core.app.ActivityCompat
import java.io.OutputStream
import java.util.UUID
import java.util.concurrent.Executors

class MainActivity : Activity() {
    private lateinit var web: WebView
    private val worker = Executors.newSingleThreadExecutor()
    private val spp = UUID.fromString("00001101-0000-1000-8000-00805F9B34FB")

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        web = WebView(this)
        web.settings.javaScriptEnabled = true
        web.settings.domStorageEnabled = true
        web.webViewClient = WebViewClient()
        web.webChromeClient = WebChromeClient()
        web.addJavascriptInterface(PrinterBridge(), "AcikIzPrinter")
        setContentView(web)
        web.loadUrl("https://izmailurban2u-art.github.io/acik-iz-char-kuetiau-banjir/?v=5")
        if (Build.VERSION.SDK_INT >= 31 && checkSelfPermission(Manifest.permission.BLUETOOTH_CONNECT) != PackageManager.PERMISSION_GRANTED) {
            ActivityCompat.requestPermissions(this, arrayOf(Manifest.permission.BLUETOOTH_CONNECT, Manifest.permission.BLUETOOTH_SCAN), 41)
        }
    }

    inner class PrinterBridge {
        @JavascriptInterface fun isAvailable(): Boolean = true

        @JavascriptInterface fun printBase64(payload: String) {
            worker.execute {
                try {
                    if (Build.VERSION.SDK_INT >= 31 && checkSelfPermission(Manifest.permission.BLUETOOTH_CONNECT) != PackageManager.PERMISSION_GRANTED) {
                        notifyPage(false, "Kebenaran Bluetooth belum diberi. Tutup dan buka semula Acik Iz POS.")
                        return@execute
                    }
                    val adapter = BluetoothAdapter.getDefaultAdapter() ?: throw Exception("Telefon tiada Bluetooth.")
                    if (!adapter.isEnabled) throw Exception("Hidupkan Bluetooth telefon.")
                    val device: BluetoothDevice = adapter.bondedDevices.firstOrNull {
                        it.name?.contains("MPT-II", ignoreCase = true) == true
                    } ?: throw Exception("MPT-II belum dipair dalam tetapan Bluetooth Android.")
                    adapter.cancelDiscovery()
                    val socket: BluetoothSocket = device.createRfcommSocketToServiceRecord(spp)
                    socket.connect()
                    val output: OutputStream = socket.outputStream
                    output.write(android.util.Base64.decode(payload, android.util.Base64.DEFAULT))
                    output.flush()
                    Thread.sleep(250)
                    socket.close()
                    notifyPage(true, "Resit dihantar terus ke MPT-II.")
                } catch (e: Exception) {
                    notifyPage(false, e.message ?: "Cetakan gagal.")
                }
            }
        }
    }

    private fun notifyPage(ok: Boolean, message: String) {
        val safe = org.json.JSONObject.quote(message)
        runOnUiThread { web.evaluateJavascript("window.posNativePrintResult && window.posNativePrintResult($ok, $safe);", null) }
    }

    override fun onDestroy() {
        worker.shutdown()
        web.destroy()
        super.onDestroy()
    }
}
