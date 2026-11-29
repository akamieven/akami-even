/* ==========================================================================
   arabic-text.js — أدوات البحث النصي المشتركة (الرئيسية + صفحات العوائل)
   الهدف: أن يجد البحث «الشتاء» داخل «الشِّتاء»، أي تجاهل التشكيل والتطويل
   والمسافات الزائدة، مع بقاء النص الأصلي كما هو عند التظليل.
   ========================================================================== */

// التشكيل (الفتحة، الضمة، الكسرة، الشدة، السكون...) + الألف الخنجرية + التطويل «ـ»
const ARABIC_MARKS = /[\u064B-\u065F\u0670\u0640]/;

// تحويل النص إلى صيغة البحث: بلا تشكيل، أحرف صغيرة، مسافة واحدة بين الكلمات.
// map[i] = موضع الحرف i (في النص المحوَّل) داخل النص الأصلي، لنعرف أين نُظلّل.
function normalizeWithMap(text) {
  let plain = '';
  const map = [];
  let prevSpace = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ARABIC_MARKS.test(ch)) continue;

    if (/\s/.test(ch)) {
      if (!prevSpace) { plain += ' '; map.push(i); }
      prevSpace = true;
      continue;
    }

    prevSpace = false;
    const lower = ch.toLowerCase();
    for (let k = 0; k < lower.length; k++) { plain += lower[k]; map.push(i); }
  }
  return { plain, map };
}

// النص بصيغة البحث (للمقارنة فقط)
function normalizeArabic(text) {
  return normalizeWithMap(text).plain.trim();
}

// كل مواضع الكلمة المطلوبة داخل النص الأصلي: [{start, end}, ...]
function findAllInText(text, rawQuery) {
  const query = normalizeArabic(rawQuery);
  if (!query) return [];

  const { plain, map } = normalizeWithMap(text);
  const ranges = [];
  let index = plain.indexOf(query);

  while (index !== -1) {
    const start = map[index];
    let end = map[index + query.length - 1] + 1;
    // نُدخل تشكيل الحرف الأخير ضمن التظليل
    while (end < text.length && ARABIC_MARKS.test(text[end])) end++;
    ranges.push({ start, end });
    index = plain.indexOf(query, index + query.length);
  }
  return ranges;
}
