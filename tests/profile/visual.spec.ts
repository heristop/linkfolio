import { test, expect, type Page } from "@playwright/test";

/**
 * Waits until two captures taken `gap` apart are identical.
 *
 * `toHaveScreenshot` only needs two matching frames 100ms apart, but WebKit
 * repaints a scaled image at low quality first and swaps in the smooth version
 * about 500ms later. Both frames of the low-quality phase match each other, so
 * the assertion could record either one. A window longer than that timer
 * cannot be satisfied until the final paint has landed.
 */
async function settle(page: Page, gap = 700): Promise<void> {
  let previous = await page.screenshot({ animations: "disabled" });

  await expect
    .poll(
      async () => {
        await page.waitForTimeout(gap);
        const next = await page.screenshot({ animations: "disabled" });
        const same = next.equals(previous);
        previous = next;

        return same;
      },
      { timeout: 15_000, intervals: [0] },
    )
    .toBe(true);
}

/**
 * Visual regression for the card itself, run against the default build — the
 * one a fork deploys. The showcase site's /demo renders the same component
 * behind a flag only this project's own deployment sets, so a baseline taken
 * there guards the marketing route rather than the product.
 */
for (const colorScheme of ["light", "dark"] as const) {
  test.describe(colorScheme, () => {
    // Emulated before the page loads, not switched on a loaded one. WebKit
    // re-runs `srcset` selection when the colour scheme changes and fetches a
    // different candidate in the background, so a re-themed page settled on
    // whichever resolution happened to be painted: two stable renders, picked
    // at random. Loading each scheme fresh lets the image wait below cover the
    // candidate that is actually used.
    test.use({ colorScheme });

    test("the profile card renders as expected", async ({ page }) => {
      await capture(page, colorScheme);
    });
  });
}

async function capture(page: Page, colorScheme: string): Promise<void> {
  await page.goto("/");

  // Cards are revealed by an IntersectionObserver, which Playwright's
  // animation-disabling does not stop: it changes classes from JS, so the
  // capture can land mid-reveal and the baseline never settles.
  //
  // Waiting only for cards 10% inside the viewport — the observer's own
  // trigger — leaves the band between there and the bottom edge undecided:
  // those cards are painted in the screenshot but nothing waits for them, so
  // the two tiles on the fold flipped between blank and painted from run to
  // run, on both platforms. Scrolling to the end and back settles every card
  // instead. The observer unobserves each one as it reveals, so the state
  // sticks, and the page ends at the scroll position it is captured at.
  //
  // The wait happens at the bottom, not after scrolling back. A fixed pause
  // there was not always long enough for WebKit on a loaded CI runner to run
  // the observer, and once back at the top every card below the fold is
  // outside the reveal margin again: nothing would ever reveal it.
  //
  // The scroll is repeated on every check rather than issued once: a jump made
  // before hydration attaches the observer, or undone by the router restoring
  // the scroll position, would otherwise leave cards waiting forever.
  await expect
    .poll(
      () =>
        page.evaluate(() => {
          globalThis.scrollTo({
            top: document.body.scrollHeight,
            behavior: "instant",
          });

          return document.querySelectorAll(".network:not(.is-revealed)").length;
        }),
      { timeout: 10_000 },
    )
    .toBe(0);

  await page.evaluate(() =>
    globalThis.scrollTo({ top: 0, behavior: "instant" }),
  );

  // A revealed card is not a painted one: only the first four pictures are
  // fetched eagerly, and the rest were pulled in by the scroll above. Both a
  // blank and a painted frame hold still long enough to look settled, so
  // `toHaveScreenshot` would otherwise record whichever it found.
  await expect
    .poll(
      () =>
        page.evaluate(
          () =>
            [...document.querySelectorAll("img")].filter(
              // `complete` alone is also true for an image that failed, which
              // would wait out the timeout and then compare against a broken
              // frame instead of failing on the cause.
              (image) => !(image.complete && image.naturalWidth > 0),
            ).length,
        ),
      { timeout: 10_000 },
    )
    .toBe(0);

  // Decoding is separate from loading: a loaded image can still be painted
  // from a partial decode on the first frames.
  await page.evaluate(() =>
    Promise.all([...document.images].map((image) => image.decode())),
  );

  await settle(page);
  await expect(page).toHaveScreenshot(`${colorScheme}.png`);
}
