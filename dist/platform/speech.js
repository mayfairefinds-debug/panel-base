/** Recognize a recorded original through a browser engine, never the live mic. */
export async function browserSpeech(blob, { language = 'en-US', local = true, consent = false, signal, Recognition = globalThis.SpeechRecognition || globalThis.webkitSpeechRecognition } = {}) {
  if (!Recognition) throw new Error('Browser speech recognition is unavailable');
  if (!local && !consent) throw new Error('Browser online speech needs explicit opt-in');
  const recognizer = new Recognition();
  if (local) {
    if (!('processLocally' in recognizer) || !Recognition.available || await Recognition.available({ langs: [language], processLocally: true }) !== 'available') throw new Error('No on-device browser speech language pack is available');
    recognizer.processLocally = true;
  } else if ('processLocally' in recognizer) recognizer.processLocally = false;
  if (signal?.aborted) throw new DOMException('Cancelled', 'AbortError');
  const context = new AudioContext(); let source, destination;
  try {
    const audio = await context.decodeAudioData(await blob.arrayBuffer());
    if (audio.duration > 125) throw new Error('Use recordings up to two minutes');
    destination = context.createMediaStreamDestination(); source = context.createBufferSource(); source.buffer = audio; source.connect(destination); await context.resume();
    if (signal?.aborted) throw new DOMException('Cancelled', 'AbortError');
    recognizer.lang = language; recognizer.continuous = true; recognizer.interimResults = false;
    const text = await new Promise((resolve, reject) => {
      const segments = new Map(); let started = false, settled = false;
      const start = () => { if (!started) { started = true; source.start(); } };
      const finish = (error) => { if (settled) return; settled = true; clearTimeout(timer); clearTimeout(startTimer); clearTimeout(endTimer); signal?.removeEventListener('abort', cancel); recognizer.onstart = recognizer.onresult = recognizer.onerror = recognizer.onend = null; try { recognizer.abort(); } catch {} error ? reject(error) : resolve([...segments].sort((a, b) => a[0] - b[0]).map(([, text]) => text).join(' ')); };
      const cancel = () => finish(new DOMException('Cancelled', 'AbortError'));
      const timer = setTimeout(() => finish(new Error('Speech recognition timed out; original audio is retained')), Math.ceil(audio.duration * 1000) + 15000); let startTimer, endTimer;
      signal?.addEventListener('abort', cancel, { once: true });
      recognizer.onstart = start;
      recognizer.onresult = event => { for (let i = event.resultIndex; i < event.results.length; i++) if (event.results[i].isFinal) segments.set(i, event.results[i][0].transcript); };
      recognizer.onerror = event => finish(new Error(`Browser speech: ${event.error}. Original audio is retained.`));
      recognizer.onend = () => finish();
      source.onended = () => { endTimer = setTimeout(() => { try { recognizer.stop(); } catch (error) { finish(error); } }, 300); };
      try { recognizer.start(destination.stream.getAudioTracks()[0]); startTimer = setTimeout(start, 600); } catch (error) { finish(error); }
    });
    if (!text.trim()) throw new Error('No speech was recognized. The original recording is retained.');
    return { text, provider: local ? 'Browser speech (on device)' : 'Browser speech service (may process online)' };
  } finally { if (source) source.onended = null; try { source?.stop(); } catch {} destination?.stream.getTracks().forEach(track => track.stop()); source?.disconnect(); await context.close(); }
}
