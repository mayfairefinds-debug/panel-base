# AI Chat Builder for Android

Personal, text-based offline conversation in ordinary Panel-Base panels. No account,
server, root, tools, shell or network permission. Weights are imported separately.
This is a debug candidate for owner testing, not a device-certified release.

Install the supplied `panel-ai-chat-0.1.0-arm64-debug.apk` on Android 9+ ARM64:

1. Copy/download the APK to the phone, open it in Files, and allow that file app
   to install unknown apps when Android asks. Tap Install, then Open.
2. Download [Qwen2.5 1.5B Instruct Q4_K_M](https://huggingface.co/Qwen/Qwen2.5-1.5B-Instruct-GGUF/resolve/91cad51170dc346986eccefdc2dd33a9da36ead9/qwen2.5-1.5b-instruct-q4_k_m.gguf)
   using the phone browser (about 1.12 GB; Apache-2.0). Allow space for the download
   and its private imported copy. Model quality and RAM fit on the Moto are unmeasured.
3. Open **Model & settings → Import GGUF file**, choose the download, and wait.
   Import selects it automatically. The first reply loads the model into RAM.
4. Open **Chat**, type and tap Send. Enter sends; Shift+Enter adds a line.
   Enable airplane mode to test offline behavior. Cancel stops generation/reflection.
   Text is inert. No voice recognition is bundled.
5. **Understanding & self** uses existing Notes. Apply text, then **Save memory**.
   Owner edits lock that note against automatic rewriting, including after revert.
   Other guesses remain fallible. **Reflection** shows evidence IDs and failures;
   **History** retains every committed turn, including unanswered user turns.
6. **Backup → Export backup** saves memory, history, revisions, drafts and settings.
   Model weights are excluded. Restore validates and asks before replacing memory.

If memory is insufficient, import a smaller supported Instruct GGUF, reduce context
to 1024 and reply tokens to 128. Models without a supported embedded chat template
produce an explicit error. Qwen3 is not certified against this pinned engine.
Generated JSON reflection may be rejected; the response and old memory remain.

Updates: install a newer APK with the same application ID and signing key over the
existing app. **Do not uninstall or clear app storage**; that deletes private memory
and weights. Export first. Model selection/import does not replace conversation data.
ADB is optional: `adb install -r panel-ai-chat-0.1.0-arm64-debug.apk`.

## Build from a clean checkout

Install JDK 17, Node 22+, Git, Gradle **8.9** and Android command-line tools. Set
`JAVA_HOME`, `ANDROID_HOME` and put Gradle/Java/SDK tools on PATH. Then:

```bash
sdkmanager --licenses
sdkmanager 'platforms;android-35' 'build-tools;35.0.0' 'ndk;27.2.12479018' 'cmake;3.22.1'
git init android/ai-chat/vendor/llama.cpp
git -C android/ai-chat/vendor/llama.cpp remote add origin https://github.com/ggml-org/llama.cpp.git
git -C android/ai-chat/vendor/llama.cpp fetch --depth 1 origin 74d4f5b041ad837153b0e90fc864b8290e01d8d5
git -C android/ai-chat/vendor/llama.cpp checkout --detach FETCH_HEAD
node scripts/build-ai-chat.mjs
```

Output: `android/ai-chat/app/build/outputs/apk/debug/app-debug.apk`.
The script verifies the exact dependency revision and packages original kit bytes;
Gradle preBuild runs the asset copy too. `AIC_GRADLE=/path/to/gradle` selects Gradle.
First build requires dependency downloads; installed app inference has no network.
Tool pins: AGP 8.7.3, compile/target SDK 35, minimum 28, NDK 27.2.12479018, CMake
3.22.1, llama.cpp b5046 exact commit above, CPU arm64-v8a, four threads by default.
16 KiB flexible-page linking is enabled. Native dependency and libc++ notices ship
inside APK assets. The generated source manifest records Git HEAD and asset hashes;
build only from a clean committed source for exact provenance.

Preserve the generated `~/.android/debug.keystore` privately for updates. Set
`AIC_KEYSTORE=/absolute/path/debug.keystore` to reuse it on another build machine
(standard Android debug alias/password). This identity is for personal debug builds;
never commit or publish the key. Rebuilding is reproducible from these pins, but APK
bytes/signature timestamps are not asserted bit-identical across machines.

## Verification

```bash
node --test --test-isolation=none tests/ai-chat.test.mjs
npm run check
npm test
python3 -m http.server 4189 --bind 127.0.0.1 --directory dist
# in another terminal; labelled deterministic inference, isolated Chrome profile:
node scripts/ai-chat-browser-check.mjs
npm run verify:package
```

The new entry remains subject to independent architecture admission. Do not change
the baseline to silence it. Device acceptance is separate: real offline replies,
correction/reflection, background/cancel, force-stop/reopen, backup/restore, model
swap and same-signature APK update. Receipts are in `docs/reviews/aic/`.

`tests/site/panelbase/aichat/NativeSmoke.java` can execute the same JNI implementation
on Linux against a real GGUF when linked to a host build of the pinned llama.cpp.
That checks native API/generation, and cannot establish Android ABI/device behavior.
