import type { SubmitEvent } from 'react';

import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import '@testing-library/jest-dom/vitest';

import AppbarIconButton from './AppbarIconButton';

import type { AppbarIconButtonProps } from './AppbarIconButton';

describe('AppbarIconButton', () => {
  const getProps = (
    overrides: Partial<AppbarIconButtonProps> = {},
  ): AppbarIconButtonProps => ({
    /**
     * NOTE: If you decide to make this prop `undefined` by default, make sure
     * you update tests that rely on the default value being defined. There are
     * at least two such tests.
     */
    alt: 'Alternative text',
    onClick: vi.fn(),
    iconSrc: 'path/to/icon.jpg',
    ...overrides,
  });

  it('should render with an accessible name', () => {
    const props = getProps();
    render(<AppbarIconButton {...props} />);

    const btn = screen.getByRole('button', { name: props.alt! });

    expect(btn).toBeInTheDocument();
  });

  it('should use the `aria-label` prop for its accessible name when provided', () => {
    const props = getProps({ 'aria-label': 'Close Dialog' });
    render(<AppbarIconButton {...props} />);

    const btn = screen.getByRole('button', { name: props['aria-label']! });

    expect(btn).toBeInTheDocument();
  });

  it('should render the correct icon', () => {
    const props = getProps();
    render(<AppbarIconButton {...props} />);

    const icon = screen.getByAltText(props.alt!);

    expect(icon).toHaveAttribute('src', props.iconSrc);
  });

  it('should call onClick without submitting the form by default', async () => {
    const props = getProps();
    const user = userEvent.setup();
    const onSubmit = vi.fn((e: SubmitEvent<HTMLFormElement>) =>
      e.preventDefault(),
    );
    render(
      <form onSubmit={onSubmit}>
        <AppbarIconButton {...props} />
      </form>,
    );
    const btn = screen.getByRole('button', { name: 'Alternative text' });
    await user.click(btn);

    expect(props.onClick).toHaveBeenCalledTimes(1);
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('should not activate a disabled icon button', async () => {
    const props = getProps({ disabled: true });
    const user = userEvent.setup();
    render(<AppbarIconButton {...props} />);
    const button = screen.getByRole('button', { name: 'Alternative text' });

    await user.click(button);

    expect(button).toBeDisabled();
    expect(props.onClick).not.toHaveBeenCalled();
  });

  it('should apply the large icon modifier class when `largeIcon` is true', () => {
    // Arrange
    const props = getProps({ largeIcon: true });

    // Act
    render(<AppbarIconButton {...props} />);

    // Assert
    const icon = screen.getByRole('img');

    expect(icon).toHaveClass('AppbarIconButton-Icon_large');
  });

  it('should not apply the large icon modifier class by default', () => {
    // Arrange
    const props = getProps();

    // Act
    render(<AppbarIconButton {...props} />);

    // Assert
    const icon = screen.getByRole('img');

    expect(icon).not.toHaveClass('AppbarIconButton-Icon_large');
  });
});
