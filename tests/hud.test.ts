import test from 'node:test';
import assert from 'node:assert/strict';
import { createHud, formatTime } from '../src/ui/hud.ts';
import { createGame } from '../src/game/simulation.ts';
import { DESERT_LEVEL } from '../src/levels/desert.ts';

// A tiny DOM double keeps these tests independent of browsers and extra packages.
function fixture() {
  let mutations = 0;
  class Element {
    private content = '';
    children: Element[] = [];
    attributes = new Map<string, string>();
    classes = new Set<string>();
    dataset = new Proxy<Record<string, string>>({}, { set(target, key: string, value: string) { mutations++; target[key] = value; return true; } });
    style = new Proxy<Record<string, string>>({}, { set(target, key: string, value: string) { mutations++; target[key] = value; return true; } });
    classList = {
      contains: (name: string) => this.classes.has(name),
      toggle: (name: string, enabled: boolean) => { mutations++; if (enabled) this.classes.add(name); else this.classes.delete(name); },
    };
    get textContent(): string { return this.children.length ? this.children.map(node => node.textContent).join('') : this.content; }
    set textContent(value: string) { mutations++; this.content = value; }
    getAttribute(name: string) { return this.attributes.get(name) ?? null; }
    setAttribute(name: string, value: string) { mutations++; this.attributes.set(name, value); }
    replaceChildren(...children: Element[]) { mutations++; this.children = children; }
  }
  const elements = new Map(['timer', 'thrust', 'route-fill', 'route-dino', 'route-progress'].map(id => [id, new Element()]));
  const document = { getElementById(id: string) {
    assert.ok(elements.has(id), `HUD must not request a removed element: ${id}`);
    return elements.get(id)!;
  } };
  const hud = createHud(document as unknown as Document), state = createGame(DESERT_LEVEL.course);
  return { hud, state, element: document.getElementById, mutations: () => mutations };
}

test('HUD does not mutate unchanged values even over many rendered frames', () => {
  const f = fixture(); f.hud.update(f.state, DESERT_LEVEL.course, 0);
  const initial = f.mutations();
  for (let i = 1; i < 120; i++) f.hud.update(f.state, DESERT_LEVEL.course, i * 1000 / 60);
  assert.equal(f.mutations(), initial);
});

test('HUD throttles text but keeps route movement smooth', () => {
  const f = fixture(); f.hud.update(f.state, DESERT_LEVEL.course, 0);
  f.state.elapsed = 1; f.state.z = 100;
  f.hud.update(f.state, DESERT_LEVEL.course, 10);
  assert.equal(f.element('timer').textContent, '00:00.0');
  assert.ok(parseFloat(f.element('route-fill').style.width) > 0);
  assert.equal(f.element('route-dino').style.left, f.element('route-fill').style.width);
  f.hud.update(f.state, DESERT_LEVEL.course, 50);
  assert.equal(f.element('timer').textContent, '00:01.0');
  assert.equal(f.element('route-progress').getAttribute('aria-valuenow'),
    String(Math.round(parseFloat(f.element('route-fill').style.width))));
});

test('HUD immediately reflects overheat and recovery on the touch button without a heat panel', () => {
  const f = fixture(); f.hud.update(f.state, DESERT_LEVEL.course, 0);
  f.state.fire.phase = 'penalty';
  f.hud.update(f.state, DESERT_LEVEL.course, 1);
  assert.equal(f.element('thrust').getAttribute('aria-disabled'), 'true');
  assert.equal(f.element('thrust').classList.contains('locked'), true);
  f.state.fire.phase = 'ready'; f.state.fire.releaseRequired = true;
  f.hud.update(f.state, DESERT_LEVEL.course, 2);
  assert.equal(f.element('thrust').getAttribute('aria-disabled'), 'false');
  assert.equal(f.element('thrust').classList.contains('locked'), false);
});

test('HUD clamps route progress at the start and finish, including after respawn', () => {
  const f = fixture();
  for (const [z, expected] of [
    [DESERT_LEVEL.course.definition.startZ - 10, '0'],
    [DESERT_LEVEL.course.definition.finishZ + 10, '100'],
    [DESERT_LEVEL.course.definition.startZ, '0'],
  ]) {
    f.state.z = Number(z); f.hud.update(f.state, DESERT_LEVEL.course, f.state.z * 100);
    assert.equal(f.element('route-fill').style.width, `${expected}%`);
    assert.equal(f.element('route-dino').style.left, `${expected}%`);
  }
});

test('HUD time formatting retains tenths of a second', () => {
  assert.equal(formatTime(0), '00:00.0');
  assert.equal(formatTime(61.25), '01:01.2');
  assert.equal(formatTime(600.5), '10:00.5');
});
