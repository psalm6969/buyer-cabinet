const $ = selector => document.querySelector(selector);
const number = new Intl.NumberFormat('ru-RU', { useGrouping: 'always' });
const money = value => number.format(value / 100) + ' ₽';

function element(tag, text, className = '') {
  const node = document.createElement(tag);
  node.textContent = text;
  node.className = className;
  return node;
}

const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const simple = (navigator.hardwareConcurrency || 4) <= 2 || navigator.connection?.saveData;
function reveal(node, transform, duration, delay = 0) {
  node.getAnimations().filter(a => a.id === 'reveal').forEach(a => a.cancel());
  if (!reduced.matches && !simple) node.animate([
    { opacity: 0, transform }, { opacity: 1, transform: 'none' }
  ], { id: 'reveal', duration, delay, fill: 'backwards', easing: 'cubic-bezier(.2,.72,.21,1)' });
}

function alignFilter(animate = false) {
  const tab = $('#filters [aria-pressed=true]');
  const marker = $('#filters i');
  const from = marker.getBoundingClientRect();
  marker.style.width = tab.offsetWidth + 'px';
  marker.style.transform = 'translateX(' + tab.offsetLeft + 'px)';
  marker.getAnimations().forEach(a => a.cancel());
  if (animate && from.width && !reduced.matches && !simple) {
    const x = from.left - $('#filters').getBoundingClientRect().left;
    marker.animate([{ transform: 'translateX(' + x + 'px) scaleX(' + from.width/tab.offsetWidth + ')',
      transformOrigin: 'left' }, { transform: marker.style.transform, transformOrigin: 'left' }],
      {duration: 260, easing: 'cubic-bezier(.2,.72,.21,1)'});
  }
}

function showOrder(order) {
  const { items, payer } = order;
  $('h1').textContent = 'Заявка №' + order.number;
  document.title = $('h1').textContent + ' · Снабком';
  $('#company').textContent = payer.name;
  $('#buyer').setAttribute('aria-label', 'Реквизиты ' + payer.name);
  for (const [key, value] of Object.entries({
    Плательщик: payer.name, ИНН: payer.inn, КПП: payer.kpp,
    Адрес: payer.address, 'Электронная почта': payer.email
  })) {
    const field = element('div', '');
    field.append(element('dt', key), element('dd', value));
    $('dl').append(field);
  }
  $('#buyer').onclick = () => {
    $('details').open = true;
    $('summary').focus();
    $('details').scrollIntoView();
  };

  // В финальном сценарии покупатель согласовал только доступную часть заявки.
  const stages = [
    ['Заявка принята', 'Проверяем список. Дальше подберём товары и уточним цены. От вас пока ничего не требуется.'],
    ['Подбираем товары', 'Подобрали 9 из 10 позиций. От вас пока ничего не требуется.'],
    ['Счёт готов', 'Вы согласовали 9 позиций без тройника DN160/110. Проверьте счёт. После оплаты начнём отгрузку.'],
    ['Отгружаем заказ', 'Оплата получена. Передаём 9 согласованных позиций на отгрузку. Ожидайте уведомления об отправке.']
  ];
  let filter = 0;
  let groups;
  let resetDownload;
  function resetLabel() {
    $('#download').classList.remove('sent');
    $('#download span').textContent = 'Скачать счёт · PDF';
  }
  $('#download').onclick = () => {
    clearTimeout(resetDownload);
    $('#download').classList.add('sent');
    $('#download span').textContent = 'Скачивание началось';
    resetDownload = setTimeout(resetLabel, 2000);
  };
  function renderRows() {
    const query = $('input').value.toLowerCase().trim();
    const body = $('tbody');
    body.replaceChildren();
    for (const item of groups[filter]) {
      const { id, clientName, supplierName, supplierSku, quantity, unit,
        unitPriceKopecks, lineTotalKopecks, shippingEta } = item;
      if (![clientName, supplierName, supplierSku].some(s => s?.toLowerCase().includes(query))) continue;
      const row = body.insertRow();
      const cell = (value, label) => {
        const td = row.insertCell();
        td.textContent = value;
        if (label) td.dataset.label = label;
        return td;
      };
      cell(id);
      cell(clientName, 'Ваша заявка');
      const offer = cell('', 'Предложение поставщика');
      if (supplierName) {
        offer.append(element('span', supplierName), element('small', supplierSku));
      } else {
        offer.append(element('span', $('select').selectedIndex >= 2 ? 'Не вошло в заказ' : 'В подборе', 'pending'));
      }
      cell(quantity + ' ' + unit, 'Кол-во');
      cell(supplierName ? money(unitPriceKopecks) : '—', 'Цена');
      cell(supplierName ? money(lineTotalKopecks) : '—', 'Сумма');
      cell(shippingEta?.replace(' после оплаты', '').replace('-', '–') || '—', 'Отгрузка после оплаты');
    }
    $('#empty').hidden = !!body.rows.length;
  }

  function renderStage() {
    const step = $('select').selectedIndex;
    resetLabel();
    $('#stepNumber').textContent = '0' + (step + 1) + ' / 04';
    const rows = step ? items : items.map(x => ({ ...x, supplierName: null, supplierSku: null, shippingEta: null }));
    const matched = rows.filter(x => x.supplierName);
    groups = [rows, matched, rows.filter(x => !x.supplierName)];
    $('#stage').textContent = stages[step][0];
    $('#hint').textContent = stages[step][1];
    if (step === 1) {
      const pending = element('button', 'В подборе — тройник DN160/110 ↓', 'shortcut');
      pending.onclick = () => {
        $('input').value = '';
        const tab = $('#filters button:last-child');
        tab.click();
        tab.focus({preventScroll: true});
        $('.goods').scrollIntoView({behavior: reduced.matches || simple ? 'instant' : 'smooth'});
      };
      $('#hint').append(pending);
    }
    document.querySelectorAll('li').forEach((li, i) => {
      li.className = i < step ? 'done' : i === step ? 'active' : '';
      li.setAttribute('aria-current', i === step ? 'step' : 'false');
    });
    $('#subtotal').textContent = step < 2 ? 'Предварительно' : 'Сумма счёта';
    $('#amount').textContent = step ? money(matched.reduce((sum, x) => sum + x.lineTotalKopecks, 0)) : 'Уточняется';
    $('#payment').textContent = ['Нет счёта','Счёт не оплачен','Счёт не оплачен','Счёт оплачен'][step];
    $('#payment').className = step === 3 ? 'paid' : '';
    $('#note').textContent = [
      'Рассчитаем после подбора товаров.',
      'За 9 позиций. После подбора тройника сумма может измениться.',
      'За 9 согласованных позиций. Сверьте реквизиты и состав заказа.',
      'За 9 позиций. Счёт доступен для ваших документов.'
    ][step];
    $('#download').hidden = $('#warning').hidden = !step;
    filter = 0;
    $('input').value = '';
    $('#filters').replaceChildren(element('i', ''));
    ['Все', 'Подобраны', step >= 2 ? 'Исключены' : 'В подборе'].forEach((title, i) => {
      const button = element('button', title + ' ');
      button.append(element('span', groups[i].length));
      button.onclick = () => {
        filter = i;
        const previous = $('#filters [aria-pressed=true]');
        for (const b of document.querySelectorAll('#filters button')) b.setAttribute('aria-pressed', b === button);
        alignFilter(true);
        renderRows();
        if (previous !== button) {
          [...document.querySelectorAll('tbody tr')].slice(0, 6)
            .forEach((row, i) => reveal(row, 'translateY(6px)', 200, 24*i));
        }
      };
      $('#filters').append(button);
    });
    $('#filters button').click();
    reveal($('.status img'), 'translate(22px,-10px) rotate(4deg)', 560, 60);
    reveal($('#stage'), 'translateY(8px)', 280);
    reveal($('#hint'), 'translateY(6px)', 300, 40);
    reveal($('#note'), 'translateY(5px)', 260);
  }
  $('input').oninput = renderRows;
  $('select').onchange = renderStage;
  $('#loading').hidden = true;
  $('main').hidden = false;
  renderStage();
  new ResizeObserver(() => alignFilter()).observe($('#filters'));
}
fetch('./order.json').then(response => response.json()).then(showOrder).catch(() => {
  $('#loading').textContent = 'Не удалось загрузить заявку. Обновите страницу.';
});
