package com.tgmind.offlineai.data

import android.content.Context
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import okhttp3.OkHttpClient
import okhttp3.Request
import java.io.File
import java.io.FileOutputStream
import java.util.concurrent.TimeUnit

class ModelDownloader(private val context: Context) {
    private val client = OkHttpClient.Builder()
        .connectTimeout(30, TimeUnit.SECONDS)
        .readTimeout(120, TimeUnit.SECONDS)
        .build()

    suspend fun downloadModel(
        model: CatalogModel,
        hfToken: String?,
        onProgress: (Float) -> Unit
    ): File = withContext(Dispatchers.IO) {
        val targetFile = ModelCatalogRepository.getLocalModelFile(context, model)
        val tempFile = File(targetFile.parentFile, "${model.filename}.part")

        val requestBuilder = Request.Builder().url(model.downloadUrl)
        if (!hfToken.isNullOrBlank()) {
            requestBuilder.addHeader("Authorization", "Bearer ${hfToken.trim()}")
        }

        client.newCall(requestBuilder.build()).execute().use { response ->
            if (!response.isSuccessful) {
                error("Download failed (HTTP ${response.code}). If using Gemma 4, add your Hugging Face token.")
            }
            val body = response.body ?: error("Empty download body")
            val totalBytes = body.contentLength().coerceAtLeast(1L)
            var downloaded = 0L

            body.byteStream().use { input ->
                FileOutputStream(tempFile).use { output ->
                    val buffer = ByteArray(16 * 1024)
                    var read: Int
                    while (input.read(buffer).also { read = it } != -1) {
                        output.write(buffer, 0, read)
                        downloaded += read
                        onProgress((downloaded.toFloat() / totalBytes.toFloat()).coerceIn(0f, 1f))
                    }
                }
            }
        }

        if (targetFile.exists()) targetFile.delete()
        tempFile.renameTo(targetFile)
        return@withContext targetFile
    }
}
