import {act, createElement} from 'react';
import {createRoot} from 'react-dom/client';
import type {Root} from 'react-dom/client';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {message} from '../../localization';
import {CardShell} from './CardShell';

(globalThis as {IS_REACT_ACT_ENVIRONMENT?: boolean}).IS_REACT_ACT_ENVIRONMENT = true;

let host: HTMLDivElement;
let root: Root;
const handlers = {onFold: vi.fn(), onReset: vi.fn(), onDragMove: vi.fn(), onDrop: vi.fn(), onDragCancel: vi.fn(), onPickup: vi.fn()};

function render() {
  act(() => {
    root.render(createElement(CardShell, {
      id: 'readouts', title: message('shell_card_readouts'), rect: {x: 20, y: 30, w: 200, h: 120}, folded: false, resettable: true, ...handlers,
    }, createElement('p', {'data-testid': 'body'}, 'telo')));
  });
}
const q = <T extends Element>(selector: string) => host.querySelector(selector) as T;
function fire(target: Element, type: string, init: MouseEventInit & {key?: string} = {}) {
  act(() => { target.dispatchEvent(new MouseEvent(type, {bubbles: true, cancelable: true, ...init})); });
}
function key(target: Element, k: string, shiftKey = false) {
  act(() => { target.dispatchEvent(new KeyboardEvent('keydown', {key: k, shiftKey, bubbles: true, cancelable: true})); });
}

beforeEach(() => {
  Object.values(handlers).forEach(fn => fn.mockClear());
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.unstubAllGlobals();
});

describe('CardShell', () => {
  it('positions by transform from the rect', () => {
    render();
    const card = q<HTMLElement>('[data-card-id="readouts"]');
    expect(card.style.transform).toBe('translate(20px, 30px)');
    expect(card.style.width).toBe('200px');
  });

  it('starts no drag below the 4 px threshold and one above it', () => {
    render();
    const head = q<HTMLElement>('[data-card-head]');
    fire(head, 'pointerdown', {clientX: 50, clientY: 50});
    fire(head, 'pointermove', {clientX: 53, clientY: 50});
    expect(handlers.onDragMove).not.toHaveBeenCalled();
    fire(head, 'pointerup', {clientX: 53, clientY: 50});
    expect(handlers.onDrop).not.toHaveBeenCalled();

    fire(head, 'pointerdown', {clientX: 50, clientY: 50});
    fire(head, 'pointermove', {clientX: 55, clientY: 50});
    expect(handlers.onDragMove).toHaveBeenCalledWith({x: 55, y: 50});
    expect(q<HTMLElement>('[data-card-id]').style.transform).toBe('translate(25px, 30px)');
    fire(head, 'pointerup', {clientX: 55, clientY: 50});
    expect(handlers.onDrop).toHaveBeenCalledWith({x: 55, y: 50});
  });

  it('starts a pointer drag from the grip button, but not from the fold and reset buttons', () => {
    render();
    const grip = q<HTMLElement>('.board-card-grip');
    fire(grip, 'pointerdown', {clientX: 30, clientY: 40});
    fire(grip, 'pointermove', {clientX: 60, clientY: 40});
    expect(handlers.onDragMove).toHaveBeenCalledWith({x: 60, y: 40});
    fire(grip, 'pointerup', {clientX: 60, clientY: 40});
    expect(handlers.onDrop).toHaveBeenCalledWith({x: 60, y: 40});

    handlers.onDragMove.mockClear();
    const others = [...host.querySelectorAll<HTMLElement>('.board-card-head button:not(.board-card-grip)')];
    expect(others.length).toBe(2);
    for (const button of others) {
      fire(button, 'pointerdown', {clientX: 30, clientY: 40});
      fire(button, 'pointermove', {clientX: 90, clientY: 40});
      expect(handlers.onDragMove).not.toHaveBeenCalled();
    }
  });

  it('shows the reset button only when the card has a stored place or fold', () => {
    const show = (resettable?: boolean) => act(() => {
      root.render(createElement(CardShell, {id: 'readouts', title: message('shell_card_readouts'), rect: {x: 0, y: 0, w: 200, h: 120}, folded: false, resettable, ...handlers}, 'x'));
    });
    show();
    expect(host.querySelector('.board-card-reset')).toBeNull();
    show(true);
    expect(host.querySelector('.board-card-reset')).not.toBeNull();
  });

  it('keeps reset\'s place in the head when it is not offered, so the fold button never shifts', () => {
    const show = (resettable: boolean) => act(() => {
      root.render(createElement(CardShell, {id: 'readouts', title: message('shell_card_readouts'), rect: {x: 0, y: 0, w: 200, h: 120}, folded: false, resettable, ...handlers}, 'x'));
    });
    const slots = () => Array.from(q<HTMLElement>('.board-card-head').children).map(child => child.className);
    show(false);
    const without = slots();
    expect(without).toContain('board-card-reset-slot');
    show(true);
    const withReset = slots();
    expect(withReset.length).toBe(without.length);
    expect(withReset.indexOf('board-card-button board-card-fold')).toBe(without.indexOf('board-card-button board-card-fold'));
  });

  it('names a head icon on keyboard focus and on hover', () => {
    render();
    const reset = q<HTMLElement>('.board-card-reset');
    expect(host.querySelector('.board-card-hint')).toBeNull();
    fire(reset, 'mouseover');
    expect(q<HTMLElement>('.board-card-hint').textContent).toBe(reset.getAttribute('aria-label'));
    fire(q<HTMLElement>('.board-card-head'), 'mouseout');
    act(() => { q<HTMLElement>('.board-card-head').dispatchEvent(new MouseEvent('mouseleave')); });
    const matches = Element.prototype.matches; // jsdom has no :focus-visible; a keyboard focus matches it
    vi.spyOn(Element.prototype, 'matches').mockImplementation(function (this: Element, selector: string) { return selector === ':focus-visible' ? true : matches.call(this, selector); });
    act(() => { q<HTMLElement>('.board-card-fold').focus(); });
    expect(host.querySelector('.board-card-hint')).not.toBeNull();
    act(() => { q<HTMLElement>('.board-card-fold').blur(); });
    expect(host.querySelector('.board-card-hint')).toBeNull();
  });

  it('fades and offers the overflow bar only while the cut body really overflows', () => {
    const sizes = {client: 100, scroll: 300};
    const client = vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockImplementation(() => sizes.client);
    const scroll = vi.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockImplementation(() => sizes.scroll);
    const show = () => act(() => {
      root.render(createElement(CardShell, {id: 'readouts', title: message('shell_card_readouts'), rect: {x: 0, y: 0, w: 200, h: 130}, folded: false, cut: 100, ...handlers}, createElement('p', null, 'telo')));
    });
    show();
    expect(q<HTMLElement>('.board-card-body').hasAttribute('data-more')).toBe(true);
    expect(host.querySelector('.board-card-more')).not.toBeNull();
    sizes.scroll = 100; // the content fits what the layout kept
    act(() => { q<HTMLElement>('.board-card-body').dispatchEvent(new Event('scroll')); });
    expect(q<HTMLElement>('.board-card-body').hasAttribute('data-more')).toBe(false);
    expect(host.querySelector('.board-card-more')).toBeNull();
    client.mockRestore();
    scroll.mockRestore();
  });

  it('hands the focus to the fold button when a reset takes the reset button away', () => {
    const show = (resettable: boolean) => act(() => {
      root.render(createElement(CardShell, {id: 'readouts', title: message('shell_card_readouts'), rect: {x: 0, y: 0, w: 200, h: 120}, folded: false, resettable, ...handlers}, 'x'));
    });
    show(true);
    const reset = q<HTMLButtonElement>('.board-card-reset');
    reset.focus();
    expect(document.activeElement).toBe(reset);
    act(() => { reset.click(); });
    expect(handlers.onReset).toHaveBeenCalledTimes(1);
    show(false); // the card is back at its place: nothing stored, no reset button
    expect(host.querySelector('.board-card-reset')).toBeNull();
    expect(document.activeElement).toBe(q('.board-card-fold'));
  });

  it('renders head actions between title and reset/fold, in tab order, without starting a drag', () => {
    act(() => {
      root.render(createElement(CardShell, {
        id: 'lesson', title: message('shell_card_readouts'), rect: {x: 20, y: 30, w: 200, h: 120}, folded: false, resettable: true, ...handlers,
        headActions: createElement('span', {role: 'button', tabIndex: 0, 'data-testid': 'act'}, 'A'),
      }));
    });
    const labels = [...host.querySelectorAll<HTMLElement>('.board-card-head button, [data-testid="act"]')].map((b) =>
      b.classList.contains('board-card-grip') ? 'grip' : b.dataset.testid === 'act' ? 'act' : b.classList.contains('board-card-fold') ? 'fold' : 'reset');
    // The reset button comes before the fold chevron, so the chevron is the last control of every card.
    expect(labels).toEqual(['grip', 'act', 'reset', 'fold']);
    const title = q<HTMLElement>('.board-card-title');
    expect(title.nextElementSibling?.querySelector('[data-testid="act"]')).not.toBeNull();
    const act1 = q<HTMLElement>('[data-testid="act"]');
    fire(act1, 'pointerdown', {clientX: 30, clientY: 40});
    fire(act1, 'pointermove', {clientX: 90, clientY: 40});
    expect(handlers.onDragMove).not.toHaveBeenCalled();
  });

  it('never starts a drag from the body', () => {
    render();
    const body = q<HTMLElement>('[data-testid="body"]');
    fire(body, 'pointerdown', {clientX: 50, clientY: 90});
    fire(body, 'pointermove', {clientX: 120, clientY: 90});
    fire(body, 'pointerup', {clientX: 120, clientY: 90});
    expect(handlers.onDragMove).not.toHaveBeenCalled();
    expect(handlers.onDrop).not.toHaveBeenCalled();
  });

  it('cancels a pointer drag', () => {
    render();
    const head = q<HTMLElement>('[data-card-head]');
    fire(head, 'pointerdown', {clientX: 0, clientY: 0});
    fire(head, 'pointermove', {clientX: 20, clientY: 0});
    fire(head, 'pointercancel');
    expect(handlers.onDragCancel).toHaveBeenCalledTimes(1);
  });

  it('reports the keyboard pickup point, so the first ArrowRight already moves the card by a step', () => {
    render();
    const grip = q<HTMLElement>('.board-card-grip');
    key(grip, 'Enter');
    expect(handlers.onPickup).toHaveBeenCalledWith({x: 120, y: 90});
    key(grip, 'ArrowRight');
    expect(handlers.onDragMove).toHaveBeenLastCalledWith({x: 130, y: 90});
  });

  it('moves by keyboard: pick up, step 10 and 40, drop, with announcements', () => {
    render();
    const grip = q<HTMLElement>('.board-card-grip');
    const status = q<HTMLElement>('[role="status"]');
    key(grip, 'ArrowRight');
    expect(handlers.onDragMove).not.toHaveBeenCalled();
    key(grip, 'Enter');
    expect(status.textContent).toContain('izbrana za premik');
    key(grip, 'ArrowRight');
    expect(handlers.onDragMove).toHaveBeenLastCalledWith({x: 130, y: 90});
    key(grip, 'ArrowDown', true);
    expect(handlers.onDragMove).toHaveBeenLastCalledWith({x: 130, y: 130});
    key(grip, 'Enter');
    expect(handlers.onDrop).toHaveBeenCalledWith({x: 130, y: 130});
    expect(status.textContent).toContain('je odložena');
  });

  it('cancels a keyboard move with Escape and resets with Home', () => {
    render();
    const grip = q<HTMLElement>('.board-card-grip');
    key(grip, ' ');
    key(grip, 'ArrowLeft');
    key(grip, 'Escape');
    expect(handlers.onDragCancel).toHaveBeenCalledTimes(1);
    expect(handlers.onDrop).not.toHaveBeenCalled();
    expect(q<HTMLElement>('[role="status"]').textContent).toContain('preklican');
    key(grip, 'Home');
    expect(handlers.onReset).toHaveBeenCalledTimes(1);
  });

  it('folds through an aria-expanded toggle and resets from the button', () => {
    render();
    const fold = q<HTMLElement>('.board-card-fold');
    expect(fold.getAttribute('aria-expanded')).toBe('true');
    act(() => fold.click());
    expect(handlers.onFold).toHaveBeenCalledWith(true);
    act(() => q<HTMLElement>('[aria-label^="Vrni kartico"]').click());
    expect(handlers.onReset).toHaveBeenCalledTimes(1);
  });

  it('hides the body when folded and shows an overflow bar only when cut', () => {
    render();
    expect(host.querySelector('.board-card-more')).toBeNull();
    act(() => {
      root.render(createElement(CardShell, {id: 'readouts', title: message('shell_card_readouts'), rect: {x: 0, y: 0, w: 200, h: 80}, folded: false, cut: 80, ...handlers}, 'x'));
    });
    expect(host.querySelector('.board-card-more')).not.toBeNull();
    act(() => {
      root.render(createElement(CardShell, {id: 'readouts', title: message('shell_card_readouts'), rect: {x: 0, y: 0, w: 200, h: 40}, folded: true, ...handlers}, 'x'));
    });
    expect(host.querySelector('.board-card-body')).toBeNull();
    expect(q<HTMLElement>('.board-card-fold').getAttribute('aria-expanded')).toBe('false');
  });

  it('turns the transition off under prefers-reduced-motion', () => {
    vi.stubGlobal('matchMedia', (query: string) => ({matches: query.includes('reduce'), addEventListener: () => undefined, removeEventListener: () => undefined}));
    render();
    expect(q<HTMLElement>('[data-card-id]').style.transition).toBe('none');
  });
});
