import React, { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { DynamicVaultContext } from '@/frontend/shared/capture-models/new/DynamicVaultContext';
import { RevisionProviderWithFeatures } from '@/frontend/shared/capture-models/new/components/RevisionProviderWithFeatures';
import { EditorSlots } from '@/frontend/shared/capture-models/new/components/EditorSlots';
import { EditorContentViewer } from '@/frontend/shared/capture-models/new/EditorContent';
import { DoeDatSubmitButtons } from './DoeDatSubmitButtons';
import { usePreparedManifestModel } from '@/frontend/site/hooks/use-prepared-manifest-model';
import { useLoadedCaptureModel } from '@/frontend/shared/hooks/use-loaded-capture-model';
import { useManifestUserTasks } from '@/frontend/site/hooks/use-manifest-user-tasks';
import { useProjectStatus } from '@/frontend/site/hooks/use-project-status';
import { useRouteContext } from '@/frontend/site/hooks/use-route-context';
import { useApi } from '@/frontend/shared/hooks/use-api';
import { useManifestStructure } from '@/frontend/shared/hooks/use-manifest-structure';
import '@/frontend/shared/capture-models/editor/bundle';
import './floatingeditor.css';

interface DoeDatFloatingEditorProps {
  onAfterSave?: () => void;
  headerSlot?: React.ReactNode;
  footerSlot?: React.ReactNode;
  iiifManifestUrl?: string;
}

export function DoeDatFloatingEditor({ onAfterSave, headerSlot, footerSlot, iiifManifestUrl }: DoeDatFloatingEditorProps) {
  const { projectId, manifestId } = useRouteContext();
  const api = useApi();
  const { data: projectModel } = usePreparedManifestModel();
  const modelId = projectModel?.model?.id;
  const [{ captureModel }, , modelRefetch] = useLoadedCaptureModel(modelId, undefined, undefined);
  const { updateClaim, canContribute, preventFurtherSubmission } = useManifestUserTasks();
  const { isPreparing } = useProjectStatus();
  const { t } = useTranslation();
  const { t: td } = useTranslation('doedat');
  const [invalidateKey, invalidate] = useReducer((i: number) => i + 1, 0);

  const structure = useManifestStructure(manifestId);
  const canvases = structure.data?.items ?? [];
  const [selectedCanvasIdx, setSelectedCanvasIdx] = useState(0);

  // Reset canvas index when manifest changes
  useEffect(() => {
    setSelectedCanvasIdx(0);
  }, [manifestId]);

  const selectedCanvasId = canvases[selectedCanvasIdx]?.id ?? undefined;
  const totalCanvases = canvases.length;

  const [viewerVisible, setViewerVisible] = useState(true);
  const [viewerFullscreen, setViewerFullscreen] = useState(false);
  const [showMirador, setShowMirador] = useState(false);

  // Hoogte van de navbar dynamisch meten zodat het viewer-paneel er net onder begint
  const [navBottom, setNavBottom] = useState(70);
  useEffect(() => {
    const navbar = document.querySelector('.doedat-navbar') as HTMLElement | null;
    if (navbar) setNavBottom(navbar.getBoundingClientRect().bottom);
  }, []);

  // Breedte van de split in procent (versleepbaar)
  const [splitPercent, setSplitPercent] = useState(40);

  const slug = api.getSiteSlug();

  const miradorEmbedUrl = useMemo(() => {
    if (api.getIsServer()) return '';
    const manifestUrl =
      iiifManifestUrl ||
      (manifestId ? `${window.location.origin}/s/${slug}/madoc/api/manifests/${manifestId}/export/source` : '');
    if (!manifestUrl) return '';
    return `https://projectmirador.org/embed/?iiif-content=${encodeURIComponent(manifestUrl)}`;
  }, [iiifManifestUrl, manifestId, slug]);

  const handleAfterSave = useCallback(
    async (ctx: any) => {
      if (!isPreparing) await updateClaim(ctx);
      if (modelRefetch) await modelRefetch();
      invalidate();
      onAfterSave?.();
    },
    [updateClaim, modelRefetch, isPreparing, onAfterSave]
  );

  // Sleeplogica voor de middenlijn
  const handleDividerMouseDown = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    const onMove = (ev: MouseEvent) => {
      const pct = (ev.clientX / window.innerWidth) * 100;
      setSplitPercent(Math.max(15, Math.min(75, pct)));
    };
    const onUp = () => {
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
      document.removeEventListener('mousemove', onMove);
      document.removeEventListener('mouseup', onUp);
    };
    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';
    document.addEventListener('mousemove', onMove);
    document.addEventListener('mouseup', onUp);
  }, []);

  if (api.getIsServer() || !projectId) return null;

  const editorHeight = `calc(100vh - ${navBottom}px)`;
  const viewerHeight = viewerFullscreen ? '100vh' : '100%';

  return (
    <DynamicVaultContext canvasId={selectedCanvasId}>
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
          components: { SubmitButton: DoeDatSubmitButtons },
        }}
      >
        <div
          className="ddt-editor-container"
          style={{ top: navBottom, height: editorHeight }}
        >
          {/* ── Linker viewer-paneel ── */}
          {viewerVisible && (
            <div
              className={`ddt-split-viewer${viewerFullscreen ? ' ddt-split-viewer--fullscreen' : ''}`}
              style={!viewerFullscreen ? { width: `${splitPercent}%` } : undefined}
            >
              <div className="ddt-floating-header">
                <div className="ddt-canvas-nav">
                  <button
                    className="ddt-canvas-nav-btn"
                    onClick={() => setSelectedCanvasIdx(i => i - 1)}
                    disabled={selectedCanvasIdx === 0}
                    aria-label={td('viewer_prev_canvas', 'Vorige afbeelding')}
                  >
                    ←
                  </button>
                  <span className="ddt-canvas-nav-label">
                    {totalCanvases > 0
                      ? `${td('viewer_image')} ${selectedCanvasIdx + 1} / ${totalCanvases}`
                      : td('viewer_image')}
                  </span>
                  <button
                    className="ddt-canvas-nav-btn"
                    onClick={() => setSelectedCanvasIdx(i => i + 1)}
                    disabled={selectedCanvasIdx >= totalCanvases - 1}
                    aria-label={td('viewer_next_canvas', 'Volgende afbeelding')}
                  >
                    →
                  </button>
                </div>
                <div className="ddt-viewer-controls">
                  <button
                    className="ddt-viewer-btn"
                    onClick={() => { setViewerFullscreen(v => !v); }}
                  >
                    {viewerFullscreen
                      ? td('viewer_exit_fullscreen')
                      : td('viewer_fullscreen')}
                  </button>
                  <button className="ddt-viewer-btn" onClick={() => setShowMirador(v => !v)}>
                    {showMirador
                      ? td('viewer_standard_viewer')
                      : td('viewer_open_mirador')}
                  </button>
                  <button
                    className="ddt-viewer-btn"
                    onClick={() => { setViewerVisible(false); setViewerFullscreen(false); setShowMirador(false); }}
                  >
                    {td('viewer_hide')}
                  </button>
                </div>
              </div>

              <div className="ddt-split-viewer-body">
                {showMirador ? (
                  <iframe title="Mirador viewer" src={miradorEmbedUrl} allowFullScreen />
                ) : selectedCanvasId ? (
                  <EditorContentViewer canvasId={selectedCanvasId} height={viewerHeight} />
                ) : null}
              </div>
            </div>
          )}

          {/* ── Sleepbare middenlijn ── */}
          {viewerVisible && !viewerFullscreen && (
            <div className="ddt-split-divider" onMouseDown={handleDividerMouseDown}>
              <span className="ddt-split-handle" />
            </div>
          )}

          {/* ── Rechter formulierpaneel ── */}
          <div className="ddt-split-form">
            {!viewerVisible && (
              <div className="ddt-form-show-viewer">
                <button className="ddt-show-viewer-btn" onClick={() => setViewerVisible(true)}>
                  Toon afbeelding
                </button>
              </div>
            )}

            {headerSlot && (
              <div className="ddt-form-header">
                {headerSlot}
              </div>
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

            {footerSlot && (
              <div className="ddt-form-footer">
                {footerSlot}
              </div>
            )}
          </div>
        </div>
      </RevisionProviderWithFeatures>
    </DynamicVaultContext>
  );
}
