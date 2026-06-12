import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import './messageform.css';

export type MessageFormData = { title: string; taskUrl: string; body: string };

type Props = {
  onSubmit: (data: MessageFormData) => void;
  onCancel?: () => void;
  initialTaskUrl?: string;
};

export const MessageForm: React.FC<Props> = ({ onSubmit, onCancel, initialTaskUrl = '' }) => {
  const { t } = useTranslation('citizen-science');

  const [fields, setFields] = useState<MessageFormData>({ title: '', taskUrl: initialTaskUrl, body: '' });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fields.title.trim() || !fields.body.trim()) return;
    onSubmit(fields);
    setFields({ title: '', taskUrl: initialTaskUrl, body: '' });
  };

  return (
    <form className="mb-form mb-new-form" onSubmit={handleSubmit}>
      <h2>{t('forum_form_title') || 'Nieuw bericht'}</h2>
      <label>
        {t('forum_form_label_title') || 'Titel'}
        <input
          type="text"
          value={fields.title}
          onChange={e => setFields(p => ({ ...p, title: e.target.value }))}
          placeholder={t('forum_form_placeholder_title') || 'Korte omschrijving van je vraag'}
          required
        />
      </label>
      <label>
        {t('forum_form_label_link') || 'Link naar taak'}
        <input
          type="url"
          value={fields.taskUrl}
          onChange={e => setFields(p => ({ ...p, taskUrl: e.target.value }))}
          placeholder={'https://...'}
        />
      </label>
      <label>
        {t('forum_form_label_body') || 'Bericht'}
        <textarea
          value={fields.body}
          onChange={e => setFields(p => ({ ...p, body: e.target.value }))}
          placeholder={t('forum_form_placeholder_body') || 'Beschrijf je vraag...'}
          rows={4}
          required
        />
      </label>
      <div className="mb-form-actions">
        <button type="submit" className="mb-btn-primary">
          {t('forum_form_submit') || 'Verstuur'}
        </button>
        {onCancel && (
          <button type="button" className="mb-btn-ghost" onClick={onCancel}>
            {t('forum_btn_cancel') || 'Annuleren'}
          </button>
        )}
      </div>
    </form>
  );
};
