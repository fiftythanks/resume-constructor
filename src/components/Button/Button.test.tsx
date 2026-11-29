import type { MouseEvent, SubmitEvent } from 'react';

import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import '@testing-library/jest-dom/vitest';

import Button from './Button';

import type { Mock } from 'vitest';

describe('Button', () => {
  let handleClickMock: Mock<(e: MouseEvent<HTMLButtonElement>) => void>;

  beforeEach(() => {
    handleClickMock = vi.fn();
  });

  it('should render with the correct accessible name from its children', () => {
    render(<Button onClick={handleClickMock}>Click me</Button>);

    const btn = screen.getByRole('button', { name: /click me/i });

    expect(btn).toBeInTheDocument();
  });

  it('should use the `aria-label` prop for its accessible name when provided', () => {
    render(
      <Button aria-label="Close Dialog" onClick={handleClickMock}>
        X
      </Button>,
    );

    const btn = screen.getByRole('button', { name: /close dialog/i });

    expect(btn).toBeInTheDocument();
    expect(btn).toHaveTextContent('X');
  });

  it('should call onClick without submitting the form by default', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn((e: SubmitEvent<HTMLFormElement>) =>
      e.preventDefault(),
    );
    render(
      <form onSubmit={onSubmit}>
        <Button onClick={handleClickMock}>Click me</Button>
      </form>,
    );
    const btn = screen.getByRole('button', { name: /click me/i });

    await user.click(btn);

    expect(handleClickMock).toHaveBeenCalledTimes(1);
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('should not activate a disabled button', async () => {
    const user = userEvent.setup();
    render(
      <Button disabled onClick={handleClickMock}>
        Save
      </Button>,
    );
    const button = screen.getByRole('button', { name: 'Save' });

    await user.click(button);

    expect(button).toBeDisabled();
    expect(handleClickMock).not.toHaveBeenCalled();
  });
});
