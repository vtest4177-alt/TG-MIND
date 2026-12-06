package com.tgmind.offlineai.engine

import android.content.Context
import android.net.Uri
import com.google.ai.edge.litertlm.Backend
import com.google.ai.edge.litertlm.Content
import com.google.ai.edge.litertlm.Contents
import com.google.ai.edge.litertlm.Conversation
import com.google.ai.edge.litertlm.Engine
import com.google.ai.edge.litertlm.EngineConfig
import com.tgmind.offlineai.data.CatalogModel
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.io.File

class UnifiedInferenceRouter(private val context: Context) {

    var activeModel: CatalogModel? = null
        private set

    private var liteRtEngine: Engine? = null
    private var liteRtConversation: Conversation? = null
    private var llamaLoadedPath: String? = null

    private fun loadLiteRtModel(modelFile: File, supportsVision: Boolean) {
        liteRtConversation?.close()
        liteRtEngine?.close()

        val primaryConfig = EngineConfig(
            modelPath = modelFile.absolutePath,
            backend = Backend.GPU(),
            visionBackend = if (supportsVision) Backend.GPU() else null,
            cacheDir = context.cacheDir.absolutePath
        )

        val engine = try {
            Engine(primaryConfig).also { it.initialize() }
        } catch (_: Throwable) {
            val cpuConfig = EngineConfig(
                modelPath = modelFile.absolutePath,
                backend = Backend.CPU(),
                visionBackend = if (supportsVision) Backend.CPU() else null,
                cacheDir = context.cacheDir.absolutePath
            )
            Engine(cpuConfig).also { it.initialize() }
        }

        liteRtEngine = engine
        liteRtConversation = engine.createConversation()
    }

    private suspend fun runLiteRt(
        prompt: String,
        imageUri: Uri?,
        onChunk: (String) -> Unit
    ): String {
        val conversation = liteRtConversation ?: error("LiteRT model is not loaded yet.")
        val contentList = mutableListOf<Content>()
        if (imageUri != null) {
            val bytes = context.contentResolver.openInputStream(imageUri)?.use { it.readBytes() }
            if (bytes != null && bytes.isNotEmpty()) {
                contentList.add(Content.ImageBytes(bytes))
            }
        }
        contentList.add(Content.Text(prompt))
        val fullBuilder = StringBuilder()
        conversation.sendMessageStream(Contents.of(contentList)).collect { chunkMsg ->
            val piece = chunkMsg.contents.contents
                .filterIsInstance<Content.Text>()
                .joinToString("") { it.text }
            if (piece.isNotEmpty()) {
                fullBuilder.append(piece)
                val snapshot = fullBuilder.toString()
                withContext(Dispatchers.Main) {
                    onChunk(snapshot)
                }
            }
        }
        return fullBuilder.toString().ifBlank { "No response generated." }
    }

    private fun loadGgufModel(modelFile: File) {
        LlamaCppBridge.releaseModel()
        val ok = LlamaCppBridge.initModel(modelFile.absolutePath, 4096)
        if (!ok) error("Failed to initialize GGUF model at ${modelFile.name}")
        llamaLoadedPath = modelFile.absolutePath
    }

    private fun runGguf(prompt: String): String {
        if (llamaLoadedPath == null) error("GGUF model is not loaded yet.")
        return LlamaCppBridge.generateText(prompt, 512)
    }

    suspend fun loadModel(model: CatalogModel, localFile: File) = withContext(Dispatchers.IO) {
        require(localFile.exists()) { "Model file missing: ${localFile.name}" }
        when (model.engine) {
            "litert" -> loadLiteRtModel(localFile, model.supportsVision)
            "gguf" -> loadGgufModel(localFile)
            else -> error("Unsupported engine: ${model.engine}")
        }
        activeModel = model
    }

    suspend fun generate(
        prompt: String,
        imageUri: Uri? = null,
        onChunk: (String) -> Unit = {}
    ): String = withContext(Dispatchers.IO) {
        val current = activeModel ?: error("Please download and load an offline model first.")
        return@withContext when (current.engine) {
            "litert" -> runLiteRt(prompt, imageUri, onChunk)
            "gguf" -> runGguf(prompt).also { resultText ->
                withContext(Dispatchers.Main) {
                    onChunk(resultText)
                }
            }
            else -> error("Unsupported engine: ${current.engine}")
        }
    }

    fun release() {
        liteRtConversation?.close()
        liteRtEngine?.close()
        LlamaCppBridge.releaseModel()
        activeModel = null
    }
}
