// It disallowed using `crypto`, which is well supported.
/* eslint-disable n/no-unsupported-features/node-builtins */

import { render } from 'vitest-browser-react';
import { page, userEvent } from 'vitest/browser';

import BulletPoints from './BulletPoints';

import type { BulletPointsProps } from './BulletPoints';
import type { ItemWithId } from '@/types/resumeData';

const ITEMS: ItemWithId[] = [
  {
    id: crypto.randomUUID(),
    value: 'value 1',
  },
  {
    id: crypto.randomUUID(),
    value: 'value 2',
  },
  {
    id: crypto.randomUUID(),
    value: 'value 3',
  },
];

function getProps(overrides?: Partial<BulletPointsProps>): BulletPointsProps {
  return {
    addItem: () => {},
    data: structuredClone(ITEMS),
    deleteItem(_itemIndex: number) {},
    editItem(_itemIndex: number, _value: string) {},
    legend: 'Some Legend',
    name: 'some-name',
    placeholder1: 'Placeholder 1',
    placeholder2: 'Placeholder 2',
    placeholder3: 'Placeholder 3',
    updateData(_newData: ItemWithId[]) {},
    updateScreenReaderAnnouncement(_announcement: string) {},

    ...overrides,
  };
}

describe('BulletPoints', () => {
  it('should call `updateData` with the reordered bullet points when a bullet point is dragged and dropped onto another bullet point', async () => {
    // Arrange
    const updateDataMock = vi.fn((_newData: ItemWithId[]) => {});
    await render(
      <BulletPoints {...getProps({ updateData: updateDataMock })} />,
    );
    const user = userEvent.setup();

    const firstDragHandle = page.getByRole('button', {
      name: 'Drag bullet point 1',
    });
    const thirdDragHandle = page.getByRole('button', {
      name: 'Drag bullet point 3',
    });

    // Act
    await user.dragAndDrop(firstDragHandle, thirdDragHandle);

    // Assert
    expect(updateDataMock).toHaveBeenCalledTimes(1);
    expect(updateDataMock).toHaveBeenCalledWith([ITEMS[1], ITEMS[2], ITEMS[0]]);
  });

  it('announces a return to the origin after a mid-drag rerender', async () => {
    const updateData = vi.fn();
    const props = getProps({ updateData });
    const view = await render(<BulletPoints {...props} />);
    const user = userEvent.setup();
    const status = page.getByRole('status');
    const firstHandle = page.getByRole('button', {
      name: 'Drag bullet point 1',
    });
    const handle = firstHandle.element();
    if (!(handle instanceof HTMLButtonElement)) {
      throw new Error('Expected Drag bullet point 1 to be a button.');
    }
    handle.focus();
    await expect.element(firstHandle).toHaveFocus();

    let dropped = false;
    try {
      await user.keyboard('{Enter}');
      await expect
        .element(status)
        .toHaveTextContent('Picked up draggable item 1.');

      await user.keyboard('{ArrowDown}');
      const movedToSecond = 'Draggable item 1 was moved over droppable area 2.';
      await expect.element(status).toHaveTextContent(movedToSecond);

      const data = props.data.map((item, index) =>
        index === 2 ? { ...item, value: 'Updated bullet point' } : item,
      );
      await view.rerender(<BulletPoints {...props} data={data} />);
      await expect
        .element(page.getByRole('textbox', { name: 'Bullet point 3' }))
        .toHaveValue('Updated bullet point');
      await expect.element(handle).toBeInTheDocument();
      await expect.element(handle).toHaveAttribute('aria-pressed', 'true');
      await expect.element(status).toHaveTextContent(movedToSecond);

      await user.keyboard('{ArrowUp}');
      try {
        await expect
          .element(status, { timeout: 1500 })
          .toHaveTextContent(
            'Draggable item 1 was moved over droppable area 1.',
          );
      } finally {
        // Confirm the drag reached its origin even if the move was not announced.
        await user.keyboard('{Enter}');
        await expect
          .element(status)
          .toHaveTextContent(
            'Draggable item 1 was dropped over droppable area 1',
          );
        dropped = true;
        expect(updateData).not.toHaveBeenCalled();
      }
    } finally {
      if (!dropped) await user.keyboard('{Escape}');
    }
  });
});
