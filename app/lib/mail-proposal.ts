// Zonă: shared — blocul mail_proposal din răspunsul modelului.

import type { AiMailProposal, MailRef } from './ai-types';
import { splitEmails } from './meeting-proposal';

const BLOCK_REGEX = /```\s*mail_proposal\s*([\s\S]*?)```/i;

const toEmails = (value: unknown) =>
  Array.isArray(value) ? splitEmails(value.map(String).join(',')) : [];

export function extractMailProposal(
  rawText: string,
  mails: MailRef[]
): { cleanAnswer: string; mailProposal: AiMailProposal | null } {
  const match = rawText.match(BLOCK_REGEX);
  if (!match) return { cleanAnswer: rawText, mailProposal: null };

  const cleanAnswer = rawText.replace(BLOCK_REGEX, '').trim();
  const failed = (reason: string) => ({
    cleanAnswer: `${cleanAnswer}\n\n⚠️ ${reason} Nu s-a trimis niciun mail.`.trim(),
    mailProposal: null,
  });

  try {
    const parsed: unknown = JSON.parse(match[1].trim());
    if (!parsed || typeof parsed !== 'object') return failed('Nu am putut pregăti mailul.');
    const raw = parsed as Record<string, unknown>;

    const replyRef = String(raw.replyRef || '');
    const replyTo = replyRef ? mails.find((m) => m.ref === replyRef) : undefined;
    if (replyRef && !replyTo) return failed('Nu am identificat mailul la care răspunzi.');

    const body = String(raw.body || '').trim();
    if (!body) return failed('Mailul propus nu are conținut.');

    const to = toEmails(raw.to);
    return {
      cleanAnswer,
      mailProposal: {
        to: to.length === 0 && replyTo ? [replyTo.from] : to,
        cc: toEmails(raw.cc),
        subject: replyTo ? replyTo.subject : String(raw.subject || '').trim(),
        body,
        replyTo,
      },
    };
  } catch {
    return failed('Nu am putut pregăti mailul.');
  }
}
