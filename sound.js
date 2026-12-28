// Ре-мажорная пентатоника. Нота: полутоны от D4, длина (с), уровень,
// задержка (с), начальное отклонение высоты в полутонах.
const locks = [0, 2, 4, 7, 9, 12, 14, 16];
const intervals = { tick: .09, lock: .06, tap: .06 };
const cues = {
  tap:    [[0, .085, .32, 0, 7]],
  start:  [[-5, .32, .48, 0, -7], [7, .26, .24, .055, -2]],
  wheel:  [[-5, .38, .44, 0, -7], [7, .32, .26, .064, -2], [14, .36, .16, .132]],
  tick:   [[7, .048, .15, 0, 9]],
  reveal: [[0, .48, .54], [7, .38, .32, .028], [12, .54, .29, .078]],
  rare:   [[4, .52, .36], [9, .45, .29, .064], [16, .62, .24, .135], [21, .5, .10, .22]],
  coin:   [[16, .14, .31], [28, .075, .055], [19, .23, .26, .055]],
  error:  [[2, .14, .34], [-3, .21, .32, .084, 2]],
  equip:  [[7, .12, .3], [12, .25, .26, .048]],
  reward: [[7, .34, .41], [12, .35, .29, .062], [19, .49, .19, .134]],
};

function tone(ctx, output, now, step, duration, level, delay = 0, bend = 0) {
  const start = now + delay;
  const end = start + duration;
  const hz = 293.665 * 2 ** (step / 12);
  const oscillator = ctx.createOscillator();
  const envelope = ctx.createGain();
  oscillator.type = 'sine';
  oscillator.frequency.setValueAtTime(hz * 2 ** (bend / 12), start);
  if (bend) oscillator.frequency.exponentialRampToValueAtTime(hz, start + duration * .23);

  const volume = envelope.gain;
  volume.setValueAtTime(0, start);
  volume.linearRampToValueAtTime(level, start + Math.min(.012, duration * .06));
  volume.exponentialRampToValueAtTime(level * .002, end - .004);
  volume.linearRampToValueAtTime(0, end);
  oscillator.connect(envelope);
  envelope.connect(output);
  oscillator.start(start);
  oscillator.stop(end);
}

export function createSound() {
  const doc = globalThis.document;
  const next = new Map();
  let ctx, output, pending;
  let enabled = true;
  let destroyed = false;
  let letter = 0;

  function silent() {
    return destroyed || !enabled || doc?.hidden;
  }

  function silence() {
    pending = null;
    next.clear();
    letter = 0;
    if (!output) return;
    // Новые звуки получат отдельный выход: хвосты старых аккордов не вернутся.
    const old = output;
    output = null;
    try {
      if (destroyed || doc?.hidden || ctx.state !== 'running') old.disconnect();
      else old.gain.setTargetAtTime(0, ctx.currentTime, .003);
    } catch {
      try { old.disconnect(); } catch {}
    }
  }

  async function unlock() {
    if (silent()) return;
    try {
      if (!ctx || ctx.state === 'closed') {
        const Audio = globalThis.AudioContext || globalThis.webkitAudioContext;
        if (!Audio) return;
        silence();
        ctx = new Audio();
      }
      if (ctx.state === 'running') return;
      await ctx.resume();
      // Первый tap может прийти в том же жесте, пока запускается аудио.
      if (pending && Date.now() - pending.at < 120) play(pending.event);
    } catch {
      pending = null;
    }
  }

  function play(event) {
    if (silent() || !ctx || typeof event !== 'string') return;
    let notes = cues[event];
    if (event !== 'lock' && !Array.isArray(notes)) return;
    try {
      if (ctx.state !== 'running') {
        pending = { event, at: Date.now() };
        return;
      }
      pending = null;
      const now = ctx.currentTime;
      if (now < (next.get(event) ?? 0)) return;
      if (event === 'start' || event === 'wheel') letter = 0;
      if (event === 'lock') {
        const step = locks[letter];
        notes = [[step, .19, .34 + letter * .021, 0, .55], [step + 19, .09, .054]];
        letter = Math.min(letter + 1, locks.length - 1);
      }

      // Общий такт для всех строк и колеса. Фиксация перекрывает ближайший тик.
      next.set(event, now + (intervals[event] ?? .14));
      if (event === 'lock' || event === 'reveal') next.set('tick', now + .1);
      if (!output) {
        output = ctx.createGain();
        output.gain.value = .065;
        output.connect(ctx.destination);
      }
      for (const note of notes) tone(ctx, output, now, ...note);
    } catch {
      silence();
    }
  }

  function setEnabled(value) {
    enabled = Boolean(value);
    if (!enabled) silence();
  }

  function onVisibilityChange() {
    if (doc.hidden) silence();
  }

  async function destroy() {
    if (destroyed) return;
    destroyed = true;
    doc?.removeEventListener?.('visibilitychange', onVisibilityChange);
    silence();
    try { await ctx?.close(); } catch {}
    ctx = null;
  }

  doc?.addEventListener?.('visibilitychange', onVisibilityChange);
  return { unlock, play, setEnabled, destroy };
}
