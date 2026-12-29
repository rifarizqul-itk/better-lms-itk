// Copyright (c) 2026 BetterLMS Authors
// SPDX-License-Identifier: LicenseRef-MPL-2.0NA-1.3

package com.rifarizqul.betterlms.fileopener

import android.app.Activity
import android.content.ActivityNotFoundException
import android.content.ContentValues
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Environment
import android.provider.MediaStore
import android.provider.OpenableColumns
import android.provider.Settings
import android.view.View
import android.view.WindowManager
import android.webkit.MimeTypeMap
import android.webkit.WebView
import androidx.annotation.RequiresApi
import androidx.core.content.FileProvider
import androidx.core.graphics.Insets
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import app.tauri.annotation.Command
import app.tauri.annotation.InvokeArg
import app.tauri.annotation.TauriPlugin
import app.tauri.plugin.Invoke
import app.tauri.plugin.JSObject
import app.tauri.plugin.Plugin
import java.io.File
import java.io.FileInputStream
import java.io.FileOutputStream
import java.util.UUID

@InvokeArg
class OpenFileArgs {
    lateinit var path: String
    var mimeType: String? = null
}

@InvokeArg
class SaveToDownloadsArgs {
    lateinit var sourcePath: String
    lateinit var displayName: String
    var mimeType: String? = null
}

@InvokeArg
class StageContentUriArgs {
    lateinit var uri: String
}

@InvokeArg
class InstallApkArgs {
    lateinit var path: String
}

private data class ExportSpec(
    val source: File,
    val safeName: String,
    val mime: String,
)

private val INVALID_FILE_NAMES = setOf("", ".", "..")
private val UNSAFE_FILENAME_REGEX = Regex("[/\\\\:*?\"<>|\\p{Cntrl}]")

@TauriPlugin
class LocalFileOpenerPlugin(private val activity: Activity) : Plugin(activity) {
    private var imeKeyboardOpen = false

    override fun load(webView: WebView) {
        super.load(webView)
        installImeInsetsHandler(webView)
    }

    private fun computeImeBottomPadding(
        view: View,
        decorView: View,
        insets: WindowInsetsCompat,
    ): Int {
        if (!insets.isVisible(WindowInsetsCompat.Type.ime())) return 0
        val imeBottom = insets.getInsets(WindowInsetsCompat.Type.ime()).bottom
        if (imeBottom <= 0) return 0
        val decorHeight = decorView.height
        if (decorHeight <= 0 || view.height <= 0) return imeBottom
        val location = IntArray(2)
        view.getLocationInWindow(location)
        val alreadyInset = (decorHeight - (location[1] + view.height)).coerceAtLeast(0)
        return (imeBottom - alreadyInset).coerceAtLeast(0)
    }

    private fun syncWebKeyboardClass(webView: WebView, isOpen: Boolean) {
        if (imeKeyboardOpen == isOpen) return
        imeKeyboardOpen = isOpen
        val flag = if (isOpen) "true" else "false"
        webView.evaluateJavascript(
            "document.documentElement.classList.toggle('blms-keyboard-open', $flag);",
            null
        )
    }

    private fun installImeInsetsHandler(webView: WebView) {
        activity.runOnUiThread {
            val window = activity.window ?: return@runOnUiThread
            @Suppress("DEPRECATION")
            window.setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE)
            val decorView = window.decorView
            val contentView = decorView.findViewById<View>(android.R.id.content)
                ?: return@runOnUiThread
            ViewCompat.setOnApplyWindowInsetsListener(contentView) { view, insets ->
                val isImeVisible = insets.isVisible(WindowInsetsCompat.Type.ime())
                val targetBottom = computeImeBottomPadding(view, decorView, insets)
                syncWebKeyboardClass(webView, isImeVisible)
                if (view.paddingBottom != targetBottom) {
                    view.setPadding(
                        view.paddingLeft,
                        view.paddingTop,
                        view.paddingRight,
                        targetBottom
                    )
                }
                if (targetBottom > 0) {
                    WindowInsetsCompat.Builder(insets)
                        .setInsets(WindowInsetsCompat.Type.ime(), Insets.NONE)
                        .setInsets(WindowInsetsCompat.Type.navigationBars(), Insets.NONE)
                        .build()
                } else {
                    insets
                }
            }
            ViewCompat.requestApplyInsets(contentView)
        }
    }

    private fun resolveMimeType(file: File, explicitMime: String?): String {
        if (!explicitMime.isNullOrBlank()) return explicitMime
        val ext = file.name.substringAfterLast('.', "").lowercase()
        val detected = if (ext.isNotEmpty()) {
            MimeTypeMap.getSingleton().getMimeTypeFromExtension(ext)
        } else {
            null
        }
        return detected ?: "*/*"
    }

    private fun sanitizeFileName(raw: String): String {
        val cleaned = raw.replace(UNSAFE_FILENAME_REGEX, "_").trim()
        return if (cleaned in INVALID_FILE_NAMES) "upload_file" else cleaned
    }

    private fun queryDisplayNameFromCursor(uri: Uri): String? {
        activity.contentResolver.query(
            uri,
            arrayOf(OpenableColumns.DISPLAY_NAME),
            null,
            null,
            null
        )?.use { cursor ->
            if (!cursor.moveToFirst()) return null
            val idx = cursor.getColumnIndex(OpenableColumns.DISPLAY_NAME)
            if (idx >= 0) return cursor.getString(idx)
        }
        return null
    }

    private fun queryContentDisplayName(uri: Uri): String {
        val queried = queryDisplayNameFromCursor(uri)
        if (!queried.isNullOrBlank()) return sanitizeFileName(queried)

        val mime = activity.contentResolver.getType(uri)
        val ext = mime?.let { MimeTypeMap.getSingleton().getExtensionFromMimeType(it) }
        val base = sanitizeFileName(uri.lastPathSegment ?: "upload_file")
        return if (ext != null && !base.contains('.')) "$base.$ext" else base
    }

    private fun prepareShareableFile(source: File): File {
        val canonical = source.canonicalPath
        val filesRoot = activity.filesDir.canonicalPath
        val cacheRoot = activity.cacheDir.canonicalPath
        if (canonical.startsWith(filesRoot) || canonical.startsWith(cacheRoot)) {
            return source
        }
        val shareDir = File(activity.cacheDir, "shared_preview").apply { mkdirs() }
        val staged = File(shareDir, source.name)
        FileInputStream(source).use { input ->
            FileOutputStream(staged).use { output -> input.copyTo(output) }
        }
        return staged
    }

    @Command
    fun openFile(invoke: Invoke) {
        try {
            val args = invoke.parseArgs(OpenFileArgs::class.java)
            val file = File(args.path)
            if (!file.exists()) {
                invoke.reject("File lokal tidak ditemukan di perangkat.")
                return
            }

            val shareable = prepareShareableFile(file)
            val authority = "${activity.packageName}.betterlms.fileprovider"
            val contentUri = FileProvider.getUriForFile(activity, authority, shareable)
            val mime = resolveMimeType(shareable, args.mimeType)

            val viewIntent = Intent(Intent.ACTION_VIEW).apply {
                setDataAndType(contentUri, mime)
                addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }

            val chooser = Intent.createChooser(viewIntent, shareable.name).apply {
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
            }
            activity.startActivity(chooser)
            invoke.resolve()
        } catch (_: ActivityNotFoundException) {
            invoke.reject("Tidak ada aplikasi di perangkat untuk membuka jenis file ini.")
        } catch (ex: Exception) {
            invoke.reject(ex.message ?: "Gagal membuka file di aplikasi lain.")
        }
    }

    @RequiresApi(Build.VERSION_CODES.Q)
    private fun saveViaMediaStore(spec: ExportSpec): String {
        val values = ContentValues().apply {
            put(MediaStore.Downloads.DISPLAY_NAME, spec.safeName)
            put(MediaStore.Downloads.MIME_TYPE, spec.mime)
            put(MediaStore.Downloads.RELATIVE_PATH, "${Environment.DIRECTORY_DOWNLOADS}/BetterLMS")
            put(MediaStore.Downloads.IS_PENDING, 1)
        }
        val resolver = activity.contentResolver
        val uri = resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values)
            ?: throw IllegalStateException("Gagal membuat entri di folder Downloads.")

        try {
            val out = resolver.openOutputStream(uri)
                ?: throw IllegalStateException("Gagal menulis file ke Downloads.")
            out.use { stream -> FileInputStream(spec.source).use { it.copyTo(stream) } }

            val doneValues = ContentValues().apply { put(MediaStore.Downloads.IS_PENDING, 0) }
            resolver.update(uri, doneValues, null, null)
        } catch (err: Exception) {
            resolver.delete(uri, null, null)
            throw err
        }
        return "Downloads/BetterLMS/${spec.safeName}"
    }

    private fun saveLegacyDownloads(spec: ExportSpec): String {
        val targetDir = File(
            activity.getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS),
            "BetterLMS"
        )
        targetDir.mkdirs()
        val dest = File(targetDir, spec.safeName)
        FileInputStream(spec.source).use { input ->
            FileOutputStream(dest).use { out -> input.copyTo(out) }
        }
        return dest.absolutePath
    }

    @Command
    fun saveToDownloads(invoke: Invoke) {
        try {
            val args = invoke.parseArgs(SaveToDownloadsArgs::class.java)
            val source = File(args.sourcePath)
            if (!source.exists()) {
                invoke.reject("File sumber tidak ditemukan.")
                return
            }

            val safeName = sanitizeFileName(args.displayName.ifBlank { source.name })
            val spec = ExportSpec(source, safeName, resolveMimeType(File(safeName), args.mimeType))
            val savedPath = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                saveViaMediaStore(spec)
            } else {
                saveLegacyDownloads(spec)
            }

            val result = JSObject()
            result.put("savedPath", savedPath)
            invoke.resolve(result)
        } catch (ex: Exception) {
            invoke.reject(ex.message ?: "Gagal menyimpan file ke Downloads.")
        }
    }

    private fun copyContentUriToStagedFile(uri: Uri, stagedFile: File) {
        val stream = activity.contentResolver.openInputStream(uri)
            ?: throw IllegalStateException("Tidak dapat membaca file yang dipilih.")
        stream.use { input ->
            FileOutputStream(stagedFile).use { output -> input.copyTo(output) }
        }
    }

    @Command
    fun stageContentUri(invoke: Invoke) {
        try {
            val args = invoke.parseArgs(StageContentUriArgs::class.java)
            val uri = Uri.parse(args.uri)
            val fileName = queryContentDisplayName(uri)
            val sessionDir = File(
                File(activity.cacheDir, "staged_uploads"),
                UUID.randomUUID().toString()
            ).apply { mkdirs() }
            val stagedFile = File(sessionDir, fileName)
            copyContentUriToStagedFile(uri, stagedFile)

            val result = JSObject()
            result.put("path", stagedFile.absolutePath)
            result.put("name", fileName)
            result.put("size", stagedFile.length())
            invoke.resolve(result)
        } catch (ex: Exception) {
            invoke.reject(ex.message ?: "Gagal membaca file dari penyimpanan Android.")
        }
    }

    @Command
    fun takePendingDeepLink(invoke: Invoke) {
        val result = JSObject()
        result.put("url", PendingDeepLinkStore.take())
        invoke.resolve(result)
    }

    private fun requestUnknownAppSourcesPermission() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
        val intent = Intent(
            Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
            Uri.parse("package:${activity.packageName}")
        ).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        activity.startActivity(intent)
    }

    @Command
    fun installApk(invoke: Invoke) {
        try {
            val args = invoke.parseArgs(InstallApkArgs::class.java)
            val file = File(args.path)
            if (!file.exists()) {
                invoke.reject("File APK pembaruan tidak ditemukan.")
                return
            }

            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O &&
                !activity.packageManager.canRequestPackageInstalls()
            ) {
                requestUnknownAppSourcesPermission()
                val result = JSObject()
                result.put("status", "permission_required")
                invoke.resolve(result)
                return
            }

            val shareable = prepareShareableFile(file)
            val authority = "${activity.packageName}.betterlms.fileprovider"
            val contentUri = FileProvider.getUriForFile(activity, authority, shareable)

            val installIntent = Intent(Intent.ACTION_VIEW).apply {
                setDataAndType(contentUri, "application/vnd.android.package-archive")
                addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            activity.startActivity(installIntent)

            val result = JSObject()
            result.put("status", "launched")
            invoke.resolve(result)
        } catch (ex: Exception) {
            invoke.reject(ex.message ?: "Gagal membuka installer APK pembaruan.")
        }
    }
}
