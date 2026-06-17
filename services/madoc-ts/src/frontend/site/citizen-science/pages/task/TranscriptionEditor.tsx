import React, { useCallback, useReducer, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { DynamicVaultContext } from '@/frontend/shared/capture-models/new/DynamicVaultContext';
import { RevisionProviderWithFeatures } from '@/frontend/shared/capture-models/new/components/RevisionProviderWithFeatures';
import { EditorSlots } from '@/frontend/shared/capture-models/new/components/EditorSlots';
import { EditorContentViewer } from '@/frontend/shared/capture-models/new/EditorContent';
import { SubmitButtons } from './SubmitButtons';
import { CsBreadcrumbs, CsInlineEntity, CsInlineProperties } from './CsEditorSlots';
import { usePreparedCanvasModel } from '@/frontend/site/hooks/use-prepared-canvas-model';
import { useLoadedCaptureModel } from '@/frontend/shared/hooks/use-loaded-capture-model';
import { useCanvasUserTasks } from '@/frontend/site/hooks/use-canvas-user-tasks';
import { useProjectStatus } from '@/frontend/site/hooks/use-project-status';
import { useRouteContext } from '@/frontend/site/hooks/use-route-context';
import { useApi } from '@/frontend/shared/hooks/use-api';
import '@/frontend/shared/capture-models/editor/bundle';

interface TranscriptionEditorProps {
  onAfterSave?: () => void;
}

export function TranscriptionEditor({ onAfterSave }: TranscriptionEditorProps) {
  const { canvasId, projectId } = useRouteContext();
  const api = useApi();
  const { data: projectModel } = usePreparedCanvasModel();
  const modelId = projectModel?.model?.id;
  const [{ captureModel }, , modelRefetch] = useLoadedCaptureModel(modelId, undefined, canvasId);
  const { updateClaim, canContribute, preventFurtherSubmission } = useCanvasUserTasks();
  const { isPreparing } = useProjectStatus();
  const { t } = useTranslation();
  const { t: td } = useTranslation('citizen-science');
  const [invalidateKey, invalidate] = useReducer((i: number) => i + 1, 0);
  const [viewerVisible, setViewerVisible] = useState(true);
  const [viewerFullscreen, setViewerFullscreen] = useState(false);

  const handleAfterSave = useCallback(
    async (ctx: any) => {
      if (!isPreparing) await updateClaim(ctx);
      if (modelRefetch) await modelRefetch();
      invalidate();
      onAfterSave?.();
    },
    [updateClaim, modelRefetch, isPreparing, onAfterSave]
  );

  if (api.getIsServer() || !canvasId || !projectId) return null;

  const viewerHeight = viewerFullscreen ? '100vh' : 'calc(100vh - 70px)';

  return (
    <DynamicVaultContext canvasId={canvasId}>
      <RevisionProviderWithFeatures
        key={invalidateKey}
        captureModel={captureModel}
        features={{ autosave: false, autoSelectingRevision: true }}
        slotConfig={{
          editor: {
            allowEditing: !preventFurtherSubmission,
            deselectRevisionAfterSaving: true,
            saveOnNavigate: true,
            disableSaveForLater: true,
          },
          components: { SubmitButton: SubmitButtons, Breadcrumbs: CsBreadcrumbs, InlineEntity: CsInlineEntity, InlineProperties: CsInlineProperties },
        }}
      >
        <div className={`ddt-editor-layout${viewerVisible ? '' : ' ddt-editor-layout--viewer-hidden'}`}>

          {viewerVisible && (
            <div className={`ddt-editor-viewer${viewerFullscreen ? ' ddt-editor-viewer--fullscreen' : ''}`}>
              <div className="ddt-viewer-controls">
                <button
                  className="ddt-viewer-btn"
                  title={viewerFullscreen ? td('viewer_exit_fullscreen') : td('viewer_fullscreen')}
                  onClick={() => setViewerFullscreen(v => !v)}
                >
                  {viewerFullscreen ? td('viewer_exit_fullscreen') : td('viewer_fullscreen')}
                </button>
                <button
                  className="ddt-viewer-btn"
                  title={td('viewer_hide')}
                  onClick={() => { setViewerVisible(false); setViewerFullscreen(false); }}
                >
                  {td('viewer_hide')}
                </button>
              </div>
              <EditorContentViewer canvasId={canvasId} height={viewerHeight} />
            </div>
          )}

          <div className="ddt-editor-form-panel">
            {!viewerVisible && (
              <button className="ddt-show-viewer-btn" onClick={() => setViewerVisible(true)}>
                {td('viewer_show_image')}
              </button>
            )}

            {!captureModel ? (
              <div className="ddt-editor-loading">
                <div className="ddt-editor-spinner" />
                <p>{t('loading')}…</p>
              </div>
            ) : preventFurtherSubmission ? (
              <div className="ddt-editor-complete">
                <div className="ddt-editor-complete-check">✓</div>
                <p className="ddt-editor-complete-title">{t('Task is complete!')}</p>
                <p>{t('Thank you for your submission.')}</p>
              </div>
            ) : !canContribute ? (
              <div className="ddt-editor-complete">
                <p>{t('You can not contribute to this canvas')}</p>
              </div>
            ) : (
              <>
                <div className="ddt-editor-fields">
                  <EditorSlots.TopLevelEditor />
                </div>
                <div className="ddt-editor-actions">
                  <EditorSlots.SubmitButton afterSave={handleAfterSave} />
                </div>
              </>
            )}
          </div>

        </div>
      </RevisionProviderWithFeatures>
    </DynamicVaultContext>
  );
}
