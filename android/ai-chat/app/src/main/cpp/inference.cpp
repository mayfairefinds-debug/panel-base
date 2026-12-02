#include <jni.h>
#include <llama.h>
#include <atomic>
#include <string>
#include <vector>
#include <stdexcept>
#include <memory>

namespace {
llama_model *model=nullptr;
std::atomic<bool> cancelled{false};
std::string utf8(JNIEnv *env,jstring str) {
    // Java modified UTF-8 corrupts supplementary characters; use explicit UTF-8 bytes.
    jclass cls=env->FindClass("java/lang/String");
    jmethodID get=env->GetMethodID(cls,"getBytes","(Ljava/lang/String;)[B");
    jstring charset=env->NewStringUTF("UTF-8");
    auto data=(jbyteArray)env->CallObjectMethod(str,get,charset);
    jsize size=env->GetArrayLength(data);std::string result(size,'\0');
    env->GetByteArrayRegion(data,0,size,(jbyte*)result.data());
    env->DeleteLocalRef(data);env->DeleteLocalRef(charset);env->DeleteLocalRef(cls);return result;
}
void fail(JNIEnv *env,const char *message){env->ThrowNew(env->FindClass("java/lang/IllegalStateException"),message);}
bool aborted(void *){return cancelled.load();}
}
extern "C" JNIEXPORT void JNICALL Java_site_panelbase_aichat_Inference_cancel(JNIEnv *,jclass){cancelled=true;}
extern "C" JNIEXPORT void JNICALL Java_site_panelbase_aichat_Inference_prepare(JNIEnv *,jclass){cancelled=false;}
extern "C" JNIEXPORT void JNICALL Java_site_panelbase_aichat_Inference_release(JNIEnv *,jclass){if(model){llama_model_free(model);model=nullptr;}}
extern "C" JNIEXPORT void JNICALL Java_site_panelbase_aichat_Inference_load(JNIEnv *env,jclass,jstring path){
    if(model){llama_model_free(model);model=nullptr;}
    llama_backend_init();auto params=llama_model_default_params();params.n_gpu_layers=0;params.use_mmap=true;
    params.progress_callback=[](float,void *){return !cancelled.load();};
    model=llama_model_load_from_file(utf8(env,path).c_str(),params);
    if(!model)fail(env,"Could not load GGUF. Check compatibility, available RAM and storage; try a smaller model.");
}
extern "C" JNIEXPORT jbyteArray JNICALL Java_site_panelbase_aichat_Inference_generate(JNIEnv *env,jclass,jobjectArray roles,jobjectArray contents,jint context,jint threads,jint maxTokens){
  try {
    if(!model)throw std::runtime_error("Import and select a GGUF model first");
    if(context<1024 || context>4096 || threads<1 || threads>8 || maxTokens<64 || maxTokens>512)throw std::runtime_error("Invalid inference limits");
    if(cancelled)throw std::runtime_error("Cancelled");
    int count=env->GetArrayLength(roles);
    if(count<1 || count>16 || env->GetArrayLength(contents)!=count)throw std::runtime_error("Invalid messages");
    std::vector<std::string> role(count),text(count);std::vector<llama_chat_message> messages;
    for(int i=0;i<count;i++){
      auto r=(jstring)env->GetObjectArrayElement(roles,i), t=(jstring)env->GetObjectArrayElement(contents,i);
      role[i]=utf8(env,r);text[i]=utf8(env,t);env->DeleteLocalRef(r);env->DeleteLocalRef(t);
      if(text[i].size()>32768)throw std::runtime_error("Message too large");
      messages.push_back({role[i].c_str(),text[i].c_str()});
    }
    const char *tmpl=llama_model_chat_template(model,nullptr);
    if(!tmpl)throw std::runtime_error("GGUF has no supported chat template; use an Instruct model");
    std::vector<char> prompt(65536);
    int size=llama_chat_apply_template(tmpl,messages.data(),messages.size(),true,prompt.data(),prompt.size());
    if(size<0 || size>(int)prompt.size())throw std::runtime_error("Unsupported chat template or prompt too large");
    auto vocab=llama_model_get_vocab(model);
    std::vector<llama_token> tokens(32768);
    int n=llama_tokenize(vocab,prompt.data(),size,tokens.data(),tokens.size(),true,true);
    if(n<=0 || n+maxTokens>=context)throw std::runtime_error("Context is full. Reduce message/memory size or increase context in settings.");
    auto params=llama_context_default_params();params.n_ctx=context;params.n_batch=256;params.n_ubatch=128;params.n_threads=threads;params.n_threads_batch=threads;params.abort_callback=aborted;
    std::unique_ptr<llama_context,decltype(&llama_free)> ctx(llama_init_from_model(model,params),llama_free);
    if(!ctx)throw std::runtime_error("Insufficient RAM for model context");
    std::unique_ptr<llama_sampler,decltype(&llama_sampler_free)> sampler(llama_sampler_chain_init(llama_sampler_chain_default_params()),llama_sampler_free);
    llama_sampler_chain_add(sampler.get(),llama_sampler_init_top_k(40));
    llama_sampler_chain_add(sampler.get(),llama_sampler_init_top_p(0.9f,1));
    llama_sampler_chain_add(sampler.get(),llama_sampler_init_temp(0.7f));
    llama_sampler_chain_add(sampler.get(),llama_sampler_init_dist(LLAMA_DEFAULT_SEED));
    for(int offset=0;offset<n;offset+=256){if(cancelled)throw std::runtime_error("Cancelled");auto batch=llama_batch_get_one(tokens.data()+offset,std::min(256,n-offset));if(llama_decode(ctx.get(),batch)!=0)throw std::runtime_error("Prompt decode failed or cancelled");}
    std::string output;
    for(int i=0;i<maxTokens;i++){
      if(cancelled)throw std::runtime_error("Cancelled");
      llama_token token=llama_sampler_sample(sampler.get(),ctx.get(),-1);
      if(llama_vocab_is_eog(vocab,token))break;
      std::vector<char> piece(256);int length=llama_token_to_piece(vocab,token,piece.data(),piece.size(),0,false);
      if(length<0){piece.resize(-length);length=llama_token_to_piece(vocab,token,piece.data(),piece.size(),0,false);}
      if(length<0 || output.size()+length>16000)break;
      output.append(piece.data(),length);
      auto batch=llama_batch_get_one(&token,1);if(llama_decode(ctx.get(),batch)!=0)throw std::runtime_error("Generation failed or cancelled");
    }
    auto result=env->NewByteArray(output.size());env->SetByteArrayRegion(result,0,output.size(),(const jbyte*)output.data());return result;
  }catch(const std::exception &e){fail(env,e.what());return nullptr;}
}
