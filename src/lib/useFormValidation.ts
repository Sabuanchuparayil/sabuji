import { useState, useCallback } from 'react';

export interface ValidationRules {
  email?: boolean;
  password?: boolean;
  minLength?: number;
  maxLength?: number;
  budget?: { min?: number; max?: number };
}

export interface ValidationResult {
  valid: boolean;
  errors: Record<string, string>;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function useFormValidation(rules: ValidationRules = {}) {
  const [errors, setErrors] = useState<Record<string, string>>({});

  const validateEmail = useCallback(
    (value: string): string | null => {
      if (!rules.email) return null;
      if (!value.trim()) return 'Email is required';
      if (!EMAIL_REGEX.test(value)) return 'Invalid email address';
      return null;
    },
    [rules.email]
  );

  const validatePassword = useCallback(
    (value: string): string | null => {
      if (!rules.password) return null;
      if (!value) return 'Password is required';
      if (rules.minLength && value.length < rules.minLength) {
        return `Password must be at least ${rules.minLength} characters`;
      }
      if (rules.maxLength && value.length > rules.maxLength) {
        return `Password must be at most ${rules.maxLength} characters`;
      }
      return null;
    },
    [rules.password, rules.minLength, rules.maxLength]
  );

  const validateBudget = useCallback(
    (value: number): string | null => {
      if (!rules.budget) return null;
      if (typeof value !== 'number' || isNaN(value)) return 'Invalid budget';
      if (rules.budget.min != null && value < rules.budget.min) {
        return `Budget must be at least ${rules.budget.min}`;
      }
      if (rules.budget.max != null && value > rules.budget.max) {
        return `Budget must be at most ${rules.budget.max}`;
      }
      return null;
    },
    [rules.budget]
  );

  const validate = useCallback(
    (fields: {
      email?: string;
      password?: string;
      budget?: number;
    }): ValidationResult => {
      const nextErrors: Record<string, string> = {};
      if (fields.email !== undefined) {
        const e = validateEmail(fields.email);
        if (e) nextErrors.email = e;
      }
      if (fields.password !== undefined) {
        const e = validatePassword(fields.password);
        if (e) nextErrors.password = e;
      }
      if (fields.budget !== undefined) {
        const e = validateBudget(fields.budget);
        if (e) nextErrors.budget = e;
      }
      setErrors(nextErrors);
      return { valid: Object.keys(nextErrors).length === 0, errors: nextErrors };
    },
    [validateEmail, validatePassword, validateBudget]
  );

  return { errors, validate };
}
