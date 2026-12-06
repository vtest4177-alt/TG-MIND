package com.tgmind.offlineai.engine

object LlamaCppBridge {
    init {
        System.loadLibrary("tgmind_llama")
    }

    external fun initModel(modelPath: String, contextSize: Int): Boolean
    external fun generateText(prompt: String, maxTokens: Int): String
    external fun releaseModel()
}
