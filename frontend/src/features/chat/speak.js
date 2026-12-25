// Female voices by name, best first
const HINDI = [/swara/i, /kalpana/i, /google हिन्दी/i];
const ENGLISH = [/neerja/i, /heera/i, /google uk english female/i, /zira/i];

// Devanagari, or common Hindi words written in English letters
const IS_HINDI = /[\u0900-\u097F]|\b(hai|hain|aap|kya|nahi|nahin|chahiye|karu|karun|kijiye|aapka|aapke|yeh|mein|liye)\b/i;

const getVoices = () =>
  new Promise((resolve) => {
    const now = speechSynthesis.getVoices();
    if (now.length) return resolve(now);
    const done = () => resolve(speechSynthesis.getVoices());
    speechSynthesis.addEventListener('voiceschanged', done, { once: true });
    setTimeout(done, 1500);
  });

export async function speak(text) {
  const hindi = IS_HINDI.test(text);
  const lang = hindi ? 'hi-IN' : 'en-IN';
  const voices = await getVoices();
  const voice =
    (hindi ? HINDI : ENGLISH).map((re) => voices.find((v) => re.test(v.name))).find(Boolean) ||
    voices.find((v) => v.lang === lang);

  const clean = text.replace(/[*#_•]/g, '').replace(/₹\s?(\d+)/g, hindi ? '$1 rupaye' : '$1 rupees');
  const u = new SpeechSynthesisUtterance(clean);
  u.lang = voice?.lang ?? lang;
  if (voice) u.voice = voice;
  u.rate = 0.95;
  console.log('voice used:', voice?.name ?? 'browser default', u.lang);
  speechSynthesis.cancel();
  speechSynthesis.speak(u);
}