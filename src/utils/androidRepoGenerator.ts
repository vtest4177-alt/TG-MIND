import JSZip from 'jszip';
import { CATALOG_MODELS } from '../data/modelsCatalog';
import { AppBuildConfig, CatalogModel, GeneratedRepoFile } from '../types/studio';

function sanitizePackagePath(packageId: string): string {
  return packageId.trim().replace(/\./g, '/');
}

function generateModelsCatalogJson(selectedIds: string[]): string {
  const chosen: CatalogModel[] = CATALOG_MODELS.filter((m) =>
    selectedIds.includes(m.id)
  );
  const payload = chosen.map((m) => ({
    id: m.id,
    name: m.name,
    family: m.family,
    engine: m.engine,
    format: m.formatLabel,
    repoId: m.repoId,
    downloadUrl: m.downloadUrl,
    filename: m.filename,
    sizeGb: m.sizeGb,
    minRamGb: m.minRamGb,
    supportsVision: m.supportsVision,
    supportsMathSolver: Boolean(m.supportsMathSolver),
    requiresHfToken: m.requiresHfToken,
    description: m.summary,
  }));
  return JSON.stringify(payload, null, 2);
}

function generateGitHubWorkflow(config: AppBuildConfig): string {
  const slug =
    config.appName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'tg-mind-ai';

  const cloneLlamaStep = config.enableLlamaCpp
    ? `      - name: Fetch llama.cpp native source for GGUF engine
        run: |
          if [ ! -d "app/src/main/cpp/llama.cpp" ]; then
            git clone --depth 1 https://github.com/ggml-org/llama.cpp.git app/src/main/cpp/llama.cpp
            cd app/src/main/cpp/llama.cpp && git submodule update --init --recursive
          fi
`
    : '';

  return `name: Build Offline AI Android APK

on:
  push:
    branches: [ "main", "master" ]
  workflow_dispatch:

permissions:
  contents: write

jobs:
  build-apk:
    runs-on: ubuntu-latest

    steps:
      - name: Checkout Repository
        uses: actions/checkout@v4

      - name: Set up JDK 21 (required by LiteRT-LM)
        uses: actions/setup-java@v4
        with:
          distribution: 'temurin'
          java-version: '21'

      - name: Setup Android SDK
        uses: android-actions/setup-android@v3

      - name: Install Android NDK & CMake
        run: |
          sdkmanager "platforms;android-35" "build-tools;35.0.0" "ndk;27.0.12077973" "cmake;3.22.1"

${cloneLlamaStep}      - name: Setup Gradle
        uses: gradle/actions/setup-gradle@v4
        with:
          gradle-version: '8.10.2'

      - name: Build Debug APK
        run: gradle assembleDebug --no-daemon

      - name: Package APK Artifact
        run: |
          cp app/build/outputs/apk/debug/app-debug.apk ${slug}-offline-ai.apk

      - name: Upload APK Artifact
        uses: actions/upload-artifact@v4
        with:
          name: ${slug}-apk
          path: ${slug}-offline-ai.apk

      - name: Publish GitHub Release with APK
        uses: softprops/action-gh-release@v2
        with:
          tag_name: v\${{ github.run_number }}
          name: "${config.appName} v\${{ github.run_number }}"
          body: |
            Automated ${config.appName} Offline AI Android APK build.
            Includes ${config.enableLiteRT ? 'Google LiteRT-LM (gemma-4-E2B-it)' : ''}${config.enableLiteRT && config.enableLlamaCpp ? ' + ' : ''}${config.enableLlamaCpp ? 'llama.cpp GGUF (Llama / Qwen2.5-Math)' : ''}.
          files: ${slug}-offline-ai.apk
`;
}

function generateAppBuildGradle(config: AppBuildConfig): string {
  const liteRtDep = config.enableLiteRT
    ? `    // Google AI Edge LiteRT-LM for Gemma 4 E2B IT (.litertlm)\n    implementation("com.google.ai.edge.litertlm:litertlm-android:0.18.0")`
    : `    // LiteRT-LM disabled in generator settings`;

  const externalBuildBlock = config.enableLlamaCpp
    ? `
    externalNativeBuild {
        cmake {
            path = file("src/main/cpp/CMakeLists.txt")
            version = "3.22.1"
        }
    }`
    : '';

  const ndkBlock = config.enableLlamaCpp
    ? `
        ndk {
            abiFilters += listOf("arm64-v8a")
        }
        externalNativeBuild {
            cmake {
                cppFlags += listOf("-O3", "-std=c++17")
                arguments += listOf("-DANDROID_PLATFORM=android-26", "-DANDROID_ABI=arm64-v8a")
            }
        }`
    : '';

  return `plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
    id("org.jetbrains.kotlin.plugin.compose")
}

android {
    namespace = "${config.packageId}"
    compileSdk = 35

    defaultConfig {
        applicationId = "${config.packageId}"
        minSdk = ${config.minSdk}
        targetSdk = 35
        versionCode = 1
        versionName = "${config.versionName}"${ndkBlock}
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_11
        targetCompatibility = JavaVersion.VERSION_11
    }

    kotlinOptions {
        jvmTarget = "11"
    }

    buildFeatures {
        compose = true
    }${externalBuildBlock}

    packaging {
        resources {
            excludes += "/META-INF/{AL2.0,LGPL2.1}"
        }
    }
}

dependencies {
    implementation("androidx.core:core-ktx:1.15.0")
    implementation("androidx.activity:activity-compose:1.10.0")
    implementation(platform("androidx.compose:compose-bom:2025.02.00"))
    implementation("androidx.compose.ui:ui")
    implementation("androidx.compose.material3:material3")
    implementation("androidx.compose.material:material-icons-extended")
    implementation("org.jetbrains.kotlinx:kotlinx-coroutines-android:1.9.0")

    // Streaming Hugging Face downloads & image loading
    implementation("com.squareup.okhttp3:okhttp:4.12.0")
    implementation("io.coil-kt:coil-compose:2.7.0")

${liteRtDep}
}
`;
}

function generateInferenceRouterKotlin(config: AppBuildConfig): string {
  const pkg = config.packageId;
  const liteRtImports = config.enableLiteRT
    ? `import com.google.ai.edge.litertlm.Backend
import com.google.ai.edge.litertlm.Content
import com.google.ai.edge.litertlm.Contents
import com.google.ai.edge.litertlm.Conversation
import com.google.ai.edge.litertlm.Engine
import com.google.ai.edge.litertlm.EngineConfig`
    : '';

  const liteRtLogic = config.enableLiteRT
    ? `
    private var liteRtEngine: Engine? = null
    private var liteRtConversation: Conversation? = null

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
            // Fallback to CPU XNNPack if GPU delegate is unavailable on device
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
        conversation.sendMessageAsync(Contents.of(contentList)).collect { chunkMsg ->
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
    }`
    : `
    private fun loadLiteRtModel(modelFile: File, supportsVision: Boolean) {
        error("LiteRT engine was not enabled in this build.")
    }

    private suspend fun runLiteRt(
        prompt: String,
        imageUri: Uri?,
        onChunk: (String) -> Unit
    ): String {
        error("LiteRT engine was not enabled in this build.")
    }`;

  const llamaLogic = config.enableLlamaCpp
    ? `
    private var llamaLoadedPath: String? = null

    private fun loadGgufModel(modelFile: File) {
        LlamaCppBridge.releaseModel()
        val ok = LlamaCppBridge.initModel(modelFile.absolutePath, 4096)
        if (!ok) error("Failed to initialize GGUF model at \${modelFile.name}")
        llamaLoadedPath = modelFile.absolutePath
    }

    private fun runGguf(prompt: String): String {
        if (llamaLoadedPath == null) error("GGUF model is not loaded yet.")
        return LlamaCppBridge.generateText(prompt, 512)
    }`
    : `
    private fun loadGgufModel(modelFile: File) {
        error("llama.cpp GGUF engine was not enabled in this build.")
    }

    private fun runGguf(prompt: String): String {
        error("llama.cpp GGUF engine was not enabled in this build.")
    }`;

  return `package ${pkg}.engine

import android.content.Context
import android.net.Uri
${liteRtImports}
import ${pkg}.data.CatalogModel
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.io.File

class UnifiedInferenceRouter(private val context: Context) {

    var activeModel: CatalogModel? = null
        private set
${liteRtLogic}
${llamaLogic}

    suspend fun loadModel(model: CatalogModel, localFile: File) = withContext(Dispatchers.IO) {
        require(localFile.exists()) { "Model file missing: \${localFile.name}" }
        when (model.engine) {
            "litert" -> loadLiteRtModel(localFile, model.supportsVision)
            "gguf" -> loadGgufModel(localFile)
            else -> error("Unsupported engine: \${model.engine}")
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
            else -> error("Unsupported engine: \${current.engine}")
        }
    }

    fun release() {
        ${config.enableLiteRT ? 'liteRtConversation?.close()\n        liteRtEngine?.close()' : ''}
        ${config.enableLlamaCpp ? 'LlamaCppBridge.releaseModel()' : ''}
        activeModel = null
    }
}
`;
}

function generateLlamaBridgeKotlin(pkg: string): string {
  return `package ${pkg}.engine

object LlamaCppBridge {
    init {
        System.loadLibrary("tgmind_llama")
    }

    external fun initModel(modelPath: String, contextSize: Int): Boolean
    external fun generateText(prompt: String, maxTokens: Int): String
    external fun releaseModel()
}
`;
}

function generateLlamaCppNative(pkg: string): string {
  const jniPrefix = pkg.replace(/_/g, '_1').replace(/\./g, '_');
  return `#include <jni.h>
#include <string>
#include <vector>
#include "llama.h"

static llama_model* g_model = nullptr;
static llama_context* g_ctx = nullptr;
static int g_ctx_size = 4096;

extern "C" {

JNIEXPORT jboolean JNICALL
Java_${jniPrefix}_engine_LlamaCppBridge_initModel(
        JNIEnv* env,
        jobject /* this */,
        jstring model_path,
        jint context_size) {
    const char* path = env->GetStringUTFChars(model_path, nullptr);
    llama_backend_init();

    llama_model_params model_params = llama_model_default_params();
    g_model = llama_model_load_from_file(path, model_params);
    env->ReleaseStringUTFChars(model_path, path);

    if (!g_model) {
        return JNI_FALSE;
    }

    g_ctx_size = static_cast<int>(context_size);
    llama_context_params ctx_params = llama_context_default_params();
    ctx_params.n_ctx = static_cast<uint32_t>(g_ctx_size);
    ctx_params.n_threads = 4;
    g_ctx = llama_init_from_model(g_model, ctx_params);

    return g_ctx != nullptr ? JNI_TRUE : JNI_FALSE;
}

JNIEXPORT jstring JNICALL
Java_${jniPrefix}_engine_LlamaCppBridge_generateText(
        JNIEnv* env,
        jobject /* this */,
        jstring prompt_jstr,
        jint max_tokens) {
    if (!g_model) {
        return env->NewStringUTF("Error: GGUF model not initialized.");
    }

    if (g_ctx) {
        llama_free(g_ctx);
        g_ctx = nullptr;
    }
    llama_context_params ctx_params = llama_context_default_params();
    ctx_params.n_ctx = static_cast<uint32_t>(g_ctx_size);
    ctx_params.n_threads = 4;
    g_ctx = llama_init_from_model(g_model, ctx_params);
    if (!g_ctx) {
        return env->NewStringUTF("Error: Could not allocate llama context.");
    }

    const char* prompt_cstr = env->GetStringUTFChars(prompt_jstr, nullptr);
    std::string prompt(prompt_cstr);
    env->ReleaseStringUTFChars(prompt_jstr, prompt_cstr);

    const llama_vocab* vocab = llama_model_get_vocab(g_model);
    std::vector<llama_token> tokens(prompt.size() + 32);
    int n_tokens = llama_tokenize(
            vocab, prompt.c_str(), static_cast<int32_t>(prompt.size()),
            tokens.data(), static_cast<int32_t>(tokens.size()), true, true);
    if (n_tokens < 0) {
        tokens.resize(-n_tokens);
        n_tokens = llama_tokenize(
                vocab, prompt.c_str(), static_cast<int32_t>(prompt.size()),
                tokens.data(), static_cast<int32_t>(tokens.size()), true, true);
    }
    tokens.resize(n_tokens);

    llama_batch batch = llama_batch_get_one(tokens.data(), n_tokens);
    if (llama_decode(g_ctx, batch) != 0) {
        return env->NewStringUTF("Error: llama_decode failed on prompt.");
    }

    llama_sampler* sampler = llama_sampler_chain_init(llama_sampler_chain_default_params());
    llama_sampler_chain_add(sampler, llama_sampler_init_temp(0.7f));
    llama_sampler_chain_add(sampler, llama_sampler_init_dist(LLAMA_DEFAULT_SEED));

    std::string output;
    for (int i = 0; i < max_tokens; ++i) {
        llama_token next_id = llama_sampler_sample(sampler, g_ctx, -1);
        if (llama_vocab_is_eog(vocab, next_id)) {
            break;
        }
        char buf[128];
        int len = llama_token_to_piece(vocab, next_id, buf, sizeof(buf), 0, true);
        if (len > 0) {
            output.append(buf, len);
        }
        llama_batch next_batch = llama_batch_get_one(&next_id, 1);
        if (llama_decode(g_ctx, next_batch) != 0) {
            break;
        }
    }

    llama_sampler_free(sampler);
    return env->NewStringUTF(output.c_str());
}

JNIEXPORT void JNICALL
Java_${jniPrefix}_engine_LlamaCppBridge_releaseModel(
        JNIEnv* /* env */,
        jobject /* this */) {
    if (g_ctx) {
        llama_free(g_ctx);
        g_ctx = nullptr;
    }
    if (g_model) {
        llama_model_free(g_model);
        g_model = nullptr;
    }
    llama_backend_free();
}

}
`;
}

function generateCMakeLists(): string {
  return `cmake_minimum_required(VERSION 3.22.1)
project("tgmind_llama")

set(CMAKE_CXX_STANDARD 17)
set(CMAKE_CXX_STANDARD_REQUIRED ON)

set(LLAMA_BUILD_TESTS OFF CACHE BOOL "" FORCE)
set(LLAMA_BUILD_EXAMPLES OFF CACHE BOOL "" FORCE)
set(LLAMA_BUILD_SERVER OFF CACHE BOOL "" FORCE)
set(LLAMA_CURL OFF CACHE BOOL "" FORCE)
set(BUILD_SHARED_LIBS OFF CACHE BOOL "" FORCE)

add_subdirectory(llama.cpp)

add_library(tgmind_llama SHARED
    llama_bridge.cpp
)

target_link_libraries(tgmind_llama
    PRIVATE
    llama
    ggml
    android
    log
)
`;
}

function generateModelCatalogKotlin(pkg: string): string {
  return `package ${pkg}.data

import android.content.Context
import org.json.JSONArray
import java.io.File

data class CatalogModel(
    val id: String,
    val name: String,
    val family: String,
    val engine: String,
    val format: String,
    val repoId: String,
    val downloadUrl: String,
    val filename: String,
    val sizeGb: Double,
    val minRamGb: Int,
    val supportsVision: Boolean,
    val supportsMathSolver: Boolean,
    val requiresHfToken: Boolean,
    val description: String
)

object ModelCatalogRepository {
    fun loadCatalog(context: Context): List<CatalogModel> {
        val jsonText = context.assets.open("models_catalog.json").bufferedReader().use { it.readText() }
        val array = JSONArray(jsonText)
        val result = mutableListOf<CatalogModel>()
        for (i in 0 until array.length()) {
            val obj = array.getJSONObject(i)
            result.add(
                CatalogModel(
                    id = obj.getString("id"),
                    name = obj.getString("name"),
                    family = obj.getString("family"),
                    engine = obj.getString("engine"),
                    format = obj.getString("format"),
                    repoId = obj.getString("repoId"),
                    downloadUrl = obj.getString("downloadUrl"),
                    filename = obj.getString("filename"),
                    sizeGb = obj.getDouble("sizeGb"),
                    minRamGb = obj.getInt("minRamGb"),
                    supportsVision = obj.getBoolean("supportsVision"),
                    supportsMathSolver = obj.optBoolean("supportsMathSolver", false),
                    requiresHfToken = obj.getBoolean("requiresHfToken"),
                    description = obj.getString("description")
                )
            )
        }
        return result
    }

    fun getLocalModelFile(context: Context, model: CatalogModel): File {
        val dir = File(context.filesDir, "offline_models")
        if (!dir.exists()) dir.mkdirs()
        return File(dir, model.filename)
    }
}
`;
}

function generateModelDownloaderKotlin(pkg: string): string {
  return `package ${pkg}.data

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
        val tempFile = File(targetFile.parentFile, "\${model.filename}.part")

        val requestBuilder = Request.Builder().url(model.downloadUrl)
        if (!hfToken.isNullOrBlank()) {
            requestBuilder.addHeader("Authorization", "Bearer \${hfToken.trim()}")
        }

        client.newCall(requestBuilder.build()).execute().use { response ->
            if (!response.isSuccessful) {
                error("Download failed (HTTP \${response.code}). If using Gemma, add your Hugging Face token.")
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
`;
}

function generateMainActivityKotlin(config: AppBuildConfig): string {
  const pkg = config.packageId;
  return `package ${pkg}

import android.net.Uri
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.compose.setContent
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import coil.compose.AsyncImage
import ${pkg}.data.ModelCatalogRepository
import ${pkg}.data.ModelDownloader
import ${pkg}.engine.UnifiedInferenceRouter
import kotlinx.coroutines.launch

data class UiChatMessage(
    val isUser: Boolean,
    val text: String,
    val imageUri: Uri? = null
)

enum class EdgeTaskScreen {
    HOME, CHAT, ASK_IMAGE, GAUTHMATH, MODELS
}

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent {
            val isDark = isSystemInDarkTheme()
            val scheme = if (isDark) {
                darkColorScheme(
                    primary = Color(0xFFA8C7FA),
                    background = Color(0xFF0E1117),
                    surface = Color(0xFF161B22),
                    onPrimary = Color(0xFF062E6F),
                    onBackground = Color(0xFFE6EDF3),
                    onSurface = Color(0xFFE6EDF3)
                )
            } else {
                lightColorScheme(
                    primary = Color(0xFF0B57D0),
                    background = Color(0xFFF8FAFD),
                    surface = Color(0xFFFFFFFF),
                    onPrimary = Color.White,
                    onBackground = Color(0xFF1F2328),
                    onSurface = Color(0xFF1F2328)
                )
            }
            MaterialTheme(colorScheme = scheme) {
                EdgeGalleryApp(
                    appTitle = "${config.appName}",
                    showHfToken = ${config.enableHfTokenInput},
                    enableGauthMath = ${config.enableGauthMathMode}
                )
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun EdgeGalleryApp(appTitle: String, showHfToken: Boolean, enableGauthMath: Boolean) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val router = remember { UnifiedInferenceRouter(context) }
    val downloader = remember { ModelDownloader(context) }
    val catalog = remember { ModelCatalogRepository.loadCatalog(context) }

    var currentScreen by remember { mutableStateOf(EdgeTaskScreen.HOME) }
    var pendingTaskScreen by remember { mutableStateOf<EdgeTaskScreen?>(null) }
    var activeModelName by remember { mutableStateOf("No model loaded") }
    var statusText by remember { mutableStateOf("Step 1: Download Gemma 4 E2B IT or Llama GGUF in Model Manager first.") }
    var hfToken by remember { mutableStateOf("") }
    var downloadProgress by remember { mutableStateOf<Map<String, Float>>(emptyMap()) }

    fun openTask(target: EdgeTaskScreen) {
        if (router.activeModel == null) {
            pendingTaskScreen = target
            statusText = "Download and load an offline model first to continue."
            currentScreen = EdgeTaskScreen.MODELS
        } else {
            currentScreen = target
        }
    }

    val messages = remember { mutableStateListOf<UiChatMessage>() }
    var inputText by remember { mutableStateOf("") }
    var attachedImage by remember { mutableStateOf<Uri?>(null) }
    var isGenerating by remember { mutableStateOf(false) }

    val imagePicker = rememberLauncherForActivityResult(ActivityResultContracts.GetContent()) { uri ->
        attachedImage = uri
    }

    DisposableEffect(Unit) {
        onDispose { router.release() }
    }

    Scaffold(
        topBar = {
            TopAppBar(
                navigationIcon = {
                    if (currentScreen != EdgeTaskScreen.HOME) {
                        IconButton(onClick = {
                            pendingTaskScreen = null
                            currentScreen = EdgeTaskScreen.HOME
                        }) {
                            Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = "Back")
                        }
                    } else {
                        IconButton(onClick = { currentScreen = EdgeTaskScreen.MODELS }) {
                            Icon(Icons.Default.Menu, contentDescription = "Models")
                        }
                    }
                },
                title = {
                    Column {
                        Text(appTitle, fontWeight = FontWeight.Bold)
                        Text(
                            activeModelName,
                            style = MaterialTheme.typography.labelSmall,
                            color = MaterialTheme.colorScheme.primary
                        )
                    }
                },
                actions = {
                    TextButton(onClick = { currentScreen = EdgeTaskScreen.MODELS }) {
                        Text("Models")
                    }
                }
            )
        }
    ) { padding ->
        when (currentScreen) {
            EdgeTaskScreen.HOME -> {
                LazyColumn(
                    modifier = Modifier
                        .fillMaxSize()
                        .padding(padding)
                        .padding(horizontal = 16.dp),
                    verticalArrangement = Arrangement.spacedBy(14.dp),
                    contentPadding = PaddingValues(vertical = 16.dp)
                ) {
                    item {
                        Card(
                            shape = RoundedCornerShape(24.dp),
                            colors = CardDefaults.cardColors(containerColor = Color(0xFFE8F0FE))
                        ) {
                            Column(Modifier.padding(20.dp)) {
                                Text(
                                    "On-device AI Gallery",
                                    style = MaterialTheme.typography.labelMedium,
                                    color = Color(0xFF0B57D0)
                                )
                                Spacer(Modifier.height(6.dp))
                                Text(
                                    appTitle,
                                    style = MaterialTheme.typography.headlineSmall,
                                    fontWeight = FontWeight.Bold,
                                    color = Color(0xFF1F2328)
                                )
                                Spacer(Modifier.height(4.dp))
                                Text(
                                    statusText,
                                    style = MaterialTheme.typography.bodySmall,
                                    color = Color(0xFF444746)
                                )
                            }
                        }
                    }

                    item {
                        Text(
                            "Explore use cases",
                            style = MaterialTheme.typography.titleMedium,
                            fontWeight = FontWeight.SemiBold
                        )
                    }

                    item {
                        EdgeTaskCard(
                            title = "AI Chat",
                            subtitle = "Multi-turn offline conversation with Gemma 4 & Llama",
                            containerColor = Color(0xFFE8F0FE),
                            accentColor = Color(0xFF0B57D0),
                            icon = Icons.Default.ChatBubbleOutline,
                            onClick = { openTask(EdgeTaskScreen.CHAT) }
                        )
                    }

                    item {
                        EdgeTaskCard(
                            title = "Ask Image",
                            subtitle = "Upload or snap a photo and ask visual questions offline",
                            containerColor = Color(0xFFF3E8FD),
                            accentColor = Color(0xFF681DA8),
                            icon = Icons.Default.ImageSearch,
                            onClick = { openTask(EdgeTaskScreen.ASK_IMAGE) }
                        )
                    }

                    if (enableGauthMath) {
                        item {
                            EdgeTaskCard(
                                title = "Gauthmath AI Solver",
                                subtitle = "Step-by-step math & homework solver with photo scan",
                                containerColor = Color(0xFFE6F4EA),
                                accentColor = Color(0xFF137333),
                                icon = Icons.Default.Calculate,
                                onClick = { openTask(EdgeTaskScreen.GAUTHMATH) }
                            )
                        }
                    }

                    item {
                        EdgeTaskCard(
                            title = "Model Manager",
                            subtitle = "Download Gemma 4 E2B IT (.litertlm) & Llama / Qwen GGUF",
                            containerColor = Color(0xFFFEF7E0),
                            accentColor = Color(0xFFB06000),
                            icon = Icons.Default.DownloadForOffline,
                            onClick = {
                                pendingTaskScreen = null
                                currentScreen = EdgeTaskScreen.MODELS
                            }
                        )
                    }
                }
            }

            EdgeTaskScreen.MODELS -> {
                LazyColumn(
                    modifier = Modifier
                        .fillMaxSize()
                        .padding(padding)
                        .padding(16.dp),
                    verticalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    if (pendingTaskScreen != null) {
                        item {
                            Card(
                                shape = RoundedCornerShape(18.dp),
                                colors = CardDefaults.cardColors(containerColor = Color(0xFFE8F0FE))
                            ) {
                                Text(
                                    text = "Step 1: Download & Load an offline model below. You will enter your selected task automatically.",
                                    modifier = Modifier.padding(14.dp),
                                    style = MaterialTheme.typography.bodySmall,
                                    color = Color(0xFF0B57D0)
                                )
                            }
                        }
                    }
                    if (showHfToken) {
                        item {
                            OutlinedTextField(
                                value = hfToken,
                                onValueChange = { hfToken = it },
                                label = { Text("Hugging Face Read Token (for Gemma 4)") },
                                modifier = Modifier.fillMaxWidth()
                            )
                        }
                    }
                    items(catalog) { model ->
                        val localFile = ModelCatalogRepository.getLocalModelFile(context, model)
                        var isDownloaded by remember(model.id) { mutableStateOf(localFile.exists()) }
                        val progress = downloadProgress[model.id]
                        Card(shape = RoundedCornerShape(20.dp)) {
                            Column(Modifier.padding(16.dp)) {
                                Text(model.name, fontWeight = FontWeight.SemiBold)
                                Text(
                                    "\${model.format} · \${model.sizeGb} GB · \${model.minRamGb} GB RAM",
                                    style = MaterialTheme.typography.labelSmall
                                )
                                Spacer(Modifier.height(6.dp))
                                Text(model.description, style = MaterialTheme.typography.bodySmall)
                                if (progress != null) {
                                    Spacer(Modifier.height(8.dp))
                                    LinearProgressIndicator(
                                        progress = { progress },
                                        modifier = Modifier.fillMaxWidth()
                                    )
                                }
                                Spacer(Modifier.height(10.dp))
                                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                    Button(
                                        onClick = {
                                            scope.launch {
                                                try {
                                                    val file = if (localFile.exists()) {
                                                        statusText = "Loading \${model.name} offline..."
                                                        localFile
                                                    } else {
                                                        statusText = "Downloading \${model.name}..."
                                                        downloader.downloadModel(model, hfToken) { p ->
                                                            downloadProgress = downloadProgress + (model.id to p)
                                                        }.also {
                                                            downloadProgress = downloadProgress - model.id
                                                            isDownloaded = true
                                                        }
                                                    }
                                                    router.loadModel(model, file)
                                                    activeModelName = model.name
                                                    statusText = "Loaded \${model.name} — ready offline!"
                                                    currentScreen = pendingTaskScreen ?: EdgeTaskScreen.HOME
                                                    pendingTaskScreen = null
                                                } catch (e: Exception) {
                                                    downloadProgress = downloadProgress - model.id
                                                    statusText = "Error: \${e.message}"
                                                }
                                            }
                                        }
                                    ) {
                                        Text(if (isDownloaded) "Load Offline" else "Download (\${model.sizeGb} GB)")
                                    }
                                    if (isDownloaded) {
                                        OutlinedButton(
                                            onClick = {
                                                localFile.delete()
                                                isDownloaded = false
                                                statusText = "Removed \${model.name} from device storage."
                                            }
                                        ) {
                                            Text("Delete")
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            }

            else -> {
                val isMath = currentScreen == EdgeTaskScreen.GAUTHMATH
                val isVision = currentScreen == EdgeTaskScreen.ASK_IMAGE || isMath
                Column(
                    modifier = Modifier
                        .fillMaxSize()
                        .padding(padding)
                        .imePadding()
                        .padding(12.dp)
                ) {
                    LazyColumn(
                        modifier = Modifier.weight(1f),
                        verticalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        items(messages) { msg ->
                            Card(
                                shape = RoundedCornerShape(18.dp),
                                colors = CardDefaults.cardColors(
                                    containerColor = if (msg.isUser) {
                                        MaterialTheme.colorScheme.primary.copy(alpha = 0.14f)
                                    } else {
                                        MaterialTheme.colorScheme.surface
                                    }
                                )
                            ) {
                                Column(Modifier.padding(12.dp)) {
                                    if (msg.imageUri != null) {
                                        AsyncImage(
                                            model = msg.imageUri,
                                            contentDescription = "Attached photo",
                                            modifier = Modifier.height(150.dp).fillMaxWidth()
                                        )
                                        Spacer(Modifier.height(6.dp))
                                    }
                                    Text(msg.text)
                                }
                            }
                        }
                    }

                    if (attachedImage != null) {
                        Text(
                            "Photo ready: \${attachedImage?.lastPathSegment}",
                            style = MaterialTheme.typography.labelSmall,
                            color = MaterialTheme.colorScheme.primary
                        )
                    }

                    if (isMath) {
                        Row(
                            horizontalArrangement = Arrangement.spacedBy(4.dp),
                            modifier = Modifier.fillMaxWidth().padding(top = 6.dp)
                        ) {
                            listOf("√", "x²", "π", "∫", "÷", "=").forEach { sym ->
                                TextButton(
                                    onClick = { inputText += sym },
                                    contentPadding = PaddingValues(horizontal = 8.dp, vertical = 2.dp)
                                ) {
                                    Text(sym)
                                }
                            }
                        }
                    }

                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        modifier = Modifier.fillMaxWidth().padding(top = 8.dp)
                    ) {
                        if (isVision) {
                            IconButton(onClick = { imagePicker.launch("image/*") }) {
                                Icon(Icons.Default.AddPhotoAlternate, contentDescription = "Attach photo")
                            }
                        }
                        OutlinedTextField(
                            value = inputText,
                            onValueChange = { inputText = it },
                            placeholder = {
                                Text(
                                    when (currentScreen) {
                                        EdgeTaskScreen.GAUTHMATH -> "Type equation or attach math photo..."
                                        EdgeTaskScreen.ASK_IMAGE -> "Ask about your photo..."
                                        else -> "Ask offline AI..."
                                    }
                                )
                            },
                            modifier = Modifier.weight(1f)
                        )
                        IconButton(
                            enabled = !isGenerating && inputText.isNotBlank(),
                            onClick = {
                                val rawPrompt = inputText.trim()
                                val finalPrompt = if (isMath) {
                                    "Solve step-by-step like Gauthmath AI:\\n1. Identify problem\\n2. Show every step\\n3. Final Answer\\n\\n\$rawPrompt"
                                } else {
                                    rawPrompt
                                }
                                val img = attachedImage
                                messages.add(UiChatMessage(true, rawPrompt, img))
                                val replyIndex = messages.size
                                messages.add(UiChatMessage(false, "Thinking locally..."))
                                inputText = ""
                                attachedImage = null
                                isGenerating = true
                                scope.launch {
                                    try {
                                        val reply = router.generate(finalPrompt, img) { partial ->
                                            if (replyIndex < messages.size) {
                                                messages[replyIndex] = UiChatMessage(false, partial)
                                            }
                                        }
                                        if (replyIndex < messages.size) {
                                            messages[replyIndex] = UiChatMessage(false, reply)
                                        }
                                    } catch (e: Exception) {
                                        if (replyIndex < messages.size) {
                                            messages[replyIndex] = UiChatMessage(false, "Error: \${e.message}")
                                        }
                                    } finally {
                                        isGenerating = false
                                    }
                                }
                            }
                        ) {
                            Icon(Icons.Default.Send, contentDescription = "Send")
                        }
                    }
                }
            }
        }
    }
}

@Composable
fun EdgeTaskCard(
    title: String,
    subtitle: String,
    containerColor: Color,
    accentColor: Color,
    icon: ImageVector,
    onClick: () -> Unit
) {
    Card(
        shape = RoundedCornerShape(24.dp),
        colors = CardDefaults.cardColors(containerColor = containerColor),
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(24.dp))
            .clickable(onClick = onClick)
    ) {
        Row(
            modifier = Modifier.padding(18.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Box(
                modifier = Modifier
                    .size(48.dp)
                    .clip(RoundedCornerShape(16.dp))
                    .background(Color.White.copy(alpha = 0.75f)),
                contentAlignment = Alignment.Center
            ) {
                Icon(icon, contentDescription = title, tint = accentColor)
            }
            Spacer(Modifier.width(16.dp))
            Column(modifier = Modifier.weight(1f)) {
                Text(
                    title,
                    style = MaterialTheme.typography.titleMedium,
                    fontWeight = FontWeight.SemiBold,
                    color = Color(0xFF1F2328)
                )
                Spacer(Modifier.height(2.dp))
                Text(
                    subtitle,
                    style = MaterialTheme.typography.bodySmall,
                    color = Color(0xFF444746)
                )
            }
            Icon(
                Icons.Default.ChevronRight,
                contentDescription = null,
                tint = accentColor
            )
        }
    }
}
`;
}

export function generateAndroidRepoFiles(config: AppBuildConfig): GeneratedRepoFile[] {
  const pkgPath = sanitizePackagePath(config.packageId);

  const files: GeneratedRepoFile[] = [
    {
      path: '.github/workflows/build-apk.yml',
      language: 'yaml',
      content: generateGitHubWorkflow(config),
    },
    {
      path: 'settings.gradle.kts',
      language: 'gradle',
      content: `pluginManagement {
    repositories {
        google()
        mavenCentral()
        gradlePluginPortal()
    }
}
dependencyResolutionManagement {
    repositoriesMode.set(RepositoriesMode.FAIL_ON_PROJECT_REPOS)
    repositories {
        google()
        mavenCentral()
    }
}
rootProject.name = "${config.appName.replace(/"/g, '')}"
include(":app")
`,
    },
    {
      path: 'build.gradle.kts',
      language: 'gradle',
      content: `plugins {
    id("com.android.application") version "8.7.3" apply false
    id("org.jetbrains.kotlin.android") version "2.2.20" apply false
    id("org.jetbrains.kotlin.plugin.compose") version "2.2.20" apply false
}
`,
    },
    {
      path: 'gradle.properties',
      language: 'gradle',
      content: `org.gradle.jvmargs=-Xmx3072m -Dfile.encoding=UTF-8
android.useAndroidX=true
kotlin.code.style=official
android.nonTransitiveRClass=true
`,
    },
    {
      path: 'app/build.gradle.kts',
      language: 'gradle',
      content: generateAppBuildGradle(config),
    },
    {
      path: 'app/proguard-rules.pro',
      language: 'gradle',
      content: `# Keep LiteRT-LM and JNI bridge symbols\n-keep class ${config.packageId}.engine.** { *; }\n`,
    },
    {
      path: 'app/src/main/AndroidManifest.xml',
      language: 'xml',
      content: `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android">

    <uses-permission android:name="android.permission.INTERNET" />
    ${config.enableVisionCamera ? '<uses-permission android:name="android.permission.READ_MEDIA_IMAGES" />\n    <uses-permission android:name="android.permission.CAMERA" />' : ''}

    <application
        android:allowBackup="true"
        android:icon="@drawable/ic_launcher"
        android:label="${config.appName}"
        android:supportsRtl="true"
        android:largeHeap="true"
        android:theme="@android:style/Theme.Material.NoActionBar">
        <uses-native-library android:name="libvndksupport.so" android:required="false" />
        <uses-native-library android:name="libOpenCL.so" android:required="false" />
        <activity
            android:name=".MainActivity"
            android:exported="true"
            android:windowSoftInputMode="adjustResize">
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>
        </activity>
    </application>
</manifest>
`,
    },
    {
      path: 'app/src/main/res/drawable/ic_launcher.xml',
      language: 'xml',
      content: `<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="108dp"
    android:height="108dp"
    android:viewportWidth="108"
    android:viewportHeight="108">
    <path
        android:fillColor="#0B57D0"
        android:pathData="M0,0h108v108h-108z" />
    <path
        android:fillColor="#FFFFFF"
        android:pathData="M54,22L63,45L86,54L63,63L54,86L45,63L22,54L45,45Z" />
</vector>
`,
    },
    {
      path: 'app/src/main/assets/models_catalog.json',
      language: 'json',
      content: generateModelsCatalogJson(config.selectedModelIds),
    },
    {
      path: `app/src/main/java/${pkgPath}/data/ModelCatalog.kt`,
      language: 'kotlin',
      content: generateModelCatalogKotlin(config.packageId),
    },
    {
      path: `app/src/main/java/${pkgPath}/data/ModelDownloader.kt`,
      language: 'kotlin',
      content: generateModelDownloaderKotlin(config.packageId),
    },
    {
      path: `app/src/main/java/${pkgPath}/engine/UnifiedInferenceRouter.kt`,
      language: 'kotlin',
      content: generateInferenceRouterKotlin(config),
    },
    {
      path: `app/src/main/java/${pkgPath}/MainActivity.kt`,
      language: 'kotlin',
      content: generateMainActivityKotlin(config),
    },
    {
      path: 'README.md',
      language: 'markdown',
      content: `# ${config.appName} — Offline AI Android APK (Edge Gallery Edition)

Generated with **TG MIND AI**.

## Included Engines & Modes
- **LiteRT-LM (Google AI Edge)**: ${config.enableLiteRT ? 'Enabled (`gemma-4-E2B-it` .litertlm via Engine/Conversation API)' : 'Disabled'}
- **llama.cpp JNI (ARM64)**: ${config.enableLlamaCpp ? 'Enabled (Llama / Qwen2.5-Math / Ollama GGUF)' : 'Disabled'}
- **Edge Gallery Home UI**: AI Chat, Ask Image, Gauthmath AI Solver, and Model Manager
- **Multimodal Image Input**: ${config.enableVisionCamera ? 'Enabled' : 'Disabled'}

## Automatic GitHub APK Build
1. Upload all files in this repository to a new GitHub repository.
2. Open the **Actions** tab on GitHub — \`Build Offline AI Android APK\` runs with JDK 21 automatically.
3. Download your compiled \`.apk\` from **Actions -> Artifacts** or the **Releases** tab.
`,
    },
  ];

  if (config.enableLlamaCpp) {
    files.push(
      {
        path: `app/src/main/java/${pkgPath}/engine/LlamaCppBridge.kt`,
        language: 'kotlin',
        content: generateLlamaBridgeKotlin(config.packageId),
      },
      {
        path: 'app/src/main/cpp/CMakeLists.txt',
        language: 'cmake',
        content: generateCMakeLists(),
      },
      {
        path: 'app/src/main/cpp/llama_bridge.cpp',
        language: 'cpp',
        content: generateLlamaCppNative(config.packageId),
      }
    );
  }

  return files;
}

export async function exportAndroidRepoZip(config: AppBuildConfig): Promise<string> {
  const zip = new JSZip();
  const files = generateAndroidRepoFiles(config);

  for (const file of files) {
    zip.file(file.path, file.content);
  }

  const blob = await zip.generateAsync({ type: 'blob' });
  const slug =
    config.appName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'tg-mind-ai';
  const filename = `${slug}-android-apk-repo.zip`;

  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);

  return filename;
}
