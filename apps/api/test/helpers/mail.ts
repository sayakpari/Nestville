import { setMailer, type MailMessage } from '../../src/lib/mail/mailer.js';

/** Records sent emails instead of writing them to disk. */
export function recordMail() {
  const sent: MailMessage[] = [];
  setMailer({ send: async (m) => void sent.push(m) });
  return {
    sent,
    last: () => sent.at(-1),
    /** Pulls the ?token=… out of the last email's link. */
    lastToken: () => {
      const m = sent.at(-1)?.text.match(/token=([\w%-]+)/);
      return m ? decodeURIComponent(m[1]!) : undefined;
    },
    clear: () => void sent.splice(0),
  };
}
