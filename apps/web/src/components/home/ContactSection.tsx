import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslation } from 'react-i18next';
import type { z } from 'zod';
import { PROJECT_ADDRESS, contactSchema } from '@nestville/shared';
import FormError from '../FormError';
import { api } from '../../lib/api';
import { applyApiError } from '../../lib/forms';
import { useAuth } from '../../auth/context';

type Values = z.input<typeof contactSchema>;

const input =
  'block w-full appearance-none rounded-md border border-gray-300 px-3 py-2 placeholder-gray-400 shadow-sm focus:border-purple-500 focus:outline-none focus:ring-purple-500 sm:text-sm';
const label = 'block text-sm font-medium text-gray-700';

// Optional public contact details, set at build time; nothing is shown unless they exist.
const CONTACT_EMAIL = import.meta.env.VITE_CONTACT_EMAIL as string | undefined;
const CONTACT_PHONE = import.meta.env.VITE_CONTACT_PHONE as string | undefined;

/** Port of the legacy ContactUs block ("It's Easy to Find Us"); the form posts to /contact. */
export default function ContactSection({ headingLevel = 2 }: { headingLevel?: 1 | 2 }) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const [sent, setSent] = useState(false);
  const [formError, setFormError] = useState('');
  const { register, handleSubmit, setError, reset, formState } = useForm<Values>({
    resolver: zodResolver(contactSchema),
    defaultValues: { name: user?.name ?? '', email: user?.email ?? '' },
  });
  const { errors, isSubmitting } = formState;
  const Heading = headingLevel === 1 ? 'h1' : 'h2';

  const onSubmit = handleSubmit(async (values) => {
    setFormError('');
    try {
      await api('/contact', { method: 'POST', body: values });
      setSent(true);
      reset({
        name: user?.name ?? '',
        email: user?.email ?? '',
        mobile: '',
        city: '',
        message: '',
      });
    } catch (err) {
      setFormError(applyApiError(err, setError));
    }
  });

  return (
    <section
      id="contact"
      className="flex min-h-screen items-center justify-center bg-purple-100 px-6 py-12 lg:px-8"
    >
      <div className="w-full max-w-4xl rounded-lg bg-white p-6 shadow-lg sm:p-10">
        <Heading className="mb-4 text-center text-3xl font-extrabold text-purple-700 sm:text-4xl">
          {t('contact.title')}
        </Heading>
        <p className="mb-8 text-center text-gray-600">{t('contact.intro')}</p>
        <div className="mb-6 grid grid-cols-1 gap-8 md:grid-cols-2">
          <address className="not-italic text-gray-600">
            <p>
              <strong>{t('contact.address')}:</strong> {PROJECT_ADDRESS}, West Bengal, India
            </p>
            {CONTACT_PHONE && (
              <p className="mt-2 text-sm">
                <strong>{t('contact.phone')}:</strong>{' '}
                <a href={`tel:${CONTACT_PHONE}`}>{CONTACT_PHONE}</a>
              </p>
            )}
            {CONTACT_EMAIL && (
              <p className="mt-2 text-sm">
                <strong>{t('contact.email')}:</strong>{' '}
                <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>
              </p>
            )}
            <p className="mt-4 text-sm">{t('contact.formNote')}</p>
          </address>
          <form onSubmit={onSubmit} noValidate className="grid grid-cols-1 gap-6 md:grid-cols-2">
            <div className="md:col-span-1">
              <label htmlFor="contact-name" className={label}>
                {t('contact.name')}
              </label>
              <input
                id="contact-name"
                autoComplete="name"
                className={input}
                aria-invalid={!!errors.name}
                {...register('name')}
              />
              <FormError message={errors.name?.message} />
            </div>
            <div className="md:col-span-1">
              <label htmlFor="contact-email" className={label}>
                {t('contact.email')}
              </label>
              <input
                id="contact-email"
                type="email"
                autoComplete="email"
                className={input}
                aria-invalid={!!errors.email}
                {...register('email')}
              />
              <FormError message={errors.email?.message} />
            </div>
            <div className="md:col-span-1">
              <label htmlFor="contact-mobile" className={label}>
                {t('contact.mobile')}{' '}
                <span className="font-normal text-gray-500">({t('common.optional')})</span>
              </label>
              <input
                id="contact-mobile"
                type="tel"
                autoComplete="tel"
                className={input}
                aria-invalid={!!errors.mobile}
                {...register('mobile')}
              />
              <FormError message={errors.mobile?.message} />
            </div>
            <div className="md:col-span-1">
              <label htmlFor="contact-city" className={label}>
                {t('contact.city')}{' '}
                <span className="font-normal text-gray-500">({t('common.optional')})</span>
              </label>
              <input
                id="contact-city"
                autoComplete="address-level2"
                className={input}
                {...register('city')}
              />
            </div>
            <div className="md:col-span-2">
              <label htmlFor="contact-message" className={label}>
                {t('contact.message')}
              </label>
              <textarea
                id="contact-message"
                rows={4}
                className={input}
                aria-invalid={!!errors.message}
                {...register('message')}
              />
              <FormError message={errors.message?.message} />
            </div>
            <div className="md:col-span-2">
              <FormError message={formError} />
              {sent && (
                <p role="status" className="mb-3 rounded-md bg-green-50 p-3 text-sm text-green-800">
                  {t('contact.sent')}
                </p>
              )}
              <button
                type="submit"
                disabled={isSubmitting}
                className="flex min-h-11 w-full justify-center rounded-md border border-transparent bg-purple-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-purple-700 focus:outline-none focus:ring-2 focus:ring-purple-500 focus:ring-offset-2 disabled:opacity-60"
              >
                {isSubmitting ? t('common.pleaseWait') : t('contact.send')}
              </button>
            </div>
          </form>
        </div>
      </div>
    </section>
  );
}
