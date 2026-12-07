'use client';

// Prompt Studio: template-urile personale (localStorage) și aplicarea template-urilor.

import { useEffect, useState } from 'react';
import { CUSTOM_TEMPLATES_KEY } from '../components/alumnbot/constants';
import type { PromptTemplate } from '../components/alumnbot/types';
import type { ChatCore } from './useChatCore';

export function useCustomTemplates(core: ChatCore) {
  const {
    input,
    setInput,
    thinkingMode,
    setThinkingMode,
  } = core;

  // Prompt Studio Fullscreen State
  const [promptStudioOpen, setPromptStudioOpen] = useState(false);
  const [customTemplates, setCustomTemplates] = useState<PromptTemplate[]>([]);
  const [savingTplName, setSavingTplName] = useState('');
  const [showSaveTplInput, setShowSaveTplInput] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(CUSTOM_TEMPLATES_KEY);
      if (raw) setCustomTemplates(JSON.parse(raw));
    } catch {}
  }, []);

  // Prompt Studio custom templates helpers
  function saveCurrentAsTemplate() {
    if (!input.trim() || !savingTplName.trim()) return;
    const nextTpl: PromptTemplate = {
      id: `custom-${Date.now()}`,
      label: savingTplName.trim(),
      category: 'Personal',
      body: input.trim(),
      suggestedMode: thinkingMode,
    };
    const nextList = [nextTpl, ...customTemplates];
    setCustomTemplates(nextList);
    try {
      localStorage.setItem(CUSTOM_TEMPLATES_KEY, JSON.stringify(nextList));
    } catch {}
    setSavingTplName('');
    setShowSaveTplInput(false);
  }

  function deleteCustomTemplate(id: string) {
    const nextList = customTemplates.filter((t) => t.id !== id);
    setCustomTemplates(nextList);
    try {
      localStorage.setItem(CUSTOM_TEMPLATES_KEY, JSON.stringify(nextList));
    } catch {}
  }

  function applyTemplate(tpl: PromptTemplate) {
    setInput(tpl.body);
    if (tpl.suggestedMode) setThinkingMode(tpl.suggestedMode);
  }

  return {
    promptStudioOpen,
    setPromptStudioOpen,
    customTemplates,
    savingTplName,
    setSavingTplName,
    showSaveTplInput,
    setShowSaveTplInput,
    saveCurrentAsTemplate,
    deleteCustomTemplate,
    applyTemplate,
  };
}

export type CustomTemplates = ReturnType<typeof useCustomTemplates>;
