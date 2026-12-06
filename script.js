/* ==========================================================================
   script.js — الكود المشترك لجميع صفحات العوائل
   (ستارك، لانستر، تارجارين، باراثيون، چرايچوي، مارتل، تايريل، آرن، أخرى)
   تُضاف الصفحة بثلاثة أسطر في آخرها (الترتيب مهم):
       <script src="arabic-text.js"></script>
       <script src="family-data.js"></script>
       <script src="script.js"></script>

   الاقتباسات نفسها في ملفات مجلد data (مثل data/stark.txt)
   ========================================================================== */

/* ---------- الإعدادات (يمكنك تغيير الرقمين) ---------- */
const INITIAL_VISIBLE = 3; // عدد الاقتباسات الظاهرة أولاً لكل شخصية
const STEP = 3;            // عدد الاقتباسات التي تظهر مع كل ضغطة على «عرض المزيد»

// نبدأ تحميل ملف اقتباسات هذه الصفحة فوراً ليكون جاهزاً عند اكتمال الصفحة
const pageContainer = document.querySelector('[data-family]');
const pageDataPromise = pageContainer ? loadFamily(pageContainer.dataset.family) : null;
if (pageDataPromise) pageDataPromise.catch(() => {}); // الخطأ يُعالج لاحقاً عند العرض


/* ==========================================================================
   1) القائمة الجانبية
   ========================================================================== */

fetch('sidebar.html?v=20261206')
  .then(response => response.text())
  .then(data => {
    document.getElementById('sidebar-container').innerHTML = data;

    // حقن اسم العائلة وشعارها في عنوان القائمة
    const familyNameSpan = document.getElementById('family-name');
    const familyLogoDiv = document.getElementById('family-logo');
    const sidebarTitle = document.getElementById('sidebar-title');

    if (sidebarTitle && familyNameSpan && familyLogoDiv) {
      sidebarTitle.innerHTML = `<span>${familyNameSpan.innerText}</span> ${familyLogoDiv.innerHTML}`;
    }

    // رسم أيقونات السيوف
    const template = document.getElementById('sword-template');
    if (template) {
      const swordContent = template.innerHTML;
      document.querySelectorAll('.sword-icon').forEach(icon => {
        icon.innerHTML = swordContent;
      });
    }

    // فتح وإغلاق قوائم العوائل (وملء روابط الشخصيات من ملفات البيانات)
    setupSidebarDropdowns();
  })
  .catch(error => console.error('Error loading sidebar:', error));

function toggleSidebar() {
  const sidebar = document.getElementById('sidebar');
  if (sidebar) sidebar.classList.toggle('visible');
}

// إغلاق القائمة عند النقر خارجها
document.addEventListener('click', function (event) {
  const sidebar = document.getElementById('sidebar');
  const menuToggle = document.querySelector('.menu-toggle');
  if (sidebar && sidebar.classList.contains('visible') &&
      !sidebar.contains(event.target) && !menuToggle.contains(event.target)) {
    sidebar.classList.remove('visible');
  }
});


/* ==========================================================================
   2) عرض المزيد (طيّ الاقتباسات الكثيرة)
   ========================================================================== */

function hiddenQuotes(char) {
  return char.querySelectorAll('.quote.quote-extra');
}

// تحديث عدد الاقتباسات المتبقية على الزر، وحذفه إذا لم يبقَ شيء
function updateMoreButton(char) {
  const btn = char.querySelector('.more-btn');
  if (!btn) return;
  const remaining = hiddenQuotes(char).length;
  if (remaining === 0) btn.remove();
  else btn.textContent = 'عرض المزيد (' + remaining + ')';
}

// إظهار الاقتباس المخفي الذي يحتوي على العنصر المعطى (يُستخدم عند الوصول من البحث)
function revealQuote(el) {
  const quote = el && el.closest ? el.closest('.quote') : null;
  if (quote && quote.classList.contains('quote-extra')) {
    quote.classList.remove('quote-extra');
    const char = quote.closest('.character');
    if (char) updateMoreButton(char);
  }
}

function collapseCharacters() {
  document.querySelectorAll('.character').forEach(char => {
    const quotes = char.querySelectorAll('.quote');
    if (quotes.length <= INITIAL_VISIBLE) return;

    quotes.forEach((quote, i) => {
      if (i >= INITIAL_VISIBLE) quote.classList.add('quote-extra');
    });

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'more-btn';
    btn.addEventListener('click', () => {
      const hidden = hiddenQuotes(char);
      for (let i = 0; i < Math.min(STEP, hidden.length); i++) {
        hidden[i].classList.remove('quote-extra');
      }
      updateMoreButton(char);
    });
    char.appendChild(btn);
    updateMoreButton(char);
  });
}


/* ==========================================================================
   3) البحث داخل الصفحة
   ========================================================================== */

function toggleSearch() {
  const popup = document.getElementById('searchPopup');
  const input = document.getElementById('floatingSearchInput');

  popup.classList.toggle('active');

  if (popup.classList.contains('active')) {
    input.focus();
  } else {
    input.value = '';
    filterQuotes();
  }
}

// تصفية الاقتباسات وتمييز الكلمة المطابقة
function filterQuotes() {
  const input = document.getElementById('floatingSearchInput');
  const filter = normalizeArabic(input.value); // بلا تشكيل ولا تطويل

  // أثناء البحث تظهر كل النتائج حتى التي طواها «عرض المزيد»
  document.body.classList.toggle('searching', filter !== '');

  document.querySelectorAll('.character').forEach(char => {
    let charHasVisibleQuotes = false;

    char.querySelectorAll('.quote').forEach(quote => {
      // حفظ النص الأصلي لمنع تداخل عمليات البحث
      if (!quote.dataset.originalText) {
        quote.dataset.originalText = quote.innerHTML;
      }

      const originalHTML = quote.dataset.originalText;
      const tempDiv = document.createElement('div');
      tempDiv.innerHTML = originalHTML;
      // كلمتا «نسخ» و«مشاركة» على الأزرار ليستا من الاقتباس
      tempDiv.querySelectorAll('.copy-btn, .share-btn').forEach(btn => btn.remove());
      const plainText = normalizeArabic(tempDiv.innerText);

      if (filter === '') {
        quote.innerHTML = originalHTML;
        quote.style.display = '';
        charHasVisibleQuotes = true;
      } else if (plainText.includes(filter)) {
        quote.style.display = '';
        charHasVisibleQuotes = true;
        highlightText(quote, filter);
      } else {
        quote.style.display = 'none';
      }
    });

    // تظهر الشخصية فقط إذا كان لها اقتباس مطابق
    const display = charHasVisibleQuotes ? '' : 'none';
    char.style.display = display;
    if (char.previousElementSibling && char.previousElementSibling.tagName === 'HR') {
      char.previousElementSibling.style.display = display;
    }
  });
}

// تمييز الكلمة داخل النص فقط (دون المساس بوسوم HTML)
function highlightText(element, filter) {
  const parts = element.dataset.originalText.split(/(<[^>]*>)/);
  let insideButton = false;
  element.innerHTML = parts.map(part => {
    if (part.startsWith('<')) { // وسم HTML نتركه كما هو
      if (/^<button\b/i.test(part)) insideButton = true;
      else if (/^<\/button/i.test(part)) insideButton = false;
      return part;
    }
    if (insideButton) return part; // نص الأزرار لا يُظلَّل
    let result = '';
    let last = 0;
    findAllInText(part, filter).forEach(({ start, end }) => {
      result += part.slice(last, start) + '<mark>' + part.slice(start, end) + '</mark>';
      last = end;
    });
    return result + part.slice(last);
  }).join('');
}


/* ==========================================================================
   4) نسخ الاقتباس
   ========================================================================== */

function copyToClipboard(button) {
  // ننسخ من النص الأصلي لضمان عدم نسخ وسوم <mark>
  const quoteDiv = button.parentElement;
  const tempDiv = document.createElement('div');
  tempDiv.innerHTML = quoteDiv.dataset.originalText || quoteDiv.innerHTML;

  // إزالة الأزرار من النص المنسوخ
  tempDiv.querySelectorAll('.copy-btn, .share-btn').forEach(btn => btn.remove());

  const textToCopy = tempDiv.innerText.trim();

  navigator.clipboard.writeText(textToCopy).then(() => {
    const originalText = button.textContent;
    button.textContent = 'تم النسخ';
    setTimeout(() => button.textContent = originalText, 1500);
  });
}


/* ==========================================================================
   4-ب) مشاركة الاقتباس برابط يفتحه مظلَّلاً
   ========================================================================== */

// نص الاقتباس وحده (بلا أزرار ولا مصدر)
function getQuoteText(quote) {
  const temp = document.createElement('div');
  temp.innerHTML = quote.dataset.originalText || quote.innerHTML;
  temp.querySelectorAll('.copy-btn, .share-btn, cite').forEach(el => el.remove());
  return temp.textContent.replace(/\s+/g, ' ').trim();
}

// يضيف زر «مشاركة» لكل اقتباس (يعمل في كل الصفحات دون تعديل HTML)
function addShareButtons() {
  document.querySelectorAll('.quote').forEach(quote => {
    if (quote.querySelector('.share-btn')) return;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'share-btn';
    btn.textContent = 'مشاركة';
    btn.setAttribute('onclick', 'shareQuote(this)'); // يبقى يعمل بعد إعادة بناء الاقتباس عند البحث
    quote.appendChild(btn);
  });
}

function shareQuote(button) {
  const quote = button.closest('.quote');
  const char = quote.closest('.character');
  const heading = char ? char.querySelector('h2') : null;
  const who = heading ? heading.textContent.trim() : '';

  const text = getQuoteText(quote);
  // الرابط يحمل بداية الاقتباس ليُفتح ويُظلَّل تلقائياً
  const url = window.location.href.split('#')[0].split('?')[0] +
              '?q=' + encodeURIComponent(text.slice(0, 30).trim());
  const excerpt = text.length > 140 ? text.slice(0, 140).trim() + '…' : text;
  const message = excerpt + (who ? '\n— ' + who : '');

  if (navigator.share) {
    navigator.share({ title: document.title, text: message, url: url }).catch(() => {});
    return;
  }

  navigator.clipboard.writeText(url).then(() => {
    const original = button.textContent;
    button.textContent = 'تم نسخ الرابط';
    setTimeout(() => button.textContent = original, 1500);
  });
}


/* ==========================================================================
   4-ج) زر العودة للأعلى
   ========================================================================== */

function setupBackToTop() {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'to-top';
  btn.setAttribute('aria-label', 'العودة للأعلى');
  btn.textContent = '↑';
  btn.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));
  document.body.appendChild(btn);

  let ticking = false;
  window.addEventListener('scroll', () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      btn.classList.toggle('visible', window.scrollY > 600);
      ticking = false;
    });
  }, { passive: true });
}


/* ==========================================================================
   5) الوصول من «البحث الشامل» في الصفحة الرئيسية (?q=...)
   ========================================================================== */

// البحث العميق عن أول نص مطابق وتلوينه
function highlightTextRecursive(element, text) {
  if (element.hasChildNodes()) {
    for (let i = 0; i < element.childNodes.length; i++) {
      const child = element.childNodes[i];

      // تجاهل السكربت والستايل والصور
      if (['SCRIPT', 'STYLE', 'TEXTAREA', 'IMG', 'SVG', 'BUTTON'].includes(child.nodeName)) continue;

      // إذا وُجدت نتيجة نتوقف
      if (highlightTextRecursive(child, text)) return true;
    }
  } else if (element.nodeType === 3) { // عقدة نصية
    const innerText = element.nodeValue;
    const found = findAllInText(innerText, text)[0]; // يتجاهل التشكيل

    if (found) {
      const wrapper = document.createElement('span');

      const before = innerText.substring(0, found.start);
      const match = innerText.substring(found.start, found.end);
      const after = innerText.substring(found.end);

      // النص السابق + الكلمة الملونة مع زر ✕ + النص اللاحق
      wrapper.innerHTML = `${before}<span class="custom-marker" id="active-marker">${match}<span class="marker-close" onclick="removeMyHighlight(this)" title="إزالة">✕</span></span>${after}`;

      element.replaceWith(wrapper);

      // إذا كانت الكلمة داخل اقتباس مطوي نُظهره أولاً
      revealQuote(wrapper);

      // التمرير التلقائي إلى مكان الكلمة
      setTimeout(() => {
        const marker = document.getElementById('active-marker');
        if (marker) marker.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 500);

      return true;
    }
  }
  return false;
}

// إزالة التظليل عند الضغط على ✕
function removeMyHighlight(btn) {
  const marker = btn.parentElement;
  const originalText = marker.childNodes[0].textContent;
  marker.parentNode.replaceChild(document.createTextNode(originalText), marker);

  // تنظيف الرابط في شريط العنوان (إزالة ?q=...)
  const cleanUrl = window.location.href.split('?')[0];
  window.history.replaceState(null, null, cleanUrl);
}


/* ==========================================================================
   6) التشغيل عند اكتمال تحميل الصفحة
   ========================================================================== */

document.addEventListener('DOMContentLoaded', async function () {
  await renderFamilyPage(pageDataPromise); // نعرض الاقتباسات من ملف البيانات أولاً
  addShareButtons();
  collapseCharacters();
  setupBackToTop();

  // الكلمة القادمة من البحث الشامل
  const query = new URLSearchParams(window.location.search).get('q');
  if (query) {
    let searchText = query;
    try { searchText = decodeURIComponent(query); } catch (e) { /* نتجاهل */ }
    searchText = searchText.trim();
    // نبحث داخل المحتوى فقط لتجنب القائمة الجانبية
    const contentArea = document.querySelector('.content') || document.body;
    if (searchText.length > 0) highlightTextRecursive(contentArea, searchText);
  }

  // بعد طيّ الاقتباسات، نعيد التمرير إلى الشخصية المطلوبة من القائمة الجانبية (#jon مثلاً)
  if (window.location.hash.length > 1) {
    let id = window.location.hash.slice(1);
    try { id = decodeURIComponent(id); } catch (e) { /* نتجاهل */ }
    const target = document.getElementById(id);
    if (target) target.scrollIntoView({ behavior: 'auto' });
  }
});
