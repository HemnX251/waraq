import { h } from './dom.js';
import { load, save } from './store.js';
import { format } from './time.js';

export function goalStatus(minutes, today) {
  if (!Number.isInteger(minutes) || minutes < 1 || minutes > 1440) return null;
  const max = minutes * 60000;
  return { max, value: Math.min(today, max), reached: today >= max };
}

export function dailyGoal(today) {
  const input = h('input', { type: 'number', required: true, min: 1, max: 1440, step: 1,
    value: load('goalMinutes', ''), 'aria-label': 'Daily goal in minutes' });
  const status = h('div', { role: 'status' });
  const show = () => {
    const goal = goalStatus(Number(input.value), today);
    status.replaceChildren();
    if (goal) status.append(h('progress', { max: goal.max, value: goal.value, 'aria-label': 'Daily reading progress' }),
      ' ' + format(today) + ' of ' + input.value + ' min' + (goal.reached ? ' — Goal reached!' : ''));
  };
  show();
  return h('form', { onsubmit: (e) => { e.preventDefault(); save('goalMinutes', Number(input.value)); show(); } },
    h('h2', {}, 'Daily goal'), h('div', { class: 'row' }, input, 'minutes', h('button', { type: 'submit' }, 'Set goal'),
      h('button', { type: 'button', onclick: () => { input.value = ''; save('goalMinutes', null); show(); } }, 'Clear')),
    status);
}
