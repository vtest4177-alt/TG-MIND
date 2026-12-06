package com.tgmind.offlineai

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
import com.tgmind.offlineai.data.ModelCatalogRepository
import com.tgmind.offlineai.data.ModelDownloader
import com.tgmind.offlineai.engine.UnifiedInferenceRouter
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
                EdgeGalleryApp(appTitle = "TG MIND AI", isDark = isDark)
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun EdgeGalleryApp(appTitle: String, isDark: Boolean) {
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
                    TextButton(onClick = {
                        pendingTaskScreen = null
                        currentScreen = EdgeTaskScreen.MODELS
                    }) {
                        Text("Models")
                    }
                }
            )
        }
    ) { padding ->
        when (currentScreen) {
            EdgeTaskScreen.HOME -> {
                val heroBg = if (isDark) Color(0xFF152238) else Color(0xFFE8F0FE)
                val heroLabel = if (isDark) Color(0xFFA8C7FA) else Color(0xFF0B57D0)
                val titleCol = if (isDark) Color(0xFFE6EDF3) else Color(0xFF1F2328)
                val bodyCol = if (isDark) Color(0xFFB4BEC8) else Color(0xFF444746)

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
                            colors = CardDefaults.cardColors(containerColor = heroBg)
                        ) {
                            Column(Modifier.padding(20.dp)) {
                                Text(
                                    "On-device AI Gallery",
                                    style = MaterialTheme.typography.labelMedium,
                                    color = heroLabel
                                )
                                Spacer(Modifier.height(6.dp))
                                Text(
                                    appTitle,
                                    style = MaterialTheme.typography.headlineSmall,
                                    fontWeight = FontWeight.Bold,
                                    color = titleCol
                                )
                                Spacer(Modifier.height(4.dp))
                                Text(
                                    statusText,
                                    style = MaterialTheme.typography.bodySmall,
                                    color = bodyCol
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
                            containerColor = if (isDark) Color(0xFF152238) else Color(0xFFE8F0FE),
                            accentColor = if (isDark) Color(0xFFA8C7FA) else Color(0xFF0B57D0),
                            titleColor = titleCol,
                            subtitleColor = bodyCol,
                            icon = Icons.Default.ChatBubbleOutline,
                            onClick = { openTask(EdgeTaskScreen.CHAT) }
                        )
                    }

                    item {
                        EdgeTaskCard(
                            title = "Ask Image",
                            subtitle = "Upload or snap a photo and ask visual questions offline",
                            containerColor = if (isDark) Color(0xFF231934) else Color(0xFFF3E8FD),
                            accentColor = if (isDark) Color(0xFFD7AEFB) else Color(0xFF681DA8),
                            titleColor = titleCol,
                            subtitleColor = bodyCol,
                            icon = Icons.Default.ImageSearch,
                            onClick = { openTask(EdgeTaskScreen.ASK_IMAGE) }
                        )
                    }

                    item {
                        EdgeTaskCard(
                            title = "Gauthmath AI Solver",
                            subtitle = "Step-by-step math & homework solver with photo scan",
                            containerColor = if (isDark) Color(0xFF12261B) else Color(0xFFE6F4EA),
                            accentColor = if (isDark) Color(0xFF81C995) else Color(0xFF137333),
                            titleColor = titleCol,
                            subtitleColor = bodyCol,
                            icon = Icons.Default.Calculate,
                            onClick = { openTask(EdgeTaskScreen.GAUTHMATH) }
                        )
                    }

                    item {
                        EdgeTaskCard(
                            title = "Model Manager",
                            subtitle = "Download Gemma 4 E2B IT (.litertlm) & Llama / Qwen GGUF",
                            containerColor = if (isDark) Color(0xFF292212) else Color(0xFFFEF7E0),
                            accentColor = if (isDark) Color(0xFFFDD663) else Color(0xFFB06000),
                            titleColor = titleCol,
                            subtitleColor = bodyCol,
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
                                colors = CardDefaults.cardColors(
                                    containerColor = if (isDark) Color(0xFF152238) else Color(0xFFE8F0FE)
                                )
                            ) {
                                Text(
                                    text = "Step 1: Download & Load an offline model below. You will enter your selected task automatically.",
                                    modifier = Modifier.padding(14.dp),
                                    style = MaterialTheme.typography.bodySmall,
                                    color = if (isDark) Color(0xFFA8C7FA) else Color(0xFF0B57D0)
                                )
                            }
                        }
                    }
                    item {
                        OutlinedTextField(
                            value = hfToken,
                            onValueChange = { hfToken = it },
                            label = { Text("Hugging Face Read Token (for Gemma 4)") },
                            modifier = Modifier.fillMaxWidth()
                        )
                    }
                    items(catalog) { model ->
                        val localFile = ModelCatalogRepository.getLocalModelFile(context, model)
                        var isDownloaded by remember(model.id) { mutableStateOf(localFile.exists()) }
                        val progress = downloadProgress[model.id]
                        Card(shape = RoundedCornerShape(20.dp)) {
                            Column(Modifier.padding(16.dp)) {
                                Text(model.name, fontWeight = FontWeight.SemiBold)
                                Text(
                                    "${model.format} · ${model.sizeGb} GB · ${model.minRamGb} GB RAM",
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
                                                        statusText = "Loading ${model.name} offline..."
                                                        localFile
                                                    } else {
                                                        statusText = "Downloading ${model.name}..."
                                                        downloader.downloadModel(model, hfToken) { p ->
                                                            downloadProgress = downloadProgress + (model.id to p)
                                                        }.also {
                                                            downloadProgress = downloadProgress - model.id
                                                            isDownloaded = true
                                                        }
                                                    }
                                                    router.loadModel(model, file)
                                                    activeModelName = model.name
                                                    statusText = "Loaded ${model.name} — ready offline!"
                                                    currentScreen = pendingTaskScreen ?: EdgeTaskScreen.HOME
                                                    pendingTaskScreen = null
                                                } catch (e: Exception) {
                                                    downloadProgress = downloadProgress - model.id
                                                    statusText = "Error: ${e.message}"
                                                }
                                            }
                                        }
                                    ) {
                                        Text(if (isDownloaded) "Load Offline" else "Download (${model.sizeGb} GB)")
                                    }
                                    if (isDownloaded) {
                                        OutlinedButton(
                                            onClick = {
                                                localFile.delete()
                                                isDownloaded = false
                                                statusText = "Removed ${model.name} from device storage."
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
                            "Photo ready: ${attachedImage?.lastPathSegment}",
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
                                    "Solve step-by-step like Gauthmath AI:\n1. Identify problem\n2. Show every step\n3. Final Answer\n\n$rawPrompt"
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
                                            messages[replyIndex] = UiChatMessage(false, "Error: ${e.message}")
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
    titleColor: Color,
    subtitleColor: Color,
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
                    .background(Color.White.copy(alpha = 0.25f)),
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
                    color = titleColor
                )
                Spacer(Modifier.height(2.dp))
                Text(
                    subtitle,
                    style = MaterialTheme.typography.bodySmall,
                    color = subtitleColor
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
