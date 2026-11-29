import { act, renderHook } from '@testing-library/react';

import useDebouncedWindowSize from './useDebouncedWindowSize';

describe('useDebouncedWindowSize', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('should return the initial window size on mount', () => {
    const { result } = renderHook(() => useDebouncedWindowSize());

    expect(result.current).toEqual({
      innerHeight: window.innerHeight,
      innerWidth: window.innerWidth,
      outerHeight: window.outerHeight,
      outerWidth: window.outerWidth,
    });
  });

  it('should wait for the last resize before publishing the latest width', () => {
    const initialWidth = window.innerWidth;
    const { result } = renderHook(() => useDebouncedWindowSize());

    act(() => {
      vi.stubGlobal('innerWidth', initialWidth + 100);
      window.dispatchEvent(new Event('resize'));
      vi.advanceTimersByTime(600);

      vi.stubGlobal('innerWidth', initialWidth + 200);
      window.dispatchEvent(new Event('resize'));
      // The first resize's delay has elapsed, but the second one's has not.
      vi.advanceTimersByTime(500);
    });
    expect(result.current.innerWidth).toBe(initialWidth);

    act(() => {
      vi.runAllTimers();
    });
    expect(result.current.innerWidth).toBe(initialWidth + 200);
  });

  it('should remove the registered resize listener on unmount', () => {
    const add = vi.spyOn(window, 'addEventListener');
    const remove = vi.spyOn(window, 'removeEventListener');
    const { unmount } = renderHook(() => useDebouncedWindowSize());
    const listener = add.mock.calls.find(([event]) => event === 'resize')?.[1];
    expect(listener).toBeTypeOf('function');

    unmount();

    expect(remove).toHaveBeenCalledWith('resize', listener);
  });
});
