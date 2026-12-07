'use client';

// Exportul Word / Excel din chat: template-uri, preview, editare și descărcare.

import { useEffect, useState } from 'react';
import type { AiDocExport } from '../lib/ai-types';
import type { DocTemplateItem } from '../components/TemplatesModal';

export function useDocExports() {
  // Word / Excel Templates State
  const [templatesModalOpen, setTemplatesModalOpen] = useState(false);
  const [docTemplates, setDocTemplates] = useState<DocTemplateItem[]>([]);
  const [selectedExportTpl, setSelectedExportTpl] = useState<Record<string, string>>({});
  const [generatingDocMsgId, setGeneratingDocMsgId] = useState<string | null>(null);
  const [previewDocMsgId, setPreviewDocMsgId] = useState<string | null>(null);
  const [editingDocMsgId, setEditingDocMsgId] = useState<string | null>(null);
  const [docEdits, setDocEdits] = useState<Record<string, AiDocExport>>({});

  function patchDocExport(
    msgId: string,
    base: AiDocExport,
    updater: (prev: AiDocExport) => AiDocExport
  ) {
    setDocEdits((prev) => ({
      ...prev,
      [msgId]: updater(prev[msgId] || base),
    }));
  }

  useEffect(() => {
    fetch('/api/docs/templates')
      .then((res) => res.json())
      .then((data) => {
        if (data.templates) setDocTemplates(data.templates);
      })
      .catch(() => {});
  }, []);

  // Word / Excel Download helper
async function handleDownloadDoc(msgId: string, exp: AiDocExport) {
    if (!exp || generatingDocMsgId) return;
    setGeneratingDocMsgId(msgId);
    try {
      const matchingTpls = docTemplates.filter((t) => t.file_type === exp.fileType);
      const chosenTplId =
        selectedExportTpl[msgId] ??
        exp.suggestedTemplateId ??
        matchingTpls[0]?.id ??
        null;

      const res = await fetch('/api/docs/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fileType: exp.fileType,
          templateId: chosenTplId,
          fileName: exp.fileName,
          docxData: exp.docxData,
          xlsxData: exp.xlsxData,
        }),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        alert(errData.error || 'Eroare la generarea documentului.');
        return;
      }

      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${exp.fileName.replace(/\.(docx|xlsx)$/i, '')}.${exp.fileType}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } finally {
      setGeneratingDocMsgId(null);
    }
  }

  return {
    templatesModalOpen,
    setTemplatesModalOpen,
    docTemplates,
    setDocTemplates,
    selectedExportTpl,
    setSelectedExportTpl,
    generatingDocMsgId,
    previewDocMsgId,
    setPreviewDocMsgId,
    editingDocMsgId,
    setEditingDocMsgId,
    docEdits,
    patchDocExport,
    handleDownloadDoc,
  };
}

export type DocExports = ReturnType<typeof useDocExports>;
