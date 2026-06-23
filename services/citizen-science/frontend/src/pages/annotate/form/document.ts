import { CaptureModel } from '../../../capture-model/types/capture-model';
import { AnnotationDocument } from '../../../capture-model/types/document';
import { BaseField } from '../../../capture-model/types/field-types';

/** A path into the document tree: alternating property name and instance index, e.g. ['author', 0, 'name', 0]. */
export type DocumentPath = Array<string | number>;

function isField(entry: BaseField | AnnotationDocument): entry is BaseField {
  return (entry as AnnotationDocument).type !== 'entity';
}

/** Starting point for a new revision: a deep clone of the model's own document, so editing it never mutates the model. */
export function createEmptyDocument(model: CaptureModel): AnnotationDocument {
  return JSON.parse(JSON.stringify(model.document));
}

/** Returns a new document with the value at `path` replaced — the rest of the tree is left untouched. */
export function setFieldValue(document: AnnotationDocument, path: DocumentPath, value: unknown): AnnotationDocument {
  if (path.length < 2) {
    throw new Error(`Invalid document path: ${JSON.stringify(path)}`);
  }

  const [term, indexRaw, ...rest] = path;
  const index = Number(indexRaw);
  const list = document.properties[term] ?? [];
  const entry = list[index];

  if (!entry) {
    throw new Error(`No entry at ${term}[${index}]`);
  }

  let updatedEntry: BaseField | AnnotationDocument;
  if (rest.length === 0) {
    if (!isField(entry)) throw new Error(`Path ${JSON.stringify(path)} resolves to an entity, not a field`);
    updatedEntry = { ...entry, value };
  } else {
    if (isField(entry)) throw new Error(`Path ${JSON.stringify(path)} expects a nested entity`);
    updatedEntry = setFieldValue(entry, rest, value);
  }

  const updatedList = list.slice();
  updatedList[index] = updatedEntry as any;

  return {
    ...document,
    properties: {
      ...document.properties,
      [term]: updatedList,
    },
  };
}

/** Reads the current value at `path`, or undefined if it doesn't resolve to a field. */
export function getFieldValue(document: AnnotationDocument, path: DocumentPath): unknown {
  const [term, indexRaw, ...rest] = path;
  const index = Number(indexRaw);
  const entry = document.properties[term]?.[index];
  if (!entry) return undefined;
  if (rest.length === 0) return isField(entry) ? entry.value : undefined;
  return isField(entry) ? undefined : getFieldValue(entry, rest);
}
