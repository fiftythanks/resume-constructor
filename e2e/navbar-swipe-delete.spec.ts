import { expect, test } from '@playwright/test';

import type { CDPSession, Locator } from '@playwright/test';

test.use({ viewport: { width: 320, height: 568 } });

type Point = { x: number; y: number };

async function touchTab(cdp: CDPSession, tab: Locator) {
  const { x, y } = await tab.evaluate((el) => {
    const box = el.getBoundingClientRect();
    return {
      x: Math.round(box.left + box.width / 2),
      y: Math.round(box.top + box.height / 2),
    };
  });
  await cdp.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [{ id: 1, x, y }],
  });
  return {
    move(dx: number, dy = 0) {
      return cdp.send('Input.dispatchTouchEvent', {
        type: 'touchMove',
        touchPoints: [{ id: 1, x: x + dx, y: y + dy }],
      });
    },
    addFinger(extra: Point) {
      return cdp.send('Input.dispatchTouchEvent', {
        type: 'touchStart',
        touchPoints: [
          { id: 1, x, y },
          { id: 2, ...extra },
        ],
      });
    },
    release(cancel = false) {
      return cdp.send('Input.dispatchTouchEvent', {
        type: cancel ? 'touchCancel' : 'touchEnd',
        touchPoints: [],
      });
    },
  };
}

test('only a deliberate right swipe in edit mode deletes its section', async ({
  page,
  context,
}) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Toolbar', exact: true }).tap();
  await page.getByRole('button', { name: 'Fill All' }).tap();
  const toggle = page.getByRole('button', { name: 'Navigation', exact: true });
  if ((await toggle.getAttribute('aria-expanded')) === 'false') {
    await toggle.tap();
  }
  const nav = page.getByRole('navigation', { name: 'Navigation' });
  const education = nav.getByRole('tab', { name: 'Education' });
  const personal = nav.getByRole('tab', { name: 'Personal Details' });
  const ids = () =>
    nav.getByRole('tab').evaluateAll((tabs) => tabs.map((tab) => tab.id));
  const original = [
    'personal',
    'links',
    'skills',
    'experience',
    'projects',
    'education',
    'certifications',
  ];
  const cdp = await context.newCDPSession(page);
  const edit = nav.getByRole('button', { name: 'Toggle Editor Mode' });
  await expect(edit).toBeVisible();
  await nav.evaluate((el) =>
    Promise.all(el.getAnimations().map((animation) => animation.finished)),
  );

  const normal = await touchTab(cdp, education);
  await normal.move(80);
  await normal.release();
  await expect.poll(ids).toEqual(original);
  await edit.press('Enter');
  await expect(edit).toHaveAttribute('aria-pressed', 'true');

  for (const dx of [32, -20]) {
    const swipe = await touchTab(cdp, education);
    await swipe.move(dx);
    await swipe.release();
    await expect.poll(ids).toEqual(original);
  }
  const badge = nav.getByRole('button', { name: 'Delete Education' });
  const appearance = () =>
    Promise.all(
      [education, badge].map((control) =>
        control.evaluate((el) => {
          const box = el.getBoundingClientRect();
          const x = box.left + box.width / 2;
          const y = box.top + box.height / 2;
          let opacity = 1;
          for (let node: Element | null = el; node; node = node.parentElement) {
            opacity *= Number(getComputedStyle(node).opacity);
          }
          return {
            x:
              document.elementFromPoint(x, y)?.closest('button') === el
                ? Math.round(x)
                : null,
            opacity,
          };
        }),
      ),
    );
  const resting = await appearance();
  const expectSwipe = (dx: number, opacity: number) =>
    expect.poll(appearance).toEqual(
      resting.map(({ x }) => ({
        x: Number(x) + dx,
        opacity: opacity === 0 ? 0 : expect.closeTo(opacity, 2),
      })),
    );

  expect(resting.map(({ x }) => x)).not.toContain(null);
  const tabWidth = await education.evaluate((tab) => tab.clientWidth);
  const retreat = await touchTab(cdp, education);
  await retreat.move(tabWidth);
  await expectSwipe(tabWidth, 0.5);
  await retreat.move(2 * tabWidth);
  await expectSwipe(2 * tabWidth, 0);
  await retreat.move(3 * tabWidth);
  await expectSwipe(3 * tabWidth, 0);
  await retreat.move(tabWidth / 2);
  await expectSwipe(tabWidth / 2, 0.75);
  await retreat.release();
  await expectSwipe(0, 1);
  const cancelled = await touchTab(cdp, education);
  await cancelled.move(2 * tabWidth);
  await expectSwipe(2 * tabWidth, 0);
  await cancelled.release(true);
  await expectSwipe(0, 1);
  const protectedTab = await touchTab(cdp, personal);
  await protectedTab.move(80);
  await protectedTab.release();
  const multi = await touchTab(cdp, education);
  await multi.addFinger({ x: 230, y: 200 });
  await multi.move(80);
  await multi.release();
  await expect.poll(ids).toEqual(original);

  const reorder = await touchTab(cdp, education);
  const nativeMenuAllowed = await education
    .getByRole('img')
    .evaluate((icon) =>
      icon.dispatchEvent(
        new MouseEvent('contextmenu', { bubbles: true, cancelable: true }),
      ),
    );
  expect.soft(nativeMenuAllowed, 'long-press image menu').toBe(false);
  await reorder.move(12, -10);
  await reorder.move(1, -14);
  await reorder.move(2, -52);
  await reorder.move(75, -52);
  await expect(
    page.getByText(
      'Draggable item education was moved over droppable area projects.',
      { exact: true },
    ),
  ).toBeAttached();
  await reorder.release();
  await expect
    .poll(ids)
    .toEqual([
      'personal',
      'links',
      'skills',
      'experience',
      'education',
      'projects',
      'certifications',
    ]);

  const remove = await touchTab(cdp, education);
  await remove.move(20);
  await remove.move(80, 3);
  await expect(education).toBeVisible();
  await remove.release();
  await expect.poll(ids).toEqual(original.filter((id) => id !== 'education'));
  await expect(
    nav.getByRole('button', { name: 'Delete Projects' }),
  ).toBeFocused();
});
