import { BaseSelector } from './selector-types';

// Plain data shapes copied from madoc-ts's BaseProperty/BaseField
// (services/madoc-ts/src/frontend/shared/capture-models/types/base-property.ts, field-types.ts).
// Only the parts needed to read/write field values are kept; madoc-ts's React Component/Editor
// plumbing is intentionally left out.
export interface BaseProperty {
  label: string;
  description?: string;
  term?: string;
  selector?: BaseSelector;
  allowMultiple?: boolean;
  // The admin model-editor's checkbox controls (required, clearable, ...) save their "checked"
  // state as the array ['on'] rather than a boolean true — confirmed by inspecting a real model.
  required?: boolean | string[];
  // The model-editor saves the "depends on" setting under the key "dependent" (American spelling)
  // on the field itself, even though madoc-ts's own TS types/hooks elsewhere use "dependant" —
  // an inconsistency in madoc-ts itself. We follow the real wire data, not the TS source.
  dependent?: string;
}

export interface BaseField extends BaseProperty {
  id: string;
  type: string;
  value: any;
}
