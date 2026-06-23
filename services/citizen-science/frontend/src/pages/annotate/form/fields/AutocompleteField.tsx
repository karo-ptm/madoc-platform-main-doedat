import React from 'react';
import { FieldProps } from './registry';

// Fase 1: plain text input. Vocabulary-endpoint-backed suggestions are Fase 2 scope.
export function AutocompleteField({ field, path, onChange }: FieldProps) {
  return (
    <input
      type="text"
      className="w-full border border-gray-300 rounded px-2 py-1 text-[0.9rem]"
      value={field.value ?? ''}
      onChange={e => onChange(path, e.target.value)}
    />
  );
}
