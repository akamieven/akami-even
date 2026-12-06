/* ==========================================================================
   family-data.js — قراءة ملفات الاقتباسات (مجلد data) وعرضها
   تستخدمه: صفحات العوائل، الصفحة الرئيسية (البحث الشامل + اقتباس اليوم)،
   القائمة الجانبية، وصفحة الفحص check.html
   ========================================================================== */

const DATA_FOLDER = 'data/';

/* --------------------------------------------------------------------------
   1) قراءة النص وتحويله إلى شخصيات واقتباسات
   --------------------------------------------------------------------------
   شكل الملف:
       ## اسم الشخصية | المعرّف | رابط الصورة
       نص الاقتباس في سطر واحد
       - اسم الرواية

   النتيجة: { characters: [{ name, id, image, quotes: [{ text, source }] }], problems: [...] }
   -------------------------------------------------------------------------- */
function parseFamilyText(raw) {
  const lines = String(raw).replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').split('\n');
  const characters = [];
  const problems = [];
  const usedIds = new Set();
  let current = null;
  let block = []; // أسطر الاقتباس الجاري قراءته: { text, line }

  const problem = (line, level, message) => problems.push({ line, level, message });

  function flushQuote() {
    if (block.length === 0) return;
    const firstLine = block[0].line;
    const rows = block.slice();
    block = [];

    // آخر سطر يبدأ بشرطة = المصدر (بشرط وجود سطر نص قبله)
    let source = '';
    if (rows.length > 1 && /^[-–—]/.test(rows[rows.length - 1].text)) {
      source = rows.pop().text.replace(/^[-–—]+\s*/, '').replace(/\s*[-–—]+$/, '').trim();
      if (source === '') problem(firstLine, 'warn', 'سطر المصدر فارغ بعد الشرطة.');
      else if (source.length > 40) problem(firstLine, 'warn', 'سطر المصدر طويل جداً — هل هو جزء من الاقتباس؟ المصدر يكون اسم الرواية فقط.');
    }

    const text = rows.map(r => r.text).join(' ').replace(/\s+/g, ' ').trim();

    if (!text) {
      problem(firstLine, 'error', 'اقتباس بلا نص.');
      return;
    }
    if (text.length < 15) problem(firstLine, 'warn', 'نص الاقتباس قصير جداً — هل نسيت كتابة الاقتباس نفسه؟');
    if (!current) {
      problem(firstLine, 'error', 'اقتباس قبل أي شخصية — ابدأ بسطر ## واسم الشخصية.');
      return;
    }
    if (source === '') problem(firstLine, 'warn', 'اقتباس بلا مصدر (سطر يبدأ بـ -).');

    current.quotes.push({ text, source });
  }

  lines.forEach((rawLine, index) => {
    const lineNo = index + 1;
    const line = rawLine.trim();

    if (/^##/.test(line)) {                       // شخصية جديدة
      flushQuote();
      const parts = line.replace(/^##+\s*/, '').split('|').map(p => p.trim());
      const name = parts[0] || '';
      let id = (parts[1] || '').replace(/\s+/g, '-');
      const image = parts[2] || '';

      if (!name) problem(lineNo, 'error', 'سطر الشخصية بلا اسم.');
      if (!id) {
        id = name.replace(/\s+/g, '-') || 'char-' + (characters.length + 1);
        problem(lineNo, 'warn', 'لم تكتب معرّفاً للشخصية (الجزء الثاني بعد |)، استُخدم الاسم بدلاً منه.');
      }
      if (usedIds.has(id)) {
        problem(lineNo, 'error', 'المعرّف «' + id + '» مكرر في هذا الملف.');
        id = id + '-' + (characters.length + 1);
      }
      usedIds.add(id);
      if (!image) problem(lineNo, 'warn', 'شخصية بلا صورة.');

      current = { name, id, image, quotes: [], line: lineNo };
      characters.push(current);
    } else if (/^#/.test(line) || /^\/\//.test(line)) {
      // تعليق: يُتجاهل
    } else if (line === '') {                      // سطر فارغ = نهاية الاقتباس
      flushQuote();
    } else {
      block.push({ text: line, line: lineNo });
    }
  });
  flushQuote();

  characters.forEach(c => {
    if (c.quotes.length === 0) problem(c.line, 'warn', 'الشخصية «' + c.name + '» بلا اقتباسات.');
  });

  return { characters, problems };
}


/* --------------------------------------------------------------------------
   2) تحميل ملف عائلة (مرة واحدة لكل صفحة)
   -------------------------------------------------------------------------- */
const familyCache = {};

// يقبل 'stark' أو 'stark.html'
function loadFamily(nameOrFile) {
  const family = String(nameOrFile).replace(/\.html$/, '');
  if (!familyCache[family]) {
    familyCache[family] = fetch(DATA_FOLDER + family + '.txt', { cache: 'no-cache' }) // no-cache: يظهر التعديل فور نشره
      .then(response => {
        if (!response.ok) throw new Error('HTTP ' + response.status);
        return response.text();
      })
      .then(parseFamilyText)
      .catch(error => {
        delete familyCache[family];
        throw error;
      });
  }
  return familyCache[family];
}


/* --------------------------------------------------------------------------
   3) العرض في الصفحة
   -------------------------------------------------------------------------- */
function escHtml(text) {
  return String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function buildCharactersHtml(data) {
  return data.characters.map((c, i) => {
    const separator = i > 0 ? '<hr style="width: 100%; opacity: 0.5; margin: 30px auto;">\n' : '';
    // أول صورة تُحمَّل فوراً، والبقية عند الاقتراب منها
    const image = c.image
      ? `<img src="${escHtml(c.image)}" alt="${escHtml(c.name)}"${i > 0 ? ' loading="lazy"' : ''} decoding="async">`
      : '';
    const quotes = c.quotes.map(q =>
      '<div class="quote">' + escHtml(q.text) +
      (q.source ? '<cite>-' + escHtml(q.source) + '-</cite>' : '') +
      '<button class="copy-btn" onclick="copyToClipboard(this)">نسخ</button></div>'
    ).join('\n');
    return `${separator}<div class="character" id="${escHtml(c.id)}">${image}<h2>${escHtml(c.name)}</h2>\n${quotes}</div>`;
  }).join('\n');
}

// يملأ حاوية الصفحة التي تحمل data-family
async function renderFamilyPage(dataPromise) {
  const container = document.querySelector('[data-family]');
  if (!container) return false;
  try {
    const data = await (dataPromise || loadFamily(container.dataset.family));
    container.innerHTML = buildCharactersHtml(data);
    return true;
  } catch (error) {
    console.error('تعذّر تحميل الاقتباسات:', error);
    container.innerHTML = '<p>تعذّر تحميل الاقتباسات. تحقق من الاتصال ثم أعد تحميل الصفحة.</p>';
    return false;
  }
}


/* --------------------------------------------------------------------------
   4) القائمة الجانبية: روابط الشخصيات تُملأ من ملفات البيانات عند فتح العائلة
   -------------------------------------------------------------------------- */
async function fillSidebarDropdown(dropdown) {
  const family = dropdown.dataset.family;
  if (!family || dropdown.dataset.loaded) return;
  try {
    const data = await loadFamily(family);
    dropdown.innerHTML = data.characters
      .map(c => `<a href="${escHtml(family)}.html#${encodeURIComponent(c.id)}">${escHtml(c.name)}</a>`)
      .join('');
    dropdown.dataset.loaded = '1';
  } catch (error) {
    dropdown.innerHTML = '<a>تعذّر التحميل</a>';
  }
}

function setupSidebarDropdowns() {
  document.querySelectorAll('.dropbtn').forEach(button => {
    button.addEventListener('click', async function (e) {
      e.stopPropagation();
      const family = this.parentElement;
      const dropdown = family.querySelector('.dropdown-content');
      if (dropdown) await fillSidebarDropdown(dropdown);
      document.querySelectorAll('.family').forEach(f => {
        if (f !== family) f.classList.remove('open');
      });
      family.classList.toggle('open');
    });
  });
}
