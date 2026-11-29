import { expect, test } from '@playwright/test';

const sections = [
  'Personal Details',
  'Links',
  'Technical Skills',
  'Work Experience',
  'Projects',
  'Education',
  'Certifications',
];

for (const viewport of [
  { width: 320, height: 640 },
  { width: 1024, height: 900 },
]) {
  test.describe(`${viewport.width} × ${viewport.height}`, () => {
    test.use({ viewport });

    test('Delete has a separate touch target from its section tab', async ({
      page,
    }) => {
      await page.goto('/');
      const toolbar = page.getByRole('button', { name: 'Toolbar' });
      if ((await toolbar.getAttribute('aria-expanded')) === 'false') {
        await toolbar.tap();
      }
      await page
        .getByRole('toolbar', { name: 'Toolbar' })
        .getByRole('button', { name: 'Fill All' })
        .tap();

      const toggleNavbar = page.getByRole('button', { name: 'Navigation' });
      if ((await toggleNavbar.getAttribute('aria-expanded')) === 'false') {
        await toggleNavbar.tap();
      }
      const navbar = page.getByRole('navigation', { name: 'Navigation' });
      const editorMode = navbar.getByRole('button', {
        name: 'Toggle Editor Mode',
      });
      // Playwright waits for the moving control to settle before tapping it.
      await editorMode.tap();
      await expect(editorMode).toHaveAttribute('aria-pressed', 'true');

      const tabs = navbar.getByRole('tab');
      const deleteButton = (name: string) =>
        navbar.getByRole('button', { name: `Delete ${name}`, exact: true });
      const tabNames = () =>
        tabs.evaluateAll((elements) =>
          elements.map((element) => element.getAttribute('aria-label')),
        );
      await expect.poll(tabNames).toEqual(sections);
      await expect(deleteButton('Personal Details')).toHaveCount(0);

      for (const name of sections.slice(1)) {
        const remove = deleteButton(name);
        const targets = await remove.evaluate((button, tabName) => {
          const tab = button.parentElement?.querySelector('button[role="tab"]');
          if (
            !(tab instanceof HTMLButtonElement) ||
            tab.getAttribute('aria-label') !== tabName
          ) {
            throw new Error(`Missing section tab: ${tabName}`);
          }
          const tabBox = tab.getBoundingClientRect();
          const box = button.getBoundingClientRect();
          const tabY = tabBox.top + tabBox.height / 2;
          const hitsButton = (x: number, y: number, expected: Element) =>
            document.elementFromPoint(x, y)?.closest('button') === expected;

          return {
            size: [box.width, box.height],
            withinViewport:
              box.left >= 0 &&
              box.top >= 0 &&
              box.right <= window.innerWidth &&
              box.bottom <= window.innerHeight,
            gap: box.left - tabBox.right,
            tabSize: [tab.offsetWidth, tab.offsetHeight],
            tabHits: [tabBox.left + tabBox.width / 2, tabBox.right - 4].map(
              (x) => hitsButton(x, tabY, tab),
            ),
            deleteHits: [
              hitsButton(
                box.left + box.width / 2,
                box.top + box.height / 2,
                button,
              ),
              hitsButton(box.left + 4, box.top + 4, button),
              hitsButton(box.right - 4, box.top + 4, button),
              hitsButton(box.left + 4, box.bottom - 4, button),
              hitsButton(box.right - 4, box.bottom - 4, button),
            ],
          };
        }, name);

        expect(targets.size, `${name} Delete target`).toEqual([44, 44]);
        expect(targets.withinViewport).toBe(true);
        expect(targets.gap).toBeGreaterThan(0);
        expect(Math.min(...targets.tabSize)).toBeGreaterThanOrEqual(44);
        expect(targets.tabHits).toEqual([true, true]);
        expect(targets.deleteHits).toEqual([true, true, true, true, true]);
      }

      const education = await navbar
        .getByRole('tab', { name: 'Education' })
        .boundingBox();
      const deleteEducation = await deleteButton('Education').boundingBox();
      if (!education || !deleteEducation) {
        throw new Error('Missing Education targets');
      }
      await page.touchscreen.tap(
        education.x + education.width - 4,
        education.y + education.height / 2,
      );
      await expect.poll(tabNames).toEqual(sections);

      // The drag sensor suppresses clicks for 50 ms after the tab tap.
      await page.waitForTimeout(100);
      await page.touchscreen.tap(deleteEducation.x + 4, deleteEducation.y + 4);
      await expect
        .poll(tabNames)
        .toEqual(sections.filter((name) => name !== 'Education'));

      await editorMode.tap();
      await expect(
        navbar.getByRole('button', { name: /^Delete / }),
      ).toHaveCount(0);
      const links = await navbar
        .getByRole('tab', { name: 'Links' })
        .boundingBox();
      if (!links) throw new Error('Missing Links tab');
      await page.touchscreen.tap(
        links.x + links.width / 2,
        links.y + links.height / 2,
      );
      await expect(page.getByRole('tabpanel', { name: 'Links' })).toBeVisible();
    });
  });
}
