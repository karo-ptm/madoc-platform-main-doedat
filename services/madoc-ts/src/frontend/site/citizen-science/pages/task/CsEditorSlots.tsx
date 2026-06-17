import React, { useState } from 'react';
import { DefaultInlineEntity } from '@/frontend/shared/capture-models/new/components/DefaultInlineEntity';
import { DefaultInlineProperties } from '@/frontend/shared/capture-models/new/components/DefaultInlineProperties';
import { EditorRenderingConfig } from '@/frontend/shared/capture-models/new/components/EditorSlots';
import { useModelTranslation } from '@/frontend/shared/capture-models/hooks/use-model-translation';

export const CsDebugLogger: React.FC = () => null;

export const CsBreadcrumbs: EditorRenderingConfig['Breadcrumbs'] = () => null;

export const CsInlineEntity: EditorRenderingConfig['InlineEntity'] = props => (
  <DefaultInlineEntity {...props} inlineMode="two-level" />
);

export const CsInlineProperties: EditorRenderingConfig['InlineProperties'] = props => {
  const { t: tModel } = useModelTranslation();
  const [isOpen, setIsOpen] = useState(true);

  

  if (props.type === 'entity' && props.label) {
    return (
      <div className="border border-gray-200 rounded-lg mb-4 overflow-hidden">
        <button
          type="button"
          onClick={() => setIsOpen(v => !v)}
          className="w-full flex justify-between items-center px-4 py-3 bg-gray-50 text-left hover:bg-gray-100 transition-colors cursor-pointer"
        >
          <span className="font-semibold text-gray-800 text-[0.9rem]">{tModel(props.label)}</span>
          <span className="text-gray-500 text-sm">{isOpen ? '▲' : '▼'}</span>
        </button>
        {isOpen && (
          <div className="px-4 py-3">
            <DefaultInlineProperties {...props} label={undefined} />
          </div>
        )}
      </div>
    );
  }

  return <DefaultInlineProperties {...props} />;
};
