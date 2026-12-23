# Peripheral layer

Inherits [PANELBASE.md](../PANELBASE.md) and [LAYERED-KIT.md](LAYERED-KIT.md). The specialized behavior below applies to this capability, not to every host or composition.

The trigger is a user's explicit capture action. The expected result is an owned stream or an immutable original; permission denial, missing hardware and unsupported recognition remain visible. No input opens when a page, gallery card or widget is merely mounted. The PERF Step 2a candidate defers the Music studio catalog example module and device enumeration until its explicit Open Music studio example action; connecting audio or MIDI still requires its existing separate user action. This changes no device permission contract.

## Owners and APIs

| Source | Contract |
|---|---|
| `core/ink.js` | `normalizeInk({width,height,strokes})`: copies/freezes stable logical coordinates; point `{x,y,p,t}` is position, pressure 0–1, elapsed milliseconds; stroke has pointer kind. Limits: 4096px dimensions, 24,000 points. |
| `atoms/ink.js` | `<base-ink-pad>`: `.value`, `.undo()`, `.redo()`, `.clear()`; `ink-change` bubbles/composes a copied drawing. Pen, tablet, mouse and touch share Pointer Events. Pressure is retained when available. Canvas painting is frame-batched; SVG previews are separate. |
| `atoms/peripherals.js` | `devicePicker({kind,devices,value,onChange,onRefresh})` → node with `.update(devices)`. `captureStatus()` → node with `.update({state,detail})`. Neither requests devices. |
| `platform/peripherals.js` | `MediaCapture({mediaDevices,Recorder})`: `devices()`, `open('audio'|'video',deviceId)`, `record(deviceId,options)`, `stopRecording()`, `cancel()`, `dispose()`, `.stream`. `cameraFrame(video)` captures JPEG; `audioWAV(blob)` creates a derivative mono 16kHz PCM stream for ASR. |
| `platform/recognition.js` | `recognitionCapabilities({signal})`, `recognizeInput({kind,source,blob,language,mode,endpoint,consent,signal})` → `{text,provider,alternatives}`. No transcript is fabricated on failure. |
| `platform/speech.js` | Recorded-audio browser recognition. Local processing requires explicit local API support and an installed pack. Online processing requires opt-in. Audio goes to a MediaStream destination, not speakers. |
| `server/recognition.mjs` | Localhost validation, origin/host checks, size/time/concurrency limits and fixed native-worker invocation. |
| `server/windows-recognition.ps1` | Original Windows Ink and SAPI adapters, using installed OS recognizers. Code and data travel separately; no user command or path is evaluated. |

The ink pad is not a universal USB driver. A drawing tablet must expose pen or mouse events through its installed driver/browser. No USB/HID access is requested. Pointer cancellation keeps the collected draft stroke; clear/undo affect the draft only. Captured notebook originals are separate immutable copies.

Capability discovery on mount does not construct a browser speech recognizer or call its native `available()` method. `browserAudioUnchecked` distinguishes an untested browser speech API from an unavailable engine; the UI says "not checked (checked on conversion)" until an explicit conversion evaluates the engine. Local bridge capabilities may still be read. This prevents a reproduced Chromium 158/Linux process crash during automatic native speech probing. It does not claim that explicit conversion works on that affected engine.

## Capture lifecycle

1. A user clicks Start/Record. The adapter requests only the required kind and selected device.
2. A visible status reports permission pending, recording or camera preview. Device labels may remain hidden until permission is granted.
3. Final audio is assembled only after MediaRecorder's final `dataavailable`/`stop` events. The original compressed Blob is retained; PCM for ASR is a derivative.
4. Stop or cancellation releases every track. A late permission result after cancellation is immediately stopped.
5. Notes stops a camera when leaving its tab and keeps a recording when leaving Voice. Closing the panel stops inputs and keeps completed audio; minimization may keep an explicitly started recording active, with a live summary indicator. Removing a widget requires its asynchronous disposer. The input lab stops devices when hidden/closed.

Recording is limited to two minutes per clip. Camera frames are capped at 1920px width; an original photo means that captured JPEG, not a raw sensor recording. Imported files preserve their original bytes. The lightweight notebook limits attachments to 32MB each / 64MB per notebook.

## Device-only default and recognition availability

The local path never silently switches online. Browser on-device speech requires `processLocally` and an available language pack; it does not automatically install a pack. Windows Ink is used through the loopback bridge on Windows when browser handwriting is unavailable. Windows speech uses an installed accessible recognizer. Other hosts require their own local adapter or supported browser recognizer.

On this machine Windows Ink recognized a synthetic H. Windows enumerates a speech recognizer but refuses to open it (access denied); Edge reports no local speech pack. That environment limit is reported, not labeled as working dictation. The application still keeps audio and supports later retry/manual transcription/explicit online conversion. No OS privacy setting is altered by this project.

The bridge currently supports installed English US/Canada handwriting and installed SAPI speech languages. Camera images remain originals; local OCR is not implemented. A configured OCR provider can convert them after opt-in.

## Optional online provider contract

The user chooses Online, reviews the destination, and checks a one-conversion opt-in. The opt-in resets after a conversion attempt. A blank endpoint selects the browser's speech service for audio; that service may process audio remotely. Ink/photos require a configured HTTPS server endpoint. No API key belongs in the browser.

The widget sends one original, never the whole notebook. It omits browser credentials/referrer and accepts an AbortSignal. The server must support CORS for the application origin when cross-origin.

```json
{
  "kind": "ink",
  "language": "en-US",
  "ink": { "width": 1000, "height": 360, "strokes": [] }
}
```

Audio/images use `{kind,language,mime,base64}` instead of `ink`. The response is `{ "text": "recognized words", "provider": "Your recognizer" }`; a non-2xx JSON `{error}` is surfaced. A secure backend owns credentials, retention and authorization. The adapter is provider-neutral; this repository does not pretend to supply a cloud recognition account.

## Local bridge boundary

`npm start` serves the UI and `/api/local-recognition` on loopback. Deploying only static assets does not deploy Windows recognition. The API accepts exact loopback hosts, rejects cross-site origins, requires same-origin JSON POST, caps bodies at 12MB, validates ink/WAV data, allows two concurrent native workers, and kills workers after 60 seconds. It never spawns a shell with interpolated input. It does not change Windows execution policy. Its fixed project script is passed as command code; JSON travels only over stdin.

## Verification and references

Pure tests exercise immutable originals, revision/output lineage, copied ink, backup bytes, permission races, final audio chunks, online consent and native input validation. Browser checks use synthetic media and isolated IndexedDB, never a physical device. Real permission/device quality remains a user check in `/peripherals.html`.

API contracts were checked against [MDN MediaRecorder](https://developer.mozilla.org/en-US/docs/Web/API/MediaRecorder), [MDN local speech](https://developer.mozilla.org/en-US/docs/Web/API/SpeechRecognition/processLocally), [Chrome handwriting](https://developer.chrome.com/docs/web-platform/handwriting-recognition) and [Microsoft Ink recognition](https://learn.microsoft.com/en-us/uwp/api/windows.ui.input.inking.inkrecognizercontainer.recognizeasync). Implementation code is original.
