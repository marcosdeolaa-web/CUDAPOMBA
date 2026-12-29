/*
 * Regras do Foco Pomodoro+, sem nenhum acesso à tela.
 * Funciona no navegador (window.PomodoroCore) e no Node (require), para testes.
 * O instante atual sempre chega como parâmetro, em milissegundos.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PomodoroCore = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const MAX_TASK_LENGTH = 80;
  const FOCUS_PER_LONG_BREAK = 4;

  // ---------- Timer ----------
  // Guarda o horário de término em vez de contar segundos: assim o tempo
  // continua certo mesmo quando o navegador desacelera uma aba em segundo plano.

  function createTimer(mode, minutes) {
    const durationMs = minutes * 60000;
    return { mode, durationMs, remainingMs: durationMs, endsAt: null };
  }

  function isRunning(timer) {
    return timer.endsAt !== null;
  }

  function remaining(timer, now) {
    if (!isRunning(timer)) return timer.remainingMs;
    return Math.min(timer.durationMs, Math.max(0, timer.endsAt - now));
  }

  function start(timer, now) {
    if (isRunning(timer) || timer.remainingMs <= 0) return timer;
    return { ...timer, endsAt: now + timer.remainingMs };
  }

  function pause(timer, now) {
    if (!isRunning(timer)) return timer;
    return { ...timer, remainingMs: remaining(timer, now), endsAt: null };
  }

  function reset(timer) {
    return { ...timer, remainingMs: timer.durationMs, endsAt: null };
  }

  function isFinished(timer, now) {
    return isRunning(timer) && remaining(timer, now) === 0;
  }

  function hasProgress(timer) {
    return isRunning(timer) || timer.remainingMs < timer.durationMs;
  }

  function formatTime(ms) {
    const total = Math.ceil(ms / 1000);
    const minutes = String(Math.floor(total / 60)).padStart(2, '0');
    const seconds = String(total % 60).padStart(2, '0');
    return minutes + ':' + seconds;
  }

  function nextMode(finishedMode, pomodorosToday) {
    if (finishedMode !== 'focus') return 'focus';
    return pomodorosToday > 0 && pomodorosToday % FOCUS_PER_LONG_BREAK === 0 ? 'long' : 'short';
  }

  // ---------- Dados do dia ----------

  // Data local, não UTC: em Brasília, o dia UTC viraria às 21h.
  function dayKey(ms) {
    const d = new Date(ms);
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return d.getFullYear() + '-' + month + '-' + day;
  }

  function emptyData(now) {
    return { day: dayKey(now), pomodoros: 0, minutes: 0, tasks: [] };
  }

  // Na virada do dia, zera as estatísticas, remove as tarefas concluídas
  // e mantém as pendentes.
  function rollDay(data, now) {
    const today = dayKey(now);
    if (data.day === today) return data;
    return { day: today, pomodoros: 0, minutes: 0, tasks: data.tasks.filter((t) => !t.done) };
  }

  // Só um foco completo conta, e no dia em que terminou.
  function recordFocus(data, timer, now) {
    const current = rollDay(data, now);
    if (timer.mode !== 'focus' || !isFinished(timer, now)) return current;
    if (dayKey(timer.endsAt) !== current.day) return current;
    return {
      ...current,
      pomodoros: current.pomodoros + 1,
      minutes: current.minutes + Math.round(timer.durationMs / 60000),
    };
  }

  function addTask(data, text, id) {
    const clean = String(text).trim().slice(0, MAX_TASK_LENGTH);
    if (!clean) return data;
    return { ...data, tasks: [...data.tasks, { id, text: clean, done: false }] };
  }

  function toggleTask(data, id) {
    return { ...data, tasks: data.tasks.map((t) => (t.id === id ? { ...t, done: !t.done } : t)) };
  }

  function removeTask(data, id) {
    return { ...data, tasks: data.tasks.filter((t) => t.id !== id) };
  }

  // Converte o texto salvo em dados válidos; conteúdo corrompido vira um dia vazio.
  function parseData(raw, now) {
    let saved;
    try {
      saved = JSON.parse(raw);
    } catch {
      return emptyData(now);
    }
    if (!saved || typeof saved !== 'object' || typeof saved.day !== 'string') return emptyData(now);
    const count = (v) => (Number.isInteger(v) && v >= 0 ? v : 0);
    const tasks = Array.isArray(saved.tasks) ? saved.tasks : [];
    return rollDay(
      {
        day: saved.day,
        pomodoros: count(saved.pomodoros),
        minutes: count(saved.minutes),
        tasks: tasks
          .filter((t) => t && typeof t.id === 'string' && typeof t.text === 'string')
          .map((t) => ({ id: t.id, text: t.text.slice(0, MAX_TASK_LENGTH), done: t.done === true })),
      },
      now
    );
  }

  return {
    createTimer, isRunning, remaining, start, pause, reset, isFinished, hasProgress,
    formatTime, nextMode, dayKey, emptyData, rollDay, recordFocus,
    addTask, toggleTask, removeTask, parseData,
  };
});
