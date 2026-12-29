'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const core = require('../timer-core.js');

const MIN = 60000;
const at = (day, hour, minute = 0) => new Date(2026, 11, day, hour, minute).getTime();
const NOON = at(29, 12);

test('o foco termina exatamente em 25 minutos', () => {
  const t = core.start(core.createTimer('focus', 25), NOON);
  assert.equal(core.isFinished(t, NOON + 25 * MIN - 1), false);
  assert.equal(core.isFinished(t, NOON + 25 * MIN), true);
});

test('pausa congela o tempo e a retomada continua do mesmo ponto', () => {
  let t = core.start(core.createTimer('focus', 25), NOON);
  t = core.pause(t, NOON + 10 * MIN);
  assert.equal(core.remaining(t, NOON + 60 * MIN), 15 * MIN);
  t = core.start(t, NOON + 60 * MIN);
  assert.equal(core.isFinished(t, NOON + 74 * MIN), false);
  assert.equal(core.isFinished(t, NOON + 75 * MIN), true);
});

test('iniciar duas vezes não reinicia a contagem', () => {
  const t = core.start(core.createTimer('focus', 25), NOON);
  assert.equal(core.start(t, NOON + MIN), t);
});

test('reiniciar volta à duração cheia e parado', () => {
  const t = core.reset(core.start(core.createTimer('short', 5), NOON));
  assert.equal(core.isRunning(t), false);
  assert.equal(core.hasProgress(t), false);
  assert.equal(core.remaining(t, NOON + MIN), 5 * MIN);
});

test('relógio do sistema atrasado não mostra mais que a duração', () => {
  const t = core.start(core.createTimer('focus', 25), NOON);
  assert.equal(core.remaining(t, NOON - 60 * MIN), 25 * MIN);
});

test('formata o tempo', () => {
  assert.equal(core.formatTime(25 * MIN), '25:00');
  assert.equal(core.formatTime(59001), '01:00');
  assert.equal(core.formatTime(1), '00:01');
  assert.equal(core.formatTime(0), '00:00');
});

test('foco completo soma um pomodoro e 25 minutos', () => {
  const t = core.start(core.createTimer('focus', 25), NOON);
  const d = core.recordFocus(core.emptyData(NOON), t, NOON + 25 * MIN);
  assert.deepEqual([d.pomodoros, d.minutes], [1, 25]);
});

test('foco interrompido e pausa concluída não contam', () => {
  const data = core.emptyData(NOON);
  const focus = core.start(core.createTimer('focus', 25), NOON);
  assert.equal(core.recordFocus(data, focus, NOON + 24 * MIN).minutes, 0);
  const rest = core.start(core.createTimer('short', 5), NOON);
  assert.equal(core.recordFocus(data, rest, NOON + 5 * MIN).pomodoros, 0);
});

test('foco que atravessa a meia-noite conta no dia em que terminou', () => {
  const begin = at(29, 23, 50);
  const t = core.start(core.createTimer('focus', 25), begin);
  const yesterday = { ...core.emptyData(begin), pomodoros: 3, minutes: 75 };
  const d = core.recordFocus(yesterday, t, at(30, 0, 15));
  assert.deepEqual([d.day, d.pomodoros, d.minutes], ['2026-12-30', 1, 25]);
});

test('foco terminado ontem com o computador suspenso não conta hoje', () => {
  const begin = at(29, 22);
  const t = core.start(core.createTimer('focus', 25), begin);
  const d = core.recordFocus(core.emptyData(begin), t, at(30, 8));
  assert.deepEqual([d.day, d.pomodoros], ['2026-12-30', 0]);
});

test('virada do dia zera estatísticas e mantém só as pendentes', () => {
  let d = { ...core.emptyData(NOON), pomodoros: 2, minutes: 50 };
  d = core.toggleTask(core.addTask(core.addTask(d, 'feita', 'a'), 'pendente', 'b'), 'a');
  assert.equal(core.rollDay(d, NOON + MIN), d);
  const next = core.rollDay(d, at(30, 0));
  assert.deepEqual([next.pomodoros, next.minutes], [0, 0]);
  assert.deepEqual(next.tasks.map((t) => t.text), ['pendente']);
});

test('o dia segue o horário local, não o UTC', () => {
  assert.equal(core.dayKey(at(29, 0, 1)), '2026-12-29');
  assert.equal(core.dayKey(at(29, 23, 59)), '2026-12-29');
});

test('pausa longa a cada quatro focos', () => {
  assert.deepEqual([1, 2, 3, 4, 8].map((n) => core.nextMode('focus', n)),
    ['short', 'short', 'short', 'long', 'long']);
  assert.equal(core.nextMode('focus', 0), 'short');
  assert.equal(core.nextMode('long', 4), 'focus');
});

test('tarefas: ignora vazia, limita a 80 caracteres e remove', () => {
  const d = core.emptyData(NOON);
  assert.equal(core.addTask(d, '   ', 'a'), d);
  const added = core.addTask(d, ' ' + 'x'.repeat(100), 'a');
  assert.equal(added.tasks[0].text.length, 80);
  assert.equal(core.removeTask(added, 'a').tasks.length, 0);
});

test('dados salvos corrompidos não quebram o aplicativo', () => {
  for (const raw of [null, '', '{', '[]', '5', '{"day":1}']) {
    assert.deepEqual(core.parseData(raw, NOON), core.emptyData(NOON));
  }
  const d = core.parseData('{"day":"2026-12-29","pomodoros":-1,"minutes":"x","tasks":[null,{"id":"a","text":"ok"}]}', NOON);
  assert.deepEqual(d, { day: '2026-12-29', pomodoros: 0, minutes: 0, tasks: [{ id: 'a', text: 'ok', done: false }] });
});

test('salvar e ler devolve os mesmos dados', () => {
  const d = core.addTask({ ...core.emptyData(NOON), pomodoros: 1, minutes: 25 }, 'laudo', 'a');
  assert.deepEqual(core.parseData(JSON.stringify(d), NOON), d);
});
