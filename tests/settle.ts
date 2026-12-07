import { expect, type Page } from "@playwright/test";

/**
 * Waits for the entrance to finish: no loading placeholder left, every card
 * already in view revealed, and no finite animation or transition running.
 *
 * A fixed pause only holds while the machine is idle. Under parallel load the
 * fade outlasts it, and whatever is measured next — an opacity, a contrast
 * ratio — catches a card halfway. Cards and animations are both checked, as
 * either alone passes too early: before the observer fires there is nothing
 * running yet, and a revealed card is still fading for another half second.
 *
 * "In view" uses the observer's own bottom edge (10% inset), so a card it is
 * deliberately holding back is not waited for. Infinite animations, such as a
 * blinking caret, never finish and are ignored — which is why the route's
 * loading skeleton is checked separately: it only pulses, so without the
 * `aria-busy` check a page still streaming in would count as settled.
 */
export async function waitForEntrance(page: Page): Promise<void> {
  await expect
    .poll(
      () =>
        page.evaluate(() => {
          const limit = globalThis.innerHeight * 0.9;
          const pending = [
            ...document.querySelectorAll(".network:not(.is-revealed)"),
          ].filter((card) => card.getBoundingClientRect().top < limit).length;

          const running = document
            .getAnimations()
            .filter(
              (animation) =>
                animation.playState === "running" &&
                animation.effect?.getTiming().iterations !== Infinity,
            ).length;

          const busy = document.querySelectorAll('[aria-busy="true"]').length;

          return busy + pending + running;
        }),
      { timeout: 10_000 },
    )
    .toBe(0);
}
