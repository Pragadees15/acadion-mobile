/**
 * Consistent Validation Utilities
 * Provides reusable validation functions for forms across the application
 */

import React from 'react';
import { createAppError, ErrorType } from './errorHandling';

// Validation result interface
export interface ValidationResult {
  isValid: boolean;
  error?: string;
}

// Field validation interface
export interface FieldValidation {
  value: any;
  rules: ValidationRule[];
  label?: string;
  formData?: any;
}

// Validation rule interface
export interface ValidationRule {
  type: ValidationType;
  message?: string;
  params?: any;
}

// Validation types
export enum ValidationType {
  REQUIRED = 'required',
  EMAIL = 'email',
  PASSWORD = 'password',
  MIN_LENGTH = 'minLength',
  MAX_LENGTH = 'maxLength',
  PATTERN = 'pattern',
  NUMERIC = 'numeric',
  PHONE = 'phone',
  URL = 'url',
  CUSTOM = 'custom',
}

// Form validation state
export interface FormValidationState {
  [fieldName: string]: {
    value: any;
    error?: string;
    touched: boolean;
    isValid: boolean;
  };
}

// Validation schema
export interface ValidationSchema {
  [fieldName: string]: ValidationRule[];
}

// Built-in validation functions
const validators = {
  [ValidationType.REQUIRED]: (value: any): ValidationResult => {
    const isEmpty = value === null || value === undefined || 
                   (typeof value === 'string' && value.trim() === '') ||
                   (Array.isArray(value) && value.length === 0);
    
    return {
      isValid: !isEmpty,
      error: isEmpty ? 'This field is required' : undefined,
    };
  },

  [ValidationType.EMAIL]: (value: string): ValidationResult => {
    if (!value) return { isValid: true }; // Allow empty for optional fields
    
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const isValid = emailRegex.test(value);
    
    return {
      isValid,
      error: isValid ? undefined : 'Please enter a valid email address',
    };
  },

  [ValidationType.PASSWORD]: (value: string): ValidationResult => {
    if (!value) return { isValid: true }; // Allow empty for optional fields
    
    const minLength = 6;
    const hasUpperCase = /[A-Z]/.test(value);
    const hasLowerCase = /[a-z]/.test(value);
    const hasNumbers = /\d/.test(value);
    
    if (value.length < minLength) {
      return {
        isValid: false,
        error: `Password must be at least ${minLength} characters long`,
      };
    }
    
    if (!hasUpperCase || !hasLowerCase || !hasNumbers) {
      return {
        isValid: false,
        error: 'Password must contain uppercase, lowercase, and numbers',
      };
    }
    
    return { isValid: true };
  },

  [ValidationType.MIN_LENGTH]: (value: string, minLength: number): ValidationResult => {
    if (!value) return { isValid: true }; // Allow empty for optional fields
    
    const isValid = value.length >= minLength;
    return {
      isValid,
      error: isValid ? undefined : `Must be at least ${minLength} characters long`,
    };
  },

  [ValidationType.MAX_LENGTH]: (value: string, maxLength: number): ValidationResult => {
    if (!value) return { isValid: true }; // Allow empty for optional fields
    
    const isValid = value.length <= maxLength;
    return {
      isValid,
      error: isValid ? undefined : `Must be no more than ${maxLength} characters long`,
    };
  },

  [ValidationType.PATTERN]: (value: string, pattern: RegExp): ValidationResult => {
    if (!value) return { isValid: true }; // Allow empty for optional fields
    
    const isValid = pattern.test(value);
    return {
      isValid,
      error: isValid ? undefined : 'Invalid format',
    };
  },

  [ValidationType.NUMERIC]: (value: string): ValidationResult => {
    if (!value) return { isValid: true }; // Allow empty for optional fields
    
    const isValid = /^\d+$/.test(value);
    return {
      isValid,
      error: isValid ? undefined : 'Must contain only numbers',
    };
  },

  [ValidationType.PHONE]: (value: string): ValidationResult => {
    if (!value) return { isValid: true }; // Allow empty for optional fields
    
    // Indian phone number pattern
    const phoneRegex = /^[6-9]\d{9}$/;
    const isValid = phoneRegex.test(value.replace(/\s+/g, ''));
    
    return {
      isValid,
      error: isValid ? undefined : 'Please enter a valid phone number',
    };
  },

  [ValidationType.URL]: (value: string): ValidationResult => {
    if (!value) return { isValid: true }; // Allow empty for optional fields
    
    try {
      new URL(value);
      return { isValid: true };
    } catch {
      return {
        isValid: false,
        error: 'Please enter a valid URL',
      };
    }
  },
};

// Validate a single field
export function validateField(field: FieldValidation): ValidationResult {
  const { value, rules, label } = field;
  
  for (const rule of rules) {
    const { type, message, params } = rule;
    
    let result: ValidationResult;
    
    if (type === ValidationType.CUSTOM) {
      // Custom validation function
      if (typeof params === 'function') {
        result = params(value, field.formData);
      } else {
        result = { isValid: true };
      }
    } else {
      // Built-in validation
      const validator = validators[type];
      if (validator) {
        result = validator(value, params);
      } else {
        result = { isValid: true };
      }
    }
    
    if (!result.isValid) {
      return {
        isValid: false,
        error: message || result.error || `Invalid ${label || 'field'}`,
      };
    }
  }
  
  return { isValid: true };
}

// Validate multiple fields
export function validateFields(fields: Record<string, FieldValidation>): {
  isValid: boolean;
  errors: Record<string, string>;
} {
  const errors: Record<string, string> = {};
  let isValid = true;
  
  for (const [fieldName, field] of Object.entries(fields)) {
    const result = validateField(field);
    if (!result.isValid && result.error) {
      errors[fieldName] = result.error;
      isValid = false;
    }
  }
  
  return { isValid, errors };
}

// Validate form using schema
export function validateForm(
  formData: Record<string, any>,
  schema: ValidationSchema
): {
  isValid: boolean;
  errors: Record<string, string>;
} {
  const fields: Record<string, FieldValidation> = {};
  
  for (const [fieldName, rules] of Object.entries(schema)) {
    fields[fieldName] = {
      value: formData[fieldName],
      rules,
      label: fieldName,
    };
  }
  
  return validateFields(fields);
}

// Create validation rules helpers
export const ValidationRules = {
  required(message?: string): ValidationRule {
    return {
      type: ValidationType.REQUIRED,
      message,
    };
  },
  
  email(message?: string): ValidationRule {
    return {
      type: ValidationType.EMAIL,
      message,
    };
  },
  
  password(message?: string): ValidationRule {
    return {
      type: ValidationType.PASSWORD,
      message,
    };
  },
  
  minLength(length: number, message?: string): ValidationRule {
    return {
      type: ValidationType.MIN_LENGTH,
      params: length,
      message,
    };
  },
  
  maxLength(length: number, message?: string): ValidationRule {
    return {
      type: ValidationType.MAX_LENGTH,
      params: length,
      message,
    };
  },
  
  pattern(regex: RegExp, message?: string): ValidationRule {
    return {
      type: ValidationType.PATTERN,
      params: regex,
      message,
    };
  },
  
  numeric(message?: string): ValidationRule {
    return {
      type: ValidationType.NUMERIC,
      message,
    };
  },
  
  phone(message?: string): ValidationRule {
    return {
      type: ValidationType.PHONE,
      message,
    };
  },
  
  url(message?: string): ValidationRule {
    return {
      type: ValidationType.URL,
      message,
    };
  },
  
  custom(validator: (value: any, formData?: any) => ValidationResult, message?: string): ValidationRule {
    return {
      type: ValidationType.CUSTOM,
      params: validator,
      message,
    };
  },
};

// Common validation schemas
export const CommonSchemas = {
  login: {
    username: [ValidationRules.required('Username is required')],
    password: [ValidationRules.required('Password is required')],
  },
  
  registration: {
    email: [
      ValidationRules.required('Email is required'),
      ValidationRules.email(),
    ],
    password: [
      ValidationRules.required('Password is required'),
      ValidationRules.password(),
    ],
    confirmPassword: [
      ValidationRules.required('Please confirm your password'),
      ValidationRules.custom((value, formData) => {
        if (value !== formData?.password) {
          return {
            isValid: false,
            error: 'Passwords do not match',
          };
        }
        return { isValid: true };
      }),
    ],
  },
  
  profile: {
    name: [
      ValidationRules.required('Name is required'),
      ValidationRules.minLength(2),
      ValidationRules.maxLength(50),
    ],
    email: [
      ValidationRules.required('Email is required'),
      ValidationRules.email(),
    ],
    phone: [ValidationRules.phone()],
  },
};

// Form validation hook
export function useFormValidation(
  initialValues: Record<string, any>,
  schema: ValidationSchema
) {
  const [formState, setFormState] = React.useState<FormValidationState>(() => {
    const state: FormValidationState = {};
    for (const fieldName of Object.keys(schema)) {
      state[fieldName] = {
        value: initialValues[fieldName] || '',
        touched: false,
        isValid: true,
      };
    }
    return state;
  });

  const validateSingleField = (fieldName: string, value: any) => {
    const rules = schema[fieldName];
    if (!rules) return { isValid: true };
    
    return validateField({ value, rules, label: fieldName });
  };

  const setFieldValue = (fieldName: string, value: any) => {
    const validation = validateSingleField(fieldName, value);
    
    setFormState(prev => ({
      ...prev,
      [fieldName]: {
        ...prev[fieldName],
        value,
        error: validation.error,
        isValid: validation.isValid,
      },
    }));
  };

  const setFieldTouched = (fieldName: string, touched: boolean = true) => {
    setFormState(prev => ({
      ...prev,
      [fieldName]: {
        ...prev[fieldName],
        touched,
      },
    }));
  };

  const validateForm = () => {
    const formData: Record<string, any> = {};
    const newState = { ...formState };
    let isFormValid = true;

    for (const [fieldName, fieldState] of Object.entries(formState)) {
      formData[fieldName] = fieldState.value;
      const validation = validateSingleField(fieldName, fieldState.value);
      
      newState[fieldName] = {
        ...fieldState,
        touched: true,
        error: validation.error,
        isValid: validation.isValid,
      };
      
      if (!validation.isValid) {
        isFormValid = false;
      }
    }

    setFormState(newState);
    return { isValid: isFormValid, formData };
  };

  const resetForm = () => {
    const state: FormValidationState = {};
    for (const fieldName of Object.keys(schema)) {
      state[fieldName] = {
        value: initialValues[fieldName] || '',
        touched: false,
        isValid: true,
      };
    }
    setFormState(state);
  };

  const isFormValid = Object.values(formState).every(field => field.isValid);
  const hasErrors = Object.values(formState).some(field => field.touched && !field.isValid);

  return {
    formState,
    setFieldValue,
    setFieldTouched,
    validateForm,
    resetForm,
    isFormValid,
    hasErrors,
  };
}

// Validation error helper
export function createValidationError(message: string, field?: string) {
  return createAppError(
    ErrorType.VALIDATION_ERROR,
    message,
    undefined,
    field ? `validation.${field}` : 'validation'
  );
}