#include <jni.h>
#include <string>
#include <vector>
#include "llama.h"

static llama_model* g_model = nullptr;
static llama_context* g_ctx = nullptr;
static int g_ctx_size = 4096;

extern "C" {

JNIEXPORT jboolean JNICALL
Java_com_tgmind_offlineai_engine_LlamaCppBridge_initModel(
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
Java_com_tgmind_offlineai_engine_LlamaCppBridge_generateText(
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
    if (n_tokens <= 0) {
        return env->NewStringUTF("Error: Failed to tokenize prompt.");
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
Java_com_tgmind_offlineai_engine_LlamaCppBridge_releaseModel(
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
