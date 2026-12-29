/* Liga as regras de timer-core.js aos elementos de index.html. */
(function () {
  'use strict';

  const core = window.PomodoroCore;
  const STORAGE_KEY = 'foco-pomodoro-plus';
  const RING_LENGTH = 2 * Math.PI * 90; // r="90" no SVG
  const MODE_NAMES = { focus: 'Foco', short: 'Pausa curta', long: 'Pausa longa' };

  const el = (id) => document.getElementById(id);
  const modeButtons = [...document.querySelectorAll('.mode-btn')];
  const startPauseBtn = el('startPauseBtn');
  const ringProgress = el('ringProgress');
  const timerDisplay = el('timerDisplay');
  const ambientToggle = el('ambientToggle');
  const taskInput = el('taskInput');

  // ---------- Armazenamento ----------

  let storageOk = true;
  let data = core.emptyData(Date.now());

  function load() {
    if (storageOk) {
      try {
        data = core.parseData(localStorage.getItem(STORAGE_KEY), Date.now());
        return;
      } catch {
        storageFailed();
      }
    }
    data = core.rollDay(data, Date.now());
  }

  // Relê antes de alterar, para não apagar mudanças feitas em outra aba.
  function update(change) {
    load();
    data = change(data);
    if (storageOk) {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
      } catch {
        storageFailed();
      }
    }
    renderData();
  }

  function storageFailed() {
    storageOk = false;
    el('storageWarning').hidden = false;
  }

  // ---------- Som ----------
  // Gerado pelo próprio navegador: sem arquivo de áudio nem licença.

  let audio = null;
  let rain = null;

  function getAudio() {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    if (!audio) audio = new AudioCtx();
    if (audio.state === 'suspended') audio.resume().catch(() => {});
    return audio;
  }

  function startRain() {
    const ctx = getAudio();
    if (!ctx || rain) return;
    const buffer = ctx.createBuffer(2, ctx.sampleRate * 6, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const samples = buffer.getChannelData(c);
      for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    }
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    const low = ctx.createBiquadFilter();
    low.type = 'lowpass';
    low.frequency.value = 1400;
    const high = ctx.createBiquadFilter();
    high.type = 'highpass';
    high.frequency.value = 250;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, ctx.currentTime);
    gain.gain.linearRampToValueAtTime(0.12, ctx.currentTime + 1.5);
    source.connect(high).connect(low).connect(gain).connect(ctx.destination);
    source.start();
    rain = { source, gain };
  }

  function stopRain() {
    if (!rain) return;
    const { source, gain } = rain;
    rain = null;
    gain.gain.cancelScheduledValues(audio.currentTime);
    gain.gain.setTargetAtTime(0, audio.currentTime, 0.15);
    source.stop(audio.currentTime + 1);
  }

  function chime() {
    const ctx = getAudio();
    if (!ctx) return;
    [660, 880].forEach((frequency, i) => {
      const at = ctx.currentTime + i * 0.25;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.frequency.value = frequency;
      gain.gain.setValueAtTime(0.25, at);
      gain.gain.exponentialRampToValueAtTime(0.001, at + 0.8);
      osc.connect(gain).connect(ctx.destination);
      osc.start(at);
      osc.stop(at + 0.8);
    });
  }

  // ---------- Timer ----------

  function minutesFor(mode) {
    const button = modeButtons.find((b) => b.dataset.mode === mode);
    return Number(button.dataset.minutes);
  }

  let timer = core.createTimer('focus', minutesFor('focus'));

  function selectMode(mode) {
    timer = core.createTimer(mode, minutesFor(mode));
    renderTimer();
  }

  function finishCycle() {
    const finished = timer;
    update((d) => core.recordFocus(d, finished, Date.now()));
    selectMode(core.nextMode(finished.mode, data.pomodoros));
    el('timerStatus').textContent =
      MODE_NAMES[finished.mode] + ' concluído. Próximo: ' + MODE_NAMES[timer.mode] + '.';
    chime();
  }

  function tick() {
    if (core.isFinished(timer, Date.now())) finishCycle();
    else if (core.isRunning(timer)) renderTimer();
    if (data.day !== core.dayKey(Date.now())) update((d) => d);
  }

  // ---------- Tela ----------

  function renderTimer() {
    const left = core.remaining(timer, Date.now());
    const running = core.isRunning(timer);
    const time = core.formatTime(left);
    timerDisplay.textContent = time;
    ringProgress.style.strokeDasharray = RING_LENGTH;
    ringProgress.style.strokeDashoffset = RING_LENGTH * (1 - left / timer.durationMs);
    startPauseBtn.textContent = running ? 'Pausar' : core.hasProgress(timer) ? 'Continuar' : 'Começar';
    document.body.dataset.mode = timer.mode;
    document.title = running ? time + ' · ' + MODE_NAMES[timer.mode] : 'Foco Pomodoro+';
    modeButtons.forEach((b) => {
      const active = b.dataset.mode === timer.mode;
      b.classList.toggle('active', active);
      b.setAttribute('aria-pressed', String(active));
    });
  }

  function taskItem(task) {
    const item = document.createElement('li');
    item.className = task.done ? 'task done' : 'task';

    const label = document.createElement('label');
    const check = document.createElement('input');
    check.type = 'checkbox';
    check.checked = task.done;
    check.dataset.id = task.id;
    check.addEventListener('change', () => {
      update((d) => core.toggleTask(d, task.id));
      // A lista é refeita: devolve o foco a quem navega pelo teclado.
      const again = [...el('taskList').querySelectorAll('input')].find((i) => i.dataset.id === task.id);
      if (again) again.focus();
    });
    const text = document.createElement('span');
    text.textContent = task.text; // textContent impede que a tarefa injete HTML
    label.append(check, text);

    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'task-remove';
    remove.textContent = '×';
    remove.setAttribute('aria-label', 'Remover tarefa: ' + task.text);
    remove.addEventListener('click', () => {
      update((d) => core.removeTask(d, task.id));
      taskInput.focus();
    });

    item.append(label, remove);
    return item;
  }

  function renderData() {
    el('statPomodoros').textContent = data.pomodoros;
    el('statMinutes').textContent = data.minutes;
    el('taskList').replaceChildren(...data.tasks.map(taskItem));
    el('emptyHint').hidden = data.tasks.length > 0;
  }

  // ---------- Eventos ----------

  startPauseBtn.addEventListener('click', () => {
    getAudio(); // o navegador só libera som a partir de um clique
    const now = Date.now();
    if (core.isFinished(timer, now)) return finishCycle();
    timer = core.isRunning(timer) ? core.pause(timer, now) : core.start(timer, now);
    el('timerStatus').textContent = '';
    renderTimer();
  });

  el('resetBtn').addEventListener('click', () => {
    timer = core.reset(timer);
    el('timerStatus').textContent = '';
    renderTimer();
  });

  modeButtons.forEach((button) => {
    button.addEventListener('click', () => {
      const mode = button.dataset.mode;
      if (mode === timer.mode) return;
      if (core.hasProgress(timer) && !confirm('Trocar de modo descarta o ciclo atual. Continuar?')) return;
      el('timerStatus').textContent = '';
      selectMode(mode);
    });
  });

  ambientToggle.addEventListener('change', () => (ambientToggle.checked ? startRain() : stopRain()));

  el('taskForm').addEventListener('submit', (event) => {
    event.preventDefault();
    const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
    update((d) => core.addTask(d, taskInput.value, id));
    taskInput.value = '';
    taskInput.focus();
  });

  window.addEventListener('storage', (event) => {
    if (event.key !== STORAGE_KEY && event.key !== null) return;
    load();
    renderData();
  });

  // O ciclo em andamento não é salvo: avisa antes de fechar ou recarregar.
  window.addEventListener('beforeunload', (event) => {
    if (core.isRunning(timer)) event.preventDefault();
  });

  document.addEventListener('visibilitychange', tick);

  // O navegador pode restaurar a caixa marcada ao recarregar, mas o som não.
  ambientToggle.checked = false;
  load();
  renderData();
  renderTimer();
  setInterval(tick, 250);
})();
