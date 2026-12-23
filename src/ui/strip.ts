/**
 * The exhibit strip in index.html: one in-page link per exhibit, then the Challenge.
 *
 * Two jobs. It marks the link of the exhibit being read with aria-current="true":
 * the visible exhibit whose top most recently passed a line just under the sticky
 * top bar, where a strip link lands it (scroll-padding-top in style.css).
 *
 * And it keeps every link a real one on the guided route, which removes the expert
 * exhibits from the page. Following a link to one of those switches to the Explore
 * route first, as the exit challenge's revisit links do, so the browser lands on a
 * section that is on the page rather than on nothing.
 */
import { getState, subscribe, update } from './state';

export function initStrip(): void {
  const links = Array.from(document.querySelectorAll<HTMLAnchorElement>('.exhibit-strip a.exhibit-strip-item[href^="#"]'));
  if (links.length === 0) return;

  const targetOf = (link: HTMLAnchorElement): HTMLElement | null => document.getElementById(link.hash.slice(1));

  for (const link of links) {
    // Runs before the browser follows the link, and the route change un-hides the
    // section synchronously, so the jump lands on it.
    link.addEventListener('click', () => {
      if (getState().route === 'guided' && targetOf(link)?.matches('[data-depth="expert"]')) update({ route: 'explore' });
    });
  }

  const mark = (): void => {
    const bar = document.querySelector('.cl-topbar');
    const line = (bar ? bar.getBoundingClientRect().bottom : 0) + 32;
    let current: HTMLAnchorElement | null = null;
    for (const link of links) {
      const target = targetOf(link);
      // A section the guided route has removed has no box and is never current.
      if (!target || target.getClientRects().length === 0) continue;
      if (target.getBoundingClientRect().top <= line) current = link;
    }
    for (const link of links) {
      if (link === current) link.setAttribute('aria-current', 'true');
      else link.removeAttribute('aria-current');
    }
  };

  // Browsers fire scroll at most once per frame, so mark needs no throttle.
  window.addEventListener('scroll', mark, { passive: true });
  window.addEventListener('resize', mark);
  window.addEventListener('hashchange', mark);
  subscribe(mark);
  mark();
}
