import { env } from '../../config/env.js';
import type { MailMessage } from './mailer.js';

const link = (path: string) => `${env.CLIENT_URL.split(',')[0]!.replace(/\/$/, '')}${path}`;
const sign = '\n\n— Nestville\nBroker-free PGs, messes and flats near your college or office.';

export const verifyEmailMail = (to: string, name: string, token: string): MailMessage => ({
  to,
  subject: 'Verify your Nestville email',
  text: `Hi ${name},\n\nPlease confirm your email address by opening this link (valid for 24 hours):\n${link(`/verify-email?token=${encodeURIComponent(token)}`)}${sign}`,
});

export const resetPasswordMail = (to: string, name: string, token: string): MailMessage => ({
  to,
  subject: 'Reset your Nestville password',
  text: `Hi ${name},\n\nSomeone (hopefully you) asked to reset your password. Open this link within 30 minutes to choose a new one:\n${link(`/reset-password?token=${encodeURIComponent(token)}`)}\n\nIf you didn't ask for this, you can ignore this email.${sign}`,
});

export const agreementMail = (
  to: string,
  name: string,
  subject: string,
  body: string,
  agreementId: string,
): MailMessage => ({
  to,
  subject: `Nestville: ${subject}`,
  text: `Hi ${name},\n\n${body}\n\nView the agreement: ${link(`/agreements/${agreementId}`)}${sign}`,
});

export const enquiryMail = (
  to: string,
  name: string,
  fromName: string,
  propertyTitle: string,
  text: string,
  path: string,
): MailMessage => ({
  to,
  subject: `Nestville: new message about ${propertyTitle}`,
  text: `Hi ${name},\n\n${fromName} wrote about "${propertyTitle}":\n\n"${text}"\n\nReply here: ${link(path)}${sign}`,
});

export const listingStatusMail = (
  to: string,
  name: string,
  title: string,
  approved: boolean,
  reason?: string,
): MailMessage => ({
  to,
  subject: approved ? `Nestville: "${title}" is live` : `Nestville: "${title}" needs changes`,
  text: approved
    ? `Hi ${name},\n\nGood news: your listing "${title}" was approved and tenants can now find it in search.\n\nManage it here: ${link('/owner')}${sign}`
    : `Hi ${name},\n\nYour listing "${title}" was not approved yet.\nReason: ${reason ?? 'Please review your listing details.'}\n\nFix it and resubmit here: ${link('/owner')}${sign}`,
});
