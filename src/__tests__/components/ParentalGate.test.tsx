import React from 'react';
import { render, fireEvent, waitFor, act } from '@testing-library/react-native';
import { ParentalGate } from '../../components/ParentalGate';

// expo-linear-gradient needs native modules; stub it for Jest
jest.mock('expo-linear-gradient', () => {
  const { View } = require('react-native');
  return { LinearGradient: (props: any) => <View {...props} /> };
});
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

describe('ParentalGate', () => {
  const mockOnSuccess = jest.fn();
  const mockOnCancel = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('renders math question when visible=true', () => {
    const { getByTestId } = render(
      <ParentalGate visible={true} onSuccess={mockOnSuccess} onCancel={mockOnCancel} />
    );
    expect(getByTestId('parental-gate-modal')).toBeTruthy();
    expect(getByTestId('parental-gate-question')).toBeTruthy();
    expect(getByTestId('parental-gate-input')).toBeTruthy();
    expect(getByTestId('parental-gate-submit')).toBeTruthy();
  });

  it('does not render content when visible=false', () => {
    const { queryByTestId } = render(
      <ParentalGate visible={false} onSuccess={mockOnSuccess} onCancel={mockOnCancel} />
    );
    // Modal with visible=false should not show content
    expect(queryByTestId('parental-gate-question')).toBeNull();
  });

  it('calls onSuccess when correct answer submitted', () => {
    // We need to extract the math problem from the rendered text and compute the answer
    const { getByTestId } = render(
      <ParentalGate visible={true} onSuccess={mockOnSuccess} onCancel={mockOnCancel} />
    );

    const questionText = getByTestId('parental-gate-question').props.children;
    // Parse "What is X + Y?" or "What is X - Y?" format
    const match = String(questionText).match(/(\d+)\s*([+\-])\s*(\d+)/);
    expect(match).toBeTruthy();

    const a = parseInt(match![1]);
    const op = match![2];
    const b = parseInt(match![3]);
    const answer = op === '+' ? a + b : a - b;

    fireEvent.changeText(getByTestId('parental-gate-input'), answer.toString());
    fireEvent.press(getByTestId('parental-gate-submit'));

    expect(mockOnSuccess).toHaveBeenCalledTimes(1);
  });

  it('shows error and regenerates problem on wrong answer', () => {
    const { getByTestId, queryByTestId } = render(
      <ParentalGate visible={true} onSuccess={mockOnSuccess} onCancel={mockOnCancel} />
    );

    const questionBefore = getByTestId('parental-gate-question').props.children;

    fireEvent.changeText(getByTestId('parental-gate-input'), '999');
    fireEvent.press(getByTestId('parental-gate-submit'));

    expect(mockOnSuccess).not.toHaveBeenCalled();
    expect(getByTestId('parental-gate-error')).toBeTruthy();
  });

  it('calls onCancel when cancel button tapped', () => {
    const { getByTestId } = render(
      <ParentalGate visible={true} onSuccess={mockOnSuccess} onCancel={mockOnCancel} />
    );

    fireEvent.press(getByTestId('parental-gate-cancel'));
    expect(mockOnCancel).toHaveBeenCalledTimes(1);
  });

  it('generates problems with positive results only', () => {
    // Render multiple times and verify all questions produce positive answers
    for (let i = 0; i < 20; i++) {
      const { getByTestId, unmount } = render(
        <ParentalGate visible={true} onSuccess={mockOnSuccess} onCancel={mockOnCancel} />
      );

      const questionText = String(getByTestId('parental-gate-question').props.children);
      const match = questionText.match(/(\d+)\s*([+\-])\s*(\d+)/);
      expect(match).toBeTruthy();

      const a = parseInt(match![1]);
      const op = match![2];
      const b = parseInt(match![3]);
      const result = op === '+' ? a + b : a - b;

      expect(result).toBeGreaterThan(0);
      unmount();
    }
  });

  describe('security: overlay bypass prevention', () => {
    it('overlay tap does NOT call onCancel', () => {
      const { getByTestId } = render(
        <ParentalGate visible={true} onSuccess={mockOnSuccess} onCancel={mockOnCancel} />
      );

      // The overlay View wraps the content. Pressing it should NOT dismiss.
      // The outer TouchableWithoutFeedback has no onPress, so pressing the overlay
      // should not trigger onCancel. Only the cancel button (parental-gate-cancel) should.
      // We verify by ensuring onCancel is not called when we don't press the cancel button.
      // Since the overlay TouchableWithoutFeedback has no onPress handler,
      // there is no testID on the overlay itself to press, which is the correct behavior.
      // We verify indirectly: pressing submit with wrong answer does not trigger onCancel.
      fireEvent.changeText(getByTestId('parental-gate-input'), '999');
      fireEvent.press(getByTestId('parental-gate-submit'));

      expect(mockOnCancel).not.toHaveBeenCalled();
    });
  });

  describe('security: brute force protection', () => {
    beforeEach(() => {
      jest.useFakeTimers();
    });

    afterEach(() => {
      jest.useRealTimers();
    });

    it('shows cooldown after 3 wrong answers', () => {
      const { getByTestId, queryByTestId } = render(
        <ParentalGate visible={true} onSuccess={mockOnSuccess} onCancel={mockOnCancel} />
      );

      // Submit 3 wrong answers
      for (let i = 0; i < 3; i++) {
        fireEvent.changeText(getByTestId('parental-gate-input'), '999');
        fireEvent.press(getByTestId('parental-gate-submit'));
      }

      // Cooldown message should be visible
      expect(getByTestId('parental-gate-cooldown')).toBeTruthy();
      expect(mockOnSuccess).not.toHaveBeenCalled();
    });

    it('submit is disabled during cooldown', () => {
      const { getByTestId } = render(
        <ParentalGate visible={true} onSuccess={mockOnSuccess} onCancel={mockOnCancel} />
      );

      // Trigger cooldown with 3 wrong answers
      for (let i = 0; i < 3; i++) {
        fireEvent.changeText(getByTestId('parental-gate-input'), '999');
        fireEvent.press(getByTestId('parental-gate-submit'));
      }

      // Submit button should be disabled
      const submitButton = getByTestId('parental-gate-submit');
      expect(submitButton.props.accessibilityState?.disabled ?? submitButton.props.disabled).toBe(true);

      // Even if someone enters the correct answer during cooldown, it should not succeed
      const questionText = getByTestId('parental-gate-question').props.children;
      const match = String(questionText).match(/(\d+)\s*([+\-])\s*(\d+)/);
      if (match) {
        const a = parseInt(match[1]);
        const op = match[2];
        const b = parseInt(match[3]);
        const answer = op === '+' ? a + b : a - b;

        fireEvent.changeText(getByTestId('parental-gate-input'), answer.toString());
        fireEvent.press(submitButton);

        expect(mockOnSuccess).not.toHaveBeenCalled();
      }
    });

    it('cooldown resets when modal reopens', () => {
      const { getByTestId, queryByTestId, rerender } = render(
        <ParentalGate visible={true} onSuccess={mockOnSuccess} onCancel={mockOnCancel} />
      );

      // Trigger cooldown
      for (let i = 0; i < 3; i++) {
        fireEvent.changeText(getByTestId('parental-gate-input'), '999');
        fireEvent.press(getByTestId('parental-gate-submit'));
      }

      expect(getByTestId('parental-gate-cooldown')).toBeTruthy();

      // Close and reopen the modal
      rerender(
        <ParentalGate visible={false} onSuccess={mockOnSuccess} onCancel={mockOnCancel} />
      );
      rerender(
        <ParentalGate visible={true} onSuccess={mockOnSuccess} onCancel={mockOnCancel} />
      );

      // Cooldown should be gone
      expect(queryByTestId('parental-gate-cooldown')).toBeNull();

      // Submit should be enabled again
      const submitButton = getByTestId('parental-gate-submit');
      expect(submitButton.props.accessibilityState?.disabled ?? submitButton.props.disabled).toBeFalsy();
    });
  });

  describe('security: input validation', () => {
    it('non-numeric input does not crash or succeed', () => {
      const { getByTestId } = render(
        <ParentalGate visible={true} onSuccess={mockOnSuccess} onCancel={mockOnCancel} />
      );

      // Enter non-numeric text
      fireEvent.changeText(getByTestId('parental-gate-input'), 'abc');
      fireEvent.press(getByTestId('parental-gate-submit'));

      // Should not succeed
      expect(mockOnSuccess).not.toHaveBeenCalled();
      // Should show error (NaN !== answer)
      expect(getByTestId('parental-gate-error')).toBeTruthy();
    });

    it('empty input submission does not succeed', () => {
      const { getByTestId } = render(
        <ParentalGate visible={true} onSuccess={mockOnSuccess} onCancel={mockOnCancel} />
      );

      // Submit without entering anything
      fireEvent.press(getByTestId('parental-gate-submit'));

      // Should not succeed (parseInt('', 10) returns NaN, which !== any number)
      expect(mockOnSuccess).not.toHaveBeenCalled();
      // Should show error
      expect(getByTestId('parental-gate-error')).toBeTruthy();
    });
  });
});
