/**
 * @typedef {import('playwright-core').Page} Page
 * @typedef {{
 *   testid: string,
 *   tag: string,
 *   role: string | null,
 *   text: string,
 *   visible: boolean,
 * }} TestIdRegion
 */

/**
 * Collect data-testid regions from the page or a scoped root selector.
 *
 * @param {Page} page
 * @param {string | null | undefined} rootSelector
 * @returns {Promise<TestIdRegion[]>}
 */
async function collectTestIdRegions(page, rootSelector) {
  return page.evaluate((selector) => {
    /** @type {Element[]} */
    let elements;
    if (selector) {
      const root = document.querySelector(selector);
      if (!root) return [];
      elements = [
        ...(root.matches('[data-testid]') ? [root] : []),
        ...root.querySelectorAll('[data-testid]'),
      ];
    } else {
      elements = [...document.querySelectorAll('[data-testid]')];
    }

    return elements.map((el) => ({
      testid: el.getAttribute('data-testid') ?? '',
      tag: el.tagName.toLowerCase(),
      role: el.getAttribute('role'),
      text: (el.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 200),
      visible: !!(
        (el instanceof HTMLElement && (el.offsetWidth || el.offsetHeight)) ||
        el.getClientRects().length
      ),
    }));
  }, rootSelector ?? null);
}

/**
 * Capture an ARIA accessibility tree snapshot as YAML for agent-readable
 * output.
 *
 * @param {Page} page
 * @param {{ selector?: string }} [options]
 * @returns {Promise<string>}
 */
async function captureAriaSnapshot(page, options = {}) {
  const locator = options.selector
    ? page.locator(options.selector).first()
    : page.locator('body');

  return locator.ariaSnapshot({ mode: 'ai' });
}

/**
 * Build a combined page snapshot from title, URL, data-testid regions, and ARIA
 * tree.
 *
 * @param {Page} page
 * @param {{ selector?: string }} [options]
 * @returns {Promise<{
 *   title: string,
 *   url: string,
 *   testIds: TestIdRegion[],
 *   ariaYaml: string
 * }>}
 */
export async function buildPageSnapshot(page, options = {}) {
  const url = page.url();
  const [title, testIds, ariaYaml] = await Promise.all([
    page.title(),
    collectTestIdRegions(page, options.selector),
    captureAriaSnapshot(page, options),
  ]);

  return {
    title,
    url,
    testIds: testIds.filter((region) => region.testid.length > 0),
    ariaYaml,
  };
}
