import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useMutation } from 'react-query';
import { useRouteContext } from '@/frontend/site/hooks/use-route-context';
import { useViewerSaving } from '@/frontend/shared/hooks/use-viewer-saving';
import { Revisions } from '@/frontend/shared/capture-models/editor/stores/revisions';
import { useDeselectRevision } from '@/frontend/shared/capture-models/new/hooks/use-deselect-revision';
import { EditorRenderingConfig } from '@/frontend/shared/capture-models/new/components/EditorSlots';

function hasAllFieldsFilled(revision: any): boolean {
  const doc = revision?.document;
  if (!doc) return false;
  for (const property of Object.keys(doc.properties || {})) {
    const fields = doc.properties[property] || [];
    for (const field of fields) {
      if (field.type === 'entity') continue;
      const val = field.value;
      if (!val) return false;
      if (typeof val === 'string') {
        const stripped = val.replace(/<[^>]*>/g, '').trim();
        if (!stripped) return false;
      }
    }
  }
  return true;
}

const btnBase = 'flex-1 px-4 py-[9px] text-[0.9rem] font-semibold rounded cursor-pointer transition-[background,color,border-color] duration-[0.15s] disabled:opacity-55 disabled:cursor-not-allowed';

export const SubmitButtons: EditorRenderingConfig['SubmitButton'] = ({ afterSave }) => {
  const { t } = useTranslation('citizen-science');
  const routeContext = useRouteContext();
  const currentRevision = Revisions.useStoreState(s => s.currentRevision);
  const canSubmit = hasAllFieldsFilled(currentRevision);
  const deselectRevision = useDeselectRevision();
  const [showValidationError, setShowValidationError] = useState(false);
  const [savedDraft, setSavedDraft] = useState(false);

  const revisionId = currentRevision?.revision?.id;
  useEffect(() => {
    setSavedDraft(false);
    setShowValidationError(false);
  }, [revisionId]);

  const updateFunction = useViewerSaving(
    afterSave
      ? async revisionRequest => {
          await afterSave({ revisionRequest, context: routeContext });
        }
      : undefined
  );

  const [saveRevision, { isLoading }] = useMutation(async (status: string) => {
    if (!currentRevision) throw new Error('No revision');
    await updateFunction(currentRevision, status);
    if (status === 'submitted') {
      deselectRevision();
    }
  });

  if (!currentRevision) return null;

  return (
    <div className="px-5 py-3">
      {showValidationError && (
        <p className="text-[#c0392b] text-[0.85rem] m-0 mb-2">
          {t('submit_validation_error')}
        </p>
      )}
      {savedDraft && (
        <p className="text-[var(--cs-secondary)] text-[0.85rem] m-0 mb-2">
          {t('task_saved')}
        </p>
      )}
      <div className="flex gap-[10px]">
        <button
          className={`${btnBase} bg-white text-[var(--cs-primary)] border-2 border-[var(--cs-primary)] hover:bg-[var(--cs-primary)] hover:text-white`}
          disabled={isLoading}
          onClick={() => {
            setShowValidationError(false);
            setSavedDraft(false);
            saveRevision('draft').then(() => setSavedDraft(true));
          }}
        >
          {isLoading ? '…' : t('task_save_draft')}
        </button>
        <button
          className={`${btnBase} bg-[var(--cs-secondary)] text-white border-2 border-[var(--cs-secondary)] hover:bg-[#00865f] hover:border-[#00865f]`}
          disabled={isLoading}
          onClick={() => {
            setSavedDraft(false);
            console.log('[cs] revision document:', currentRevision?.document);
            console.log('[cs] canSubmit:', canSubmit);
            if (!canSubmit) {
              setShowValidationError(true);
              return;
            }
            setShowValidationError(false);
            saveRevision('submitted');
          }}
        >
          {isLoading ? '…' : t('task_submit')}
        </button>
      </div>
    </div>
  );
};
