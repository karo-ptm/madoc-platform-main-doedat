import React, { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { queryCache } from 'react-query';
import { useTranslation } from 'react-i18next';
import { DynamicVaultContext } from '@/frontend/shared/capture-models/new/DynamicVaultContext';
import { RevisionProviderWithFeatures } from '@/frontend/shared/capture-models/new/components/RevisionProviderWithFeatures';
import { EditorSlots } from '@/frontend/shared/capture-models/new/components/EditorSlots';
import { EditorContentViewer } from '@/frontend/shared/capture-models/new/EditorContent';
import { SubmitButtons } from './SubmitButtons';
import { CsBreadcrumbs, CsDebugLogger, CsInlineEntity, CsInlineProperties } from './CsEditorSlots';
import { usePreparedManifestModel } from '@/frontend/site/hooks/use-prepared-manifest-model';
import { useLoadedCaptureModel } from '@/frontend/shared/hooks/use-loaded-capture-model';
import { useManifestUserTasks } from '@/frontend/site/hooks/use-manifest-user-tasks';
import { useProjectStatus } from '@/frontend/site/hooks/use-project-status';
import { useRouteContext } from '@/frontend/site/hooks/use-route-context';
import { useApi } from '@/frontend/shared/hooks/use-api';
import { useManifestStructure } from '@/frontend/shared/hooks/use-manifest-structure';
import '@/frontend/shared/capture-models/editor/bundle';

interface FloatingEditorProps {
  onAfterSave?: () => void;
  headerSlot?: React.ReactNode;
  footerSlot?: React.ReactNode;
  iiifManifestUrl?: string;
}

const headerBtnClass = 'bg-transparent text-white/90 border border-white/35 rounded px-[10px] py-1 text-[0.76rem] cursor-pointer transition-[background,color] duration-[0.15s] whitespace-nowrap hover:bg-white/[0.18] hover:text-white hover:border-white/60';
const canvasNavBtnClass = 'bg-transparent text-white/90 border border-white/35 rounded px-2 py-[3px] text-[0.85rem] cursor-pointer leading-none transition-[background] duration-[0.15s] hover:bg-white/[0.18] hover:border-white/60 disabled:opacity-30 disabled:cursor-default';

export function FloatingEditor({ onAfterSave, headerSlot, footerSlot, iiifManifestUrl }: FloatingEditorProps) {
  const { projectId, manifestId } = useRouteContext();
  const api = useApi();
  const { data: projectModel } = usePreparedManifestModel();
  const modelId = projectModel?.model?.id;
  const [{ captureModel }, , modelRefetch] = useLoadedCaptureModel(modelId, undefined, undefined);
  const { updateClaim, canContribute, preventFurtherSubmission, userTasks } = useManifestUserTasks();
  const { isPreparing } = useProjectStatus();
  const { t } = useTranslation();
  const { t: td } = useTranslation('citizen-science');
  const [invalidateKey, invalidate] = useReducer((i: number) => i + 1, 0);
  const hasSaved = useRef(false);
  const claimIdRef = useRef<string | undefined>(undefined);

  useEffect(() => {
    const id = userTasks?.[0]?.id;
    if (id) claimIdRef.current = id;
  }, [userTasks]);

  const structure = useManifestStructure(manifestId);
  const canvases = structure.data?.items ?? [];
  const [selectedCanvasIdx, setSelectedCanvasIdx] = useState(0);

  useEffect(() => {
    setSelectedCanvasIdx(0);
  }, [manifestId]);

  const selectedCanvasId = canvases[selectedCanvasIdx]?.id ?? undefined;
  const totalCanvases = canvases.length;

  const [viewerVisible, setViewerVisible] = useState(true);
  const [viewerFullscreen, setViewerFullscreen] = useState(false);
  const [showMirador, setShowMirador] = useState(false);

  const [navBottom, setNavBottom] = useState(70);
  useEffect(() => {
    const navbar = document.querySelector('.cs-navbar') as HTMLElement | null;
    if (navbar) setNavBottom(navbar.getBoundingClientRect().bottom);
  }, []);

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

  useEffect(() => {
    return () => {
      const claimId = claimIdRef.current;
      if (!hasSaved.current && claimId) {
        api.updateTask(claimId, { status: -1, status_text: 'abandoned' } as any)
          .then(() => {
            queryCache.invalidateQueries('getSiteCollection');
            queryCache.invalidateQueries('crowdsourcing-active-tasks');
          })
          .catch((err: any) => console.error('[CS] Abandon mislukt', err));
      }
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleAfterSave = useCallback(
    async (ctx: any) => {
      hasSaved.current = true;
      if (!isPreparing) await updateClaim(ctx);
      if (modelRefetch) await modelRefetch();
      invalidate();
      onAfterSave?.();
    },
    [updateClaim, modelRefetch, isPreparing, onAfterSave]
  );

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
          components: { SubmitButton: SubmitButtons, Breadcrumbs: CsBreadcrumbs, InlineEntity: CsInlineEntity, InlineProperties: CsInlineProperties },
        }}
      >
        {/* Main container — top/height set by JS to account for navbar */}
        <div
          className="sticky left-0 w-full flex flex-row overflow-hidden bg-gray-50"
          style={{ top: navBottom, height: editorHeight }}
        >
          {/* Left viewer panel */}
          {viewerVisible && (
            <div
              className={`flex-shrink-0 bg-[#1e1e1e] flex flex-col overflow-hidden ${viewerFullscreen ? '!fixed !top-0 !left-0 !w-screen !h-screen z-[500]' : ''}`}
              style={!viewerFullscreen ? { width: `${splitPercent}%` } : undefined}
            >
              {/* Toolbar */}
              <div className="flex items-center h-[40px] px-3 bg-[var(--cs-primary)] flex-shrink-0 select-none gap-[6px]">
                <div className="flex items-center gap-[6px] flex-1">
                  <button
                    className={canvasNavBtnClass}
                    onClick={() => setSelectedCanvasIdx(i => i - 1)}
                    disabled={selectedCanvasIdx === 0}
                    aria-label={td('viewer_prev_canvas', 'Vorige afbeelding')}
                  >
                    ←
                  </button>
                  <span className="text-white/85 text-[0.8rem] whitespace-nowrap">
                    {totalCanvases > 0
                      ? `${td('viewer_image')} ${selectedCanvasIdx + 1} / ${totalCanvases}`
                      : td('viewer_image')}
                  </span>
                  <button
                    className={canvasNavBtnClass}
                    onClick={() => setSelectedCanvasIdx(i => i + 1)}
                    disabled={selectedCanvasIdx >= totalCanvases - 1}
                    aria-label={td('viewer_next_canvas', 'Volgende afbeelding')}
                  >
                    →
                  </button>
                </div>
                <div className="flex gap-1 ml-auto">
                  <button className={headerBtnClass} onClick={() => setViewerFullscreen(v => !v)}>
                    {viewerFullscreen ? td('viewer_exit_fullscreen') : td('viewer_fullscreen')}
                  </button>
                  <button className={headerBtnClass} onClick={() => setShowMirador(v => !v)}>
                    {showMirador ? td('viewer_standard_viewer') : td('viewer_open_mirador')}
                  </button>
                  <button
                    className={headerBtnClass}
                    onClick={() => { setViewerVisible(false); setViewerFullscreen(false); setShowMirador(false); }}
                  >
                    {td('viewer_hide')}
                  </button>
                </div>
              </div>

              {/* Viewer body */}
              <div className="flex-1 overflow-hidden min-h-0">
                {showMirador ? (
                  <iframe className="block w-full h-full border-0" title="Mirador viewer" src={miradorEmbedUrl} allowFullScreen />
                ) : selectedCanvasId ? (
                  <EditorContentViewer canvasId={selectedCanvasId} height={viewerHeight} />
                ) : null}
              </div>
            </div>
          )}

          {/* Draggable divider */}
          {viewerVisible && !viewerFullscreen && (
            <div
              className="group w-[6px] flex-shrink-0 cursor-col-resize bg-gray-300 flex items-center justify-center transition-colors duration-[0.15s] select-none z-[10] hover:bg-[var(--cs-primary)] active:bg-[var(--cs-primary)]"
              onMouseDown={handleDividerMouseDown}
            >
              <span className="block w-[2px] h-8 bg-black/25 rounded-sm group-hover:bg-white/50 group-active:bg-white/50" />
            </div>
          )}

          {/* Right form panel */}
          <div className="flex-1 overflow-y-auto flex flex-col bg-white border-l border-gray-300 min-w-0">
            {!viewerVisible && (
              <div className="px-6 pt-[10px] flex-shrink-0">
                <button
                  className="block w-full px-3 py-[7px] bg-white text-[var(--cs-primary)] border border-[var(--cs-primary)] rounded text-[0.85rem] cursor-pointer text-center transition-colors duration-150 hover:bg-[var(--cs-primary)] hover:text-white"
                  onClick={() => setViewerVisible(true)}
                >
                  {td('viewer_show_image')}
                </button>
              </div>
            )}

            {headerSlot && (
              <div className="px-6 pt-4 pb-3 border-b border-gray-300 flex-shrink-0">
                {headerSlot}
              </div>
            )}

            {!captureModel ? (
              <div className="flex-1 flex flex-col items-center justify-center gap-3 text-gray-500 text-[0.9rem]">
                <div className="w-7 h-7 border-[3px] border-gray-200 border-t-[var(--cs-primary)] rounded-full animate-spin" />
                <p>{t('loading')}…</p>
              </div>
            ) : preventFurtherSubmission ? (
              <div className="flex-1 flex flex-col items-center justify-center gap-2 p-6 text-center text-gray-900">
                <div className="text-[2.5rem] text-[var(--cs-secondary)] leading-none">✓</div>
                <p className="text-[1.1rem] font-semibold m-0">{t('Task is complete!')}</p>
                <p>{t('Thank you for your submission.')}</p>
              </div>
            ) : !canContribute ? (
              <div className="flex-1 flex flex-col items-center justify-center gap-2 p-6 text-center text-gray-900">
                <p>{t('You can not contribute to this canvas')}</p>
              </div>
            ) : (
              <>
                {/* [&_*]:text-[0.9rem] downsizes all Madoc form field labels to match original ddt-editor-fields * rule */}
                <div className="flex-1 px-5 py-5 pb-2 [&_*]:text-[0.9rem]">
                  <CsDebugLogger />
                  <EditorSlots.TopLevelEditor />
                </div>
                <div className="px-5 py-3 border-t border-gray-300 bg-gray-50">
                  <EditorSlots.SubmitButton afterSave={handleAfterSave} />
                </div>
              </>
            )}

            {footerSlot && (
              <div className="px-6 pb-5 mt-auto flex-shrink-0">
                {footerSlot}
              </div>
            )}
          </div>
        </div>
      </RevisionProviderWithFeatures>
    </DynamicVaultContext>
  );
}
