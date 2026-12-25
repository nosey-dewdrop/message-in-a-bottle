// app.js, writing a letter and throwing it. Nothing is saved and nothing is sent.
(() => {
  'use strict';
  const $ = (query, root = document) => root.querySelector(query);
  const paper = $('#paper'),
    calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const TROUBLE =
    /intihar|kendimi öldür|kendime zarar|yaşamak istemiyorum|ölmek istiyorum|canıma kıy|kill myself|suicide|hurt myself|want to die|don.t want to live/i;
  let language = (navigator.language || 'tr').startsWith('tr') ? 'tr' : 'en';
  let draft = '';
  const words = () => Words[language];
  const world = World.create({
    canvas: $('#sea'),
    calm,
    onAway: () => $('textarea', paper) || paper.hidden || close(),
    onLanded: () => landed(),
  });

  // ---------------------------------------------------------------- one sheet of paper
  const element = (tag, text, name) => {
    const made = document.createElement(tag);
    if (text) made.textContent = text;
    if (name) made.className = name;
    return made;
  };
  const button = (text, name, act) => {
    const made = element('button', text, name);
    made.onclick = act;
    return made;
  };
  const row = (...buttons) => {
    const made = element('div', '', 'do');
    made.append(...buttons);
    return made;
  };
  const sheet = element('canvas');
  sheet.setAttribute('aria-hidden', 'true');
  const drawSheet = () =>
    paper.hidden || Paper.draw(sheet, paper.offsetWidth, paper.offsetHeight, !!$('textarea', paper));
  addEventListener('resize', drawSheet);
  const note = Note.create(paper, drawSheet);
  function open(...content) {
    const inside = element('div'),
      shut = button('', 'close', close);
    shut.setAttribute('aria-label', words().close);
    inside.append(...content);
    paper.replaceChildren(sheet, inside, shut);
    paper.hidden = false;
    paper.classList.toggle('note', !!$('textarea', paper));
    document.body.classList.add('reading');
    drawSheet();
  }
  function close() {
    paper.hidden = true;
    document.body.classList.remove('reading');
  }
  let newsTimer;
  function news(text) {
    const box = $('#news');
    box.textContent = text;
    box.classList.add('on');
    clearTimeout(newsTimer);
    newsTimer = setTimeout(() => box.classList.remove('on'), 3400);
  }

  // ---------------------------------------------------------------- writing
  function write() {
    const text = element('textarea'),
      send = button(words().send, 'main', () => (TROUBLE.test(draft) ? help() : putInBottle()));
    text.maxLength = 4000;
    text.placeholder = words().placeholder;
    text.setAttribute('aria-label', words().sheet);
    text.value = draft;
    send.disabled = !draft.trim();
    text.oninput = () => {
      draft = text.value;
      send.disabled = !draft.trim();
    };
    open(text, row(send));
    paper.append(note.corner(text));
    text.focus({ preventScroll: true });
  }
  // the sheet gets small and becomes a bottle in the hand, the visitor throws it
  const ROLL = 300;
  function putInBottle() {
    const box = paper.getBoundingClientRect();
    document.body.classList.add('throwing');
    paper.classList.add('rolling');
    setTimeout(
      () => {
        paper.classList.remove('rolling');
        close();
        world.hold(box.x + box.width / 2, box.y + box.height / 2);
      },
      calm ? 0 : ROLL,
    );
  }
  function landed() {
    draft = '';
    note.reset();
    setTimeout(() => news(words().sent), 8000);
    setTimeout(() => document.body.classList.remove('throwing'), 12000);
  }
  // our own words may hold a link, never those of a visitor
  function line(text) {
    const made = element('p');
    made.innerHTML = text;
    return made;
  }
  function help() {
    const lines = words().help.map(line);
    const back = button(words().back, 'main', write),
      anyway = button(words().anyway, 'plain', putInBottle);
    open(element('h2', words().helpTitle), ...lines, row(back, anyway));
  }
  function how() {
    const lines = words().rules.map(line);
    open(element('h2', words().how), ...lines);
  }

  // ---------------------------------------------------------------- two languages
  function speak() {
    document.documentElement.lang = language;
    for (const place of document.querySelectorAll('[data-word]')) place.textContent = words()[place.dataset.word];
    $('#count').textContent = `${words().bottles}: ${Count.bottles}`;
    $('#language').textContent = language === 'tr' ? 'en' : 'tr';
  }
  $('#language').onclick = () => {
    if (!paper.hidden) close();
    language = language === 'tr' ? 'en' : 'tr';
    speak();
  };
  $('#how').onclick = how;
  $('#write').onclick = write;
  addEventListener('keydown', event => {
    if (event.key === 'Escape' && !paper.hidden) close();
    if (!world.inHand()) return;
    if (event.key === 'Enter' || event.key === ' ') world.toss();
    if (event.key === 'Escape') {
      world.takeBack();
      document.body.classList.remove('throwing');
      write();
    }
  });

  speak();
})();
