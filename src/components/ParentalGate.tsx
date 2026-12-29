import React, { useState, useCallback, useEffect } from 'react';
import {
  Modal,
  View,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  TouchableWithoutFeedback,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { CloudCard, CandyButton, BText, ScrimBackdrop } from './ui';
import { CloseIcon } from './icons';
import { colors, fonts, radius } from '../constants/theme';
import { useModalArea } from '../hooks/useLayout';

interface ParentalGateProps {
  visible: boolean;
  onSuccess: () => void;
  onCancel: () => void;
  onDismiss?: () => void;
}

function generateProblem(): { question: string; answer: number } {
  const operators = ['+', '-'] as const;
  const operator = operators[Math.floor(Math.random() * 2)];

  let operandA: number;
  let operandB: number;
  if (operator === '-') {
    // Ensure strictly positive result: operandA >= 3, operandB < operandA
    operandA = Math.floor(Math.random() * 18) + 3; // 3..20
    operandB = Math.floor(Math.random() * Math.min(operandA - 1, 15)) + 1;
  } else {
    operandA = Math.floor(Math.random() * 20) + 1;
    operandB = Math.floor(Math.random() * 15) + 1;
  }

  const answer = operator === '+' ? operandA + operandB : operandA - operandB;
  const question = `What is ${operandA} ${operator} ${operandB}?`;

  return { question, answer };
}

export function ParentalGate({ visible, onSuccess, onCancel, onDismiss }: ParentalGateProps) {
  const area = useModalArea();
  const [problem, setProblem] = useState(generateProblem);
  const [input, setInput] = useState('');
  const [showError, setShowError] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [attemptCount, setAttemptCount] = useState(0);
  const [cooldownSeconds, setCooldownSeconds] = useState(0);

  // Generate new problem when modal becomes visible
  useEffect(() => {
    if (visible) {
      setProblem(generateProblem());
      setInput('');
      setShowError(false);
      setSubmitted(false);
      setAttemptCount(0);
      setCooldownSeconds(0);
    }
  }, [visible]);

  // Cooldown countdown timer
  useEffect(() => {
    if (cooldownSeconds <= 0) return;
    const timer = setTimeout(() => {
      setCooldownSeconds(prev => prev - 1);
    }, 1000);
    return () => clearTimeout(timer);
  }, [cooldownSeconds]);

  const isCoolingDown = cooldownSeconds > 0;

  const handleSubmit = useCallback(() => {
    if (submitted || isCoolingDown) return;
    const userAnswer = parseInt(input, 10);
    if (userAnswer === problem.answer) {
      setSubmitted(true);
      onSuccess();
    } else {
      const newCount = attemptCount + 1;
      setAttemptCount(newCount);
      setShowError(true);
      setProblem(generateProblem());
      setInput('');
      if (newCount >= 3) {
        setCooldownSeconds(30);
      }
    }
  }, [input, problem.answer, onSuccess, submitted, isCoolingDown, attemptCount]);

  const handleCancel = useCallback(() => {
    onCancel();
  }, [onCancel]);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      testID="parental-gate-modal"
      onDismiss={onDismiss}
      onRequestClose={handleCancel}
    >
      <KeyboardAvoidingView
        style={styles.fill}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        enabled={area.avoidKeyboard}
      >
      <TouchableWithoutFeedback accessible={false}>
        <View style={[styles.overlay, area.padding]} accessible={false}>
          <ScrimBackdrop />
          <TouchableWithoutFeedback accessible={false}>
            <CloudCard style={styles.content} accessible={false}>
              <TouchableOpacity
                style={styles.cancelButton}
                onPress={handleCancel}
                accessibilityRole="button"
                accessibilityLabel="Close"
                testID="parental-gate-cancel"
              >
                <CloseIcon size={16} color={colors.ink} />
              </TouchableOpacity>

              <BText weight="extrabold" style={styles.title}>Parental Check</BText>
              <BText weight="medium" style={styles.subtitle}>Please solve this to continue</BText>

              <BText weight="extrabold" style={styles.question} testID="parental-gate-question">
                {problem.question}
              </BText>

              <TextInput
                style={[styles.input, showError && styles.inputError]}
                keyboardType="number-pad"
                value={input}
                onChangeText={setInput}
                placeholder="Your answer"
                placeholderTextColor={colors.placeholder}
                testID="parental-gate-input"
              />

              {showError && !isCoolingDown && (
                <BText weight="bold" style={styles.error} testID="parental-gate-error">
                  Try again
                </BText>
              )}

              {isCoolingDown && (
                <BText weight="bold" style={styles.error} testID="parental-gate-cooldown">
                  Try again in {cooldownSeconds}s
                </BText>
              )}

              <CandyButton
                style={[styles.submit, isCoolingDown && styles.submitDisabled]}
                onPress={handleSubmit}
                disabled={isCoolingDown}
                accessibilityRole="button"
                testID="parental-gate-submit"
              >
                <BText weight="extrabold" style={styles.submitText}>Submit</BText>
              </CandyButton>
            </CloudCard>
          </TouchableWithoutFeedback>
        </View>
      </TouchableWithoutFeedback>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  overlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  content: {
    backgroundColor: '#F4F2F7',
    padding: 24,
    width: '86%',
    maxWidth: 380,
    alignItems: 'center',
  },
  cancelButton: {
    position: 'absolute',
    right: 4,
    top: 4,
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { fontSize: 26, lineHeight: 32, marginTop: 4 },
  subtitle: { fontSize: 16, color: colors.soft, marginBottom: 12 },
  question: { fontSize: 34, lineHeight: 42, marginBottom: 14, textAlign: 'center' },
  input: {
    backgroundColor: colors.field,
    borderRadius: radius.input,
    borderWidth: 3,
    borderColor: 'transparent',
    minHeight: 56,
    paddingHorizontal: 16,
    fontFamily: fonts.bold,
    fontSize: 22,
    color: colors.ink,
    textAlign: 'center',
    width: '100%',
    marginBottom: 12,
  },
  inputError: { borderColor: colors.danger },
  error: { color: colors.danger, fontSize: 16, marginBottom: 10 },
  submit: { width: '100%' },
  submitDisabled: { opacity: 0.5 },
  submitText: { fontSize: 20 },
});
