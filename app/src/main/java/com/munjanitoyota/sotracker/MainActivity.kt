package com.munjanitoyota.sotracker

import android.Manifest
import android.annotation.SuppressLint
import android.app.Activity
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.net.Uri
import android.os.Bundle
import android.provider.MediaStore
import android.util.Base64
import android.webkit.*
import android.widget.Toast
import androidx.core.content.FileProvider
import java.io.ByteArrayOutputStream
import java.io.File

class MainActivity : Activity() {
    private lateinit var webView: WebView
    private var photoFile: File? = null
    private var cameraUri: Uri? = null

    inner class CamBridge {
        @android.webkit.JavascriptInterface
        fun getGPS(): String {
            return try {
                val fine = androidx.core.content.ContextCompat.checkSelfPermission(this@MainActivity, android.Manifest.permission.ACCESS_FINE_LOCATION) == android.content.pm.PackageManager.PERMISSION_GRANTED
                val coarse = androidx.core.content.ContextCompat.checkSelfPermission(this@MainActivity, android.Manifest.permission.ACCESS_COARSE_LOCATION) == android.content.pm.PackageManager.PERMISSION_GRANTED
                if (!fine && !coarse) return ""
                val lm = getSystemService(android.content.Context.LOCATION_SERVICE) as android.location.LocationManager
                var best: android.location.Location? = null
                for (p in listOf(android.location.LocationManager.GPS_PROVIDER, android.location.LocationManager.NETWORK_PROVIDER, android.location.LocationManager.PASSIVE_PROVIDER)) {
                    val loc = try { lm.getLastKnownLocation(p) } catch (_: Exception) { null }
                    if (loc != null && (best == null || loc.accuracy < best.accuracy)) best = loc
                }
                if (best != null) "${best.latitude},${best.longitude}" else ""
            } catch (_: Exception) { "" }
        }

        @JavascriptInterface
        fun openCamera() {
            runOnUiThread { launchCamera() }
        }
    }

    private fun launchCamera() {
        if (checkSelfPermission(Manifest.permission.CAMERA) != PackageManager.PERMISSION_GRANTED ||
            checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) != PackageManager.PERMISSION_GRANTED) {
            requestPermissions(arrayOf(Manifest.permission.CAMERA, Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION), 1002)
            if (checkSelfPermission(Manifest.permission.CAMERA) != PackageManager.PERMISSION_GRANTED) return
        }
        try {
            val f = File(cacheDir, "visit_${System.currentTimeMillis()}.jpg")
            photoFile = f
            cameraUri = FileProvider.getUriForFile(this, "$packageName.fileprovider", f)
            val cam = Intent(MediaStore.ACTION_IMAGE_CAPTURE).apply {
                putExtra(MediaStore.EXTRA_OUTPUT, cameraUri)
                addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION or Intent.FLAG_GRANT_READ_URI_PERMISSION)
            }
            startActivityForResult(cam, 1001)
        } catch (e: Exception) {
            Toast.makeText(this, "Camera error: ${e.message}", Toast.LENGTH_LONG).show()
        }
    }

    override fun onRequestPermissionsResult(req: Int, perms: Array<out String>, res: IntArray) {
        if (req == 1002 && res.isNotEmpty() && res[0] == PackageManager.PERMISSION_GRANTED) {
            launchCamera()
        }
        super.onRequestPermissionsResult(req, perms, res)
    }

    @SuppressLint("SetJavaScriptEnabled")
    
    inner class ShareBridge {
        @JavascriptInterface
        fun shareExcel(filename: String, content: String) {
            runOnUiThread {
                try {
                    val f = File(cacheDir, filename)
                    f.writeText("\ufeff" + content, Charsets.UTF_8)
                    val uri = FileProvider.getUriForFile(this@MainActivity, "$packageName.fileprovider", f)
                    val it = Intent(Intent.ACTION_SEND).apply {
                        type = "application/vnd.ms-excel"
                        putExtra(Intent.EXTRA_STREAM, uri)
                        addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                    }
                    startActivity(Intent.createChooser(it, "Share / Save Excel Report"))
                } catch (e: Exception) { e.printStackTrace() }
            }
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        webView = WebView(this)
        setContentView(webView)
        webView.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            allowFileAccess = true
            allowContentAccess = true
            setGeolocationEnabled(true)
        }
        webView.addJavascriptInterface(CamBridge(), "AndroidCam")
        webView.addJavascriptInterface(ShareBridge(), "AndroidShare")
        webView.webViewClient = object : WebViewClient() {
            override fun shouldOverrideUrlLoading(view: WebView?, req: WebResourceRequest?): Boolean {
                val u = req?.url?.toString() ?: return false
                if (u.startsWith("https://wa.me") || u.startsWith("whatsapp:") || u.startsWith("tel:") || u.startsWith("mailto:")) {
                    try { startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(u))) } catch (_: Exception) {}
                    return true
                }
                return false
            }
            override fun onReceivedError(view: WebView?, req: WebResourceRequest?, err: android.webkit.WebResourceError?) {
                if (req?.isForMainFrame == true && view?.url?.startsWith("https://") == true) view.loadUrl("file:///android_asset/index.html")
            }
        }
        webView.webChromeClient = object : WebChromeClient() {
            override fun onGeolocationPermissionsShowPrompt(origin: String?, callback: android.webkit.GeolocationPermissions.Callback?) {
                callback?.invoke(origin, true, false)
            }
        }
        webView.settings.cacheMode = android.webkit.WebSettings.LOAD_NO_CACHE
        webView.loadUrl("https://munjani-toyota-3004c.web.app")
    }

    override fun onActivityResult(req: Int, resCode: Int, data: Intent?) {
        if (req == 1001 && resCode == RESULT_OK) {
            val f = photoFile
            if (f != null && f.exists()) {
                val bmp = BitmapFactory.decodeFile(f.absolutePath)
                if (bmp != null) {
                    val sc = minOf(1f, 900f / bmp.width)
                    val scaled = Bitmap.createScaledBitmap(bmp, (bmp.width * sc).toInt(), (bmp.height * sc).toInt(), true)
                    val out = ByteArrayOutputStream()
                    scaled.compress(Bitmap.CompressFormat.JPEG, 78, out)
                    val b64 = Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP)
                    webView.evaluateJavascript("window.onNativePhoto('data:image/jpeg;base64,$b64')", null)
                }
            }
        }
        super.onActivityResult(req, resCode, data)
    }

    override fun onBackPressed() {
        if (webView.canGoBack()) webView.goBack() else super.onBackPressed()
    }
}
