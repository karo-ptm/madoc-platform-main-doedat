import React, { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, queryCache } from 'react-query';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router-dom';
import { madocClient } from '../../api/madoc-client';
import { getSiteSlug } from '../../api/slug';
import { useProject } from '../../hooks/use-project';
import { useRouteContext } from '../../hooks/use-route-context';
import { useCitizenScienceNavigation } from '../../hooks/use-citizen-science-navigation';
import { citizenScienceConfig } from '../../citizen-science-config';
import { CsPage } from '../../components/CsPage';
import { LocaleString } from '../../components/LocaleString';
import { AnnotateLayout } from './AnnotateLayout';
import { OpenSeadragonViewer } from './viewer/OpenSeadragonViewer';
import { CaptureModelForm } from './form/CaptureModelForm';
import { createEmptyDocument, setFieldValue, DocumentPath } from './form/document';
import { AnnotationDocument } from '../../capture-model/types/document';
import { CaptureModel, StructureNode } from '../../capture-model/types/capture-model';

function getImageServiceId(canvas: any): string | undefined {
  const annotation = canvas?.items?.[0]?.items?.[0];
  const body = Array.isArray(annotation?.body) ? annotation.body[0] : annotation?.body;
  const service = Array.isArray(body?.service) ? body.service[0] : body?.service;
  return service?.id || service?.['@id'];
}

export function AnnotatePage() {
  const { t } = useTranslation('citizen-science');
  const { projectId, manifestId } = useRouteContext();
  const { data: project } = useProject();
  const { nextUrl } = useCitizenScienceNavigation();
  const navigate = useNavigate();
  const slug = getSiteSlug();

  const [navBottom, setNavBottom] = useState(70);
  useEffect(() => {
    const navbar = document.querySelector('.cs-navbar') as HTMLElement | null;
    if (navbar) setNavBottom(navbar.getBoundingClientRect().bottom);
  }, []);

  const { data: structure, isError: structureError, error: structureErrorObj } = useQuery(
    ['manifest-structure', manifestId],
    () => madocClient.getManifestStructure(manifestId!),
    { enabled: !!manifestId, retry: false }
  );
  const canvases = structure?.items ?? [];
  const [canvasIndex, setCanvasIndex] = useState(0);

  const { data: canvasData } = useQuery(
    ['canvas', canvases[canvasIndex]?.id],
    () => madocClient.getSiteCanvas(canvases[canvasIndex].id),
    { enabled: !!canvases[canvasIndex] }
  );

  const { data: prepared, isError: preparedError, error: preparedErrorObj } = useQuery(
    ['prepare-claim', project?.id, manifestId],
    () => madocClient.prepareClaim(project!.id, { manifestId }),
    { enabled: !!project?.id && !!manifestId, retry: false }
  );

  const { data: model, isError: modelError, error: modelErrorObj } = useQuery<CaptureModel>(
    ['capture-model', prepared?.model?.id],
    () => madocClient.getCaptureModel(prepared!.model!.id),
    { enabled: !!prepared?.model, retry: false }
  );

  const [annotationDocument, setAnnotationDocument] = useState<AnnotationDocument | null>(null);
  const [activeStructure, setActiveStructure] = useState<(StructureNode & { type: 'model' }) | null>(null);

  useEffect(() => {
    if (model) console.log('[CS] full capture model', model);
  }, [model]);

  useEffect(() => {
    if (annotationDocument) console.log('[CS] current document state', annotationDocument);
  }, [annotationDocument]);

  useEffect(() => {
    if (model) setAnnotationDocument(createEmptyDocument(model));
  }, [model]);

  const hasSaved = useRef(false);
  const claimIdRef = useRef<string | undefined>(undefined);
  // Holds the in-flight claim request itself, not just its resolved id — needed because a user
  // can leave faster than the claim POST round-trips. Without awaiting this, releaseClaim would
  // see claimIdRef.current still undefined, skip the abandon entirely, and the claim that finishes
  // arriving moments later (after this component already unmounted) would never get released.
  const claimPromiseRef = useRef<Promise<{ claim: any } | undefined> | null>(null);

  // Fire-and-forget release, used by the effect cleanup below (unmount / browser back-button —
  // cases we can't intercept). Also exposed as an awaitable so in-app navigation links can finish
  // the release BEFORE the next page mounts and fetches, instead of racing it (see handleLeave).
  const releaseClaim = async () => {
    if (hasSaved.current) return;

    let claimId = claimIdRef.current;
    if (!claimId && claimPromiseRef.current) {
      try {
        const result = await claimPromiseRef.current;
        claimId = result?.claim?.id;
      } catch {
        return; // Claim never succeeded — nothing to release.
      }
    }
    if (!claimId) return;

    console.log('[CS] releasing claim', { manifestId, claimId });
    try {
      const result = await madocClient.updateTask(claimId, { status: -1, status_text: 'abandoned' });
      console.log('[CS] abandon result', result);
      // ProjectDetail.tsx's manifest list is cached under ['collection', collectionId] — invalidate by
      // prefix so the "Choose where to start" grid re-fetches and shows the manifest as available again.
      queryCache.invalidateQueries('collection');
    } catch (err) {
      console.error('[CS] abandon failed', err);
    }
  };

  // One combined effect, keyed by manifestId: claims on entry, releases on exit. Using a single
  // effect (rather than separate claim/release effects) matters because React Router does NOT
  // remount this component when only manifestId changes (navigating manifest-to-manifest without
  // returning to ProjectDetail) — only an effect's own cleanup, tied to the same dependency array,
  // is guaranteed to fire for THAT manifest's claim before the next one is created.
  useEffect(() => {
    hasSaved.current = false;
    claimIdRef.current = undefined;
    claimPromiseRef.current = null;

    if (!project?.id || !manifestId) return;

    console.log('[CS] claiming manifest', { projectId: project.id, manifestId });
    const promise = madocClient.createResourceClaim(project.id, { manifestId, status: 0 });
    claimPromiseRef.current = promise;
    promise
      .then(result => {
        console.log('[CS] claim result', result);
        claimIdRef.current = result?.claim?.id;
        if (!claimIdRef.current) {
          console.error('[CS] claim response has no claim.id — release will not work', result);
        }
      })
      .catch(err => console.error('[CS] claim failed', err));

    return () => {
      releaseClaim();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [project?.id, manifestId]);

  const handleLeave = async (to: string) => {
    await releaseClaim();
    navigate(to);
  };

  const [save, { isLoading: saving }] = useMutation(async (status: 'draft' | 'submitted') => {
    if (!model || !annotationDocument || !activeStructure) return;
    await madocClient.createCaptureModelRevision(
      {
        captureModelId: model.id,
        document: annotationDocument,
        revision: { id: crypto.randomUUID(), structureId: activeStructure.id, fields: activeStructure.fields, status },
      },
      status
    );
    hasSaved.current = true;
  });

  if (structureError || preparedError || modelError) {
    const err = structureErrorObj || preparedErrorObj || modelErrorObj;
    return (
      <CsPage>
        <div className="cs-main-wrapper py-16 text-center text-red-600">
          Fout bij laden van de taak: {err instanceof Error ? err.message : String(err)}
        </div>
      </CsPage>
    );
  }

  if (prepared && !prepared.model) {
    return (
      <CsPage>
        <div className="cs-main-wrapper py-16 text-center text-gray-500">
          Dit project heeft geen capture model geconfigureerd, dus deze taak kan niet getoond worden.
        </div>
      </CsPage>
    );
  }

  if (!project || !model || !annotationDocument) {
    return (
      <CsPage>
        <div className="cs-main-wrapper py-16 text-center text-gray-500">{t('pdp_loading')}</div>
      </CsPage>
    );
  }

  const manifestUrl = `${window.location.origin}/s/${slug}/madoc/api/manifests/${manifestId}/export/source`;
  const currentCanvas = canvases[canvasIndex];
  const csSlug = citizenScienceConfig.collectiesSlug;

  const handleChange = (path: DocumentPath, value: unknown) => {
    setAnnotationDocument(doc => (doc ? setFieldValue(doc, path, value) : doc));
  };

  return (
    <CsPage>
      {/* navBottom is measured from the actual navbar, not guessed, so this section's height
          exactly fills the rest of the viewport — no page-level scrollbar on top of the panel's own. */}
      <div className="flex flex-col" style={{ height: `calc(100vh - ${navBottom}px)` }}>
        <div className="px-4 py-2 border-b border-gray-300 flex items-center justify-between flex-shrink-0">
          <nav className="text-[0.85rem] text-gray-500" aria-label="Breadcrumb">
            <Link
              to={`/${csSlug}`}
              onClick={e => {
                e.preventDefault();
                handleLeave(`/${csSlug}`);
              }}
              className="text-[var(--cs-primary)] no-underline hover:underline"
            >
              {t('nav_projects', 'Projecten')}
            </Link>
            <span className="mx-1">›</span>
            <Link
              to={`/${csSlug}/${project.slug}`}
              onClick={e => {
                e.preventDefault();
                handleLeave(`/${csSlug}/${project.slug}`);
              }}
              className="text-[var(--cs-primary)] no-underline hover:underline"
            >
              <LocaleString>{project.label}</LocaleString>
            </Link>
            <span className="mx-1">›</span>
            <LocaleString>{currentCanvas?.label ?? { en: ['...'] }}</LocaleString>
          </nav>
        </div>
        <AnnotateLayout
          manifestUrl={manifestUrl}
          osdViewer={
            <OpenSeadragonViewer
              imageServiceId={getImageServiceId(canvasData?.canvas)}
              canvasIndex={canvasIndex}
              totalCanvases={canvases.length}
              onPrevCanvas={canvasIndex > 0 ? () => setCanvasIndex(i => i - 1) : undefined}
              onNextCanvas={canvasIndex < canvases.length - 1 ? () => setCanvasIndex(i => i + 1) : undefined}
            />
          }
          form={
            <CaptureModelForm
              model={model}
              document={annotationDocument}
              onChange={handleChange}
              onSaveDraft={() => save('draft')}
              onSubmit={() => save('submitted').then(() => nextUrl && navigate(nextUrl))}
              onActiveStructureChange={setActiveStructure}
              saving={saving}
            />
          }
        />
      </div>
    </CsPage>
  );
}
