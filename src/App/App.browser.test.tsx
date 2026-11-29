import { render } from 'vitest-browser-react';
import { page, userEvent } from 'vitest/browser';

import sectionTitles from '@/utils/sectionTitles';

import App from './App';

async function renderApp() {
  await render(<div id="popup-root" />);
  await render(<App />);
}

async function renderAppWithNavbarAndControlsExpanded() {
  await renderApp();
  const user = userEvent.setup();

  const toggleNavbarBtn = page.getByRole('button', {
    name: 'Navigation',
  });

  await user.click(toggleNavbarBtn);

  const navbar = page.getByRole('navigation', { name: 'Navigation' });

  const toggleEditorModeBtn = page.getByRole('button', {
    name: 'Toggle Editor Mode',
  });

  const toggleControlsBtn = page.getByRole('button', {
    name: 'Toolbar',
  });

  await user.click(toggleControlsBtn);

  const fillAllBtn = page.getByRole('button', { name: 'Fill All' });

  return {
    fillAllBtn,
    navbar,
    toggleEditorModeBtn,
    user,
  };
}

describe('App', () => {
  describe("Tabbing to tabpanels' first tabbable elements", () => {
    it.each(Object.values(sectionTitles))(
      "should focus the %s tabpanel's first tabbable element when the user presses Tab while focused on the corresponding tab",
      async (sectionTitle) => {
        // ARRANGE
        const { fillAllBtn, navbar, user } =
          await renderAppWithNavbarAndControlsExpanded();

        await user.click(fillAllBtn);
        const tab = navbar.getByRole('tab', { name: sectionTitle });
        await user.click(tab);

        // ACT
        await user.keyboard('{Tab}');

        // ASSERT
        const tabpanel = page.getByRole('tabpanel', { name: sectionTitle });
        const rawFirstTabbable = tabpanel
          .element()
          .querySelector('button, input, textarea');
        const firstTabbable =
          rawFirstTabbable instanceof HTMLElement ? rawFirstTabbable : null;
        await expect.element(firstTabbable).toHaveFocus();
      },
    );
  });

  describe('AppLayout', () => {
    it('opens the navbar when the pointer moves inside its icon before release', async () => {
      await renderApp();
      const toggle = page.getByRole('button', { name: 'Navigation' });
      const icon = toggle.getByRole('img');

      await userEvent.pointer([
        { target: icon, coords: { x: 5, y: 10 }, keys: '[MouseLeft>]' },
        { target: icon, coords: { x: 15, y: 10 }, keys: '[/MouseLeft]' },
      ]);

      await expect.element(toggle).toHaveAttribute('aria-expanded', 'true');
    });

    describe('Navbar focus restoration', () => {
      it('returns focus to Add Sections when the popup is closed', async () => {
        await renderApp();
        const user = userEvent.setup();
        await user.click(page.getByRole('button', { name: 'Navigation' }));

        const trigger = page.getByRole('button', { name: 'Add Sections' });
        await user.click(trigger);
        const popup = page.getByRole('dialog', { name: 'Add Sections' });
        const dialog = popup.element();
        await user.click(popup.getByRole('button', { name: 'Close Popup' }));

        await expect.element(dialog).not.toHaveAttribute('open');
        await expect.element(trigger).toHaveFocus();
      });

      it('focuses the last appended tab when Add All Sections removes the trigger', async () => {
        await renderApp();
        const user = userEvent.setup();
        await user.click(page.getByRole('button', { name: 'Navigation' }));

        const trigger = page.getByRole('button', { name: 'Add Sections' });
        await user.click(trigger);
        const popup = page.getByRole('dialog', { name: 'Add Sections' });
        const dialog = popup.element();
        await user.click(
          popup.getByRole('button', { name: 'Add Certifications' }),
        );
        await user.click(
          popup.getByRole('button', { name: 'Add All Sections' }),
        );

        await expect.element(dialog).not.toHaveAttribute('open');
        await expect.element(trigger).not.toBeInTheDocument();
        await expect
          .element(page.getByRole('tab', { name: 'Education' }))
          .toHaveFocus();
      });

      it('focuses the matching tab when Escape removes a focused delete button', async () => {
        const { fillAllBtn, navbar, toggleEditorModeBtn, user } =
          await renderAppWithNavbarAndControlsExpanded();
        await user.click(fillAllBtn);
        await user.click(navbar.getByRole('tab', { name: 'Personal Details' }));
        await user.click(toggleEditorModeBtn);
        const deleteEducation = navbar.getByRole('button', {
          name: 'Delete Education',
        });
        const deleteButton = deleteEducation.element();
        if (!(deleteButton instanceof HTMLButtonElement)) {
          throw new Error('Expected Delete Education to be a button.');
        }
        deleteButton.focus();
        await expect.element(deleteEducation).toHaveFocus();

        await user.keyboard('{Escape}');

        await expect
          .element(toggleEditorModeBtn)
          .toHaveAttribute('aria-pressed', 'false');
        await expect.element(deleteEducation).not.toBeInTheDocument();
        await expect
          .element(navbar.getByRole('tab', { name: 'Education' }))
          .toHaveFocus();
      });
    });

    describe('Section tab reordering', () => {
      it('should reorder section tabs when a draggable tab is dragged and dropped onto another draggable tab in editor mode', async () => {
        // ARRANGE
        const { fillAllBtn, navbar, toggleEditorModeBtn, user } =
          await renderAppWithNavbarAndControlsExpanded();

        await user.click(fillAllBtn);
        await user.click(toggleEditorModeBtn);

        const sourceTab = navbar.getByRole('tab', {
          name: sectionTitles.education,
        });
        const targetTab = navbar.getByRole('tab', {
          name: sectionTitles.skills,
        });

        // ACT
        // Wait for the navbar's slide-in transition to settle.
        await navbar.hover();
        // `force: true` skips Playwright's stability check while the tabs shake.
        await sourceTab.hover({ force: true });
        await user.pointer('[MouseLeft>]');
        try {
          await targetTab.hover({ force: true });
          // Wait for `dnd-kit` to recognise the target before releasing.
          await expect
            .element(
              page.getByText(
                'Draggable item education was moved over droppable area skills.',
              ),
            )
            .toBeInTheDocument();
        } finally {
          await user.pointer('[/MouseLeft]');
        }

        // ASSERT
        const tabIds = navbar
          .getByRole('tab')
          .all()
          .map((tab) => tab.element().id);

        expect(tabIds).toEqual([
          'personal',
          'links',
          'education',
          'skills',
          'experience',
          'projects',
          'certifications',
        ]);
      });
    });
  });
});
