'use strict';

const FUNCTION_URL =
  'https://functions.yandexcloud.net/d4en8edca846dfb2teh7';

const SITE_KEY = 'ysc1_5LepW2FXPeJVTqZy34ACC4CioZzfw7Evrtjstf9l30fdeafb';

const questions = [
  ['Какая форма кухни вам нужна?', ['Прямая', 'Угловая', 'П-образная', 'С островом', 'Пока не определились']],
  ['Укажите примерные размеры кухни', []],
  ['Какие фасады вам нравятся?', ['ЛДСП', 'МДФ в плёнке', 'Крашеный МДФ', 'Массив дерева', 'Нужна консультация']],
  ['Планируете встроенную технику?', ['Да', 'Нет', 'Частично', 'Пока не знаю']],
  ['На какой бюджет рассчитываете?', ['До 100 000 ₽', '100–150 тыс. ₽', '150–200 тыс. ₽', '200–300 тыс. ₽', 'Более 300 тыс. ₽', 'Нужна консультация']],
  ['Когда вам нужна кухня?', ['В течение месяца', 'Через 1–3 месяца', 'Позднее', 'Пока узнаю стоимость']],
  ['Где необходимо установить кухню?', []],
  ['Куда отправить расчёт?', []]
];

let step = 0;
const answers = Array(8).fill('');
const dimensions = ['', '', ''];
let unknown = false;
let phone = '';
let consent = false;
let contactMethod = '';
let widgetId = null;
let captchaToken = '';
let sending = false;
let completed = false;

const $ = id => document.getElementById(id);

const escapeHtml = s => String(s).replace(/[&<>"']/g, c => ({
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;'
}[c]));

function removeWidget() {
  if (widgetId !== null && window.smartCaptcha) {
    window.smartCaptcha.destroy(widgetId);
  }
  widgetId = null;
  captchaToken = '';
}

function mountWidget() {
  if (!window.smartCaptcha) {
    $('error').textContent =
      'Защита не загрузилась. Проверьте интернет и обновите страницу.';
    return;
  }

  try {
    widgetId = window.smartCaptcha.render('smartcaptcha-box', {
      sitekey: SITE_KEY,
      hl: 'ru',
      callback: token => {
        captchaToken = token;
        $('error').textContent = '';
      }
    });
    window.smartCaptcha.subscribe(widgetId, 'token-expired', () => {
      captchaToken = '';
      $('error').textContent = 'Время проверки истекло. Пройдите её повторно.';
    });
  } catch {
    $('error').textContent =
      'Не удалось загрузить проверку безопасности.';
  }
}

$('start').addEventListener('click', () => {
  if (sending) return;
  completed = false;
  $('quiz').hidden = false;
  step = 0;
  render();
  $('quiz').scrollIntoView({ behavior: 'smooth' });
});

$('back').addEventListener('click', () => {
  if (sending) return;

  if (completed) {
    completed = false;
    $('quiz').hidden = true;
    $('home').scrollIntoView();
    return;
  }

  save();

  if (step > 0) {
    step--;
    render();
  } else {
    removeWidget();
    $('quiz').hidden = true;
    $('home').scrollIntoView();
  }
});

$('next').addEventListener('click', next);

function numWalls() {
  return answers[0] === 'Угловая' ? 2 :
    answers[0] === 'П-образная' ? 3 : 1;
}

function save() {
  if (step === 1) {
    unknown = $('unknown').checked;
    for (let i = 0; i < numWalls(); i++) {
      dimensions[i] = $('dim' + i).value.trim();
    }
  }

  if (step === 6) {
    answers[6] = $('city').value.trim();
  }

  if (step === 7) {
    answers[7] = $('person').value.trim();
    phone = $('phone').value.trim();
    contactMethod = $('contactMethod').value;
    consent = $('consent').checked;
  }
}

function valid() {
  if (step === 1) {
    return unknown || dimensions.slice(0, numWalls()).every(
      x => Number(x) > 0 && Number(x) < 100000
    );
  }

  if (step === 7) {
    const digits = phone.replace(/\D/g, '');

    return answers[7].length > 0 &&
      digits.length >= 10 &&
      digits.length <= 15 &&
      Boolean(contactMethod) &&
      consent;
  }

  return Boolean(answers[step].trim());
}

async function next() {
  if (sending || completed) return;

  save();

  if (!valid()) {
    $('error').textContent =
      'Пожалуйста, заполните ответ перед продолжением.';
    return;
  }

  if (step < 7) {
    step++;
    render();
    return;
  }

  if (!captchaToken) {
    $('error').textContent =
      'Дождитесь завершения проверки безопасности.';

    if (widgetId === null && window.smartCaptcha) {
      mountWidget();
    }

    return;
  }

  const payload = {
    form: answers[0],
    dimensions: unknown ? 'Неизвестны' :
      dimensions.slice(0, numWalls()).join(' × ') + ' мм',
    facades: answers[2],
    appliances: answers[3],
    budget: answers[4],
    timing: answers[5],
    city: answers[6],
    name: answers[7],
    phone,
    contactMethod,
    consent,
    captchaToken
  };

  sending = true;
  $('next').disabled = true;
  $('back').disabled = true;
  $('next').textContent = 'Отправляем...';
  $('error').textContent = '';

  try {
    const res = await fetch(FUNCTION_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(payload)
    });

    const data = await res.json();

        if (!res.ok || data.success !== true)  {
      throw new Error('Ошибка отправки');
    }

    removeWidget();
    completed = true;

    $('answer').innerHTML =
      '<h3>Заявка отправлена!</h3>' +
      '<p>Мы получили ваши ответы и свяжемся с вами выбранным способом.</p>';

    $('next').hidden = true;
    $('back').textContent = 'На главную';

  } catch {
    $('error').textContent =
      'Не удалось подтвердить отправку заявки. ' +
      'Ваши ответы сохранены на этой странице. ' +
      'Попробуйте отправить заявку повторно.';

    captchaToken = '';

    if (widgetId !== null && window.smartCaptcha) {
      window.smartCaptcha.reset(widgetId);
    }

  } finally {
    sending = false;
    $('next').disabled = false;
    $('back').disabled = false;
    $('next').textContent = 'Отправить заявку';
  }
}

function render() {
  removeWidget();

  const [title, options] = questions[step];

  $('progressLabel').textContent = 'Шаг ' + (step + 1) + ' из 8';
  $('progressPercent').textContent =
    Math.round((step + 1) * 12.5) + '%';
  $('progressFill').style.width =
    ((step + 1) * 12.5) + '%';
  $('question').textContent = title;
  $('error').textContent = '';
  $('next').hidden = false;
  $('next').textContent =
    step === 7 ? 'Отправить заявку' : 'Далее →';
  $('back').textContent = 'Назад';

  let html = '';

  if (options.length) {
    html = options.map(opt =>
      '<label class="option ' +
        (answers[step] === opt ? 'selected' : '') + '">' +
        '<input type="radio" name="option" value="' +
        escapeHtml(opt) + '" ' +
        (answers[step] === opt ? 'checked' : '') + '>' +
        '<span>' + escapeHtml(opt) + '</span>' +
      '</label>'
    ).join('');

  } else if (step === 1) {
    html =
      '<p>Укажите длину стен, вдоль которых будет расположена кухня.</p>' +
      Array.from({ length: numWalls() }, (_, i) =>
        '<label class="field"><span>' +
          (numWalls() === 1 ? 'Длина кухни' : 'Стена ' + (i + 1)) +
          ' (мм)</span>' +
          '<input type="number" min="1" max="99999" id="dim' + i +
          '" value="' + escapeHtml(dimensions[i]) + '" ' +
          (unknown ? 'disabled' : '') +
          ' placeholder="Например, 3000"></label>'
      ).join('') +
      '<label><input type="checkbox" id="unknown" ' +
      (unknown ? 'checked' : '') +
      '> Пока не знаю размеры</label>';

  } else if (step === 6) {
    html =
      '<label class="field"><span>Город или населённый пункт</span>' +
      '<input id="city" maxlength="120" value="' +
      escapeHtml(answers[6]) +
      '" placeholder="Например, Урень"></label>';

  } else {
    html =
      '<p>Мы подготовим предварительный расчёт с учётом ваших пожеланий.</p>' +

      '<label class="field"><span>Как с вами связаться?</span>' +
      '<select id="contactMethod" required>' +
      '<option value="">Выберите способ связи</option>' +
      ['Telegram', 'MAX', 'ВКонтакте', 'Телефон'].map(method =>
        '<option value="' + method + '" ' +
        (contactMethod === method ? 'selected' : '') +
        '>' + method + '</option>'
      ).join('') +
      '</select></label>' +

      '<label class="field"><span>Ваше имя</span>' +
      '<input id="person" maxlength="100" value="' +
      escapeHtml(answers[7]) +
      '" placeholder="Имя"></label>' +

      '<label class="field"><span>Номер телефона</span>' +
      '<input id="phone" type="tel" maxlength="30" value="' +
      escapeHtml(phone) +
      '" placeholder="+7 (___) ___-__-__"></label>' +

      '<label><input id="consent" type="checkbox" ' +
      (consent ? 'checked' : '') +
      '> Согласен на обработку персональных данных для связи по заявке</label>' +

      '<p class="hint">Сайт проходит тестирование. Используйте вымышленные данные.</p>' +

      '<div id="smartcaptcha-box" style="margin-top:16px;min-height:100px;"></div>';
  }

  $('answer').innerHTML = html;

  if (options.length) {
    document.querySelectorAll('input[name=option]').forEach(el =>
      el.addEventListener('change', () => {
        answers[step] = el.value;
        render();
      })
    );
  }

  if (step === 1) {
    $('unknown').addEventListener('change', () => {
      save();
      unknown = $('unknown').checked;
      render();
    });
  }

  if (step === 7) {
    mountWidget();
  }
}
