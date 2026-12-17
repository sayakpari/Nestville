import { z } from 'zod';
import * as s from '@nestville/shared';

/** JSON Schema straight from the shared Zod schemas, so the docs can't drift from validation. */
const schema = (zs: z.ZodType) => z.toJSONSchema(zs, { io: 'input', unrepresentable: 'any', target: 'openapi-3.0' });

const json = (ref: string) => ({ content: { 'application/json': { schema: { $ref: `#/components/schemas/${ref}` } } } });
const body = (ref: string) => ({ requestBody: { required: true, ...json(ref) } });
const ok = (description = 'OK') => ({ responses: { 200: { description }, '4XX': { $ref: '#/components/responses/Error' } } });
const created = { responses: { 201: { description: 'Created' }, '4XX': { $ref: '#/components/responses/Error' } } };
const auth = { security: [{ bearer: [] }] };
const id = (name = 'id') => ({ name, in: 'path', required: true, schema: { type: 'string', pattern: '^[a-f0-9]{24}$' } });
const op = (tag: string, summary: string, extra: Record<string, unknown> = {}) => ({ tags: [tag], summary, ...ok(), ...extra });

export function buildOpenApi() {
  return {
    openapi: '3.0.3',
    info: {
      title: 'Nestville API',
      version: '1.0.0',
      description:
        'Broker-free messes, PGs and flats near colleges and offices in Kolkata and Hyderabad. All paths are under /api/v1. ' +
        'Log in with POST /auth/login and send the access token as "Authorization: Bearer <token>"; ' +
        'the refresh token lives in an httpOnly cookie scoped to /api/v1/auth. Errors look like ' +
        '{ "error": { "code", "message", "fields"?: [{ "path", "message" }] } }.',
    },
    servers: [{ url: '/api/v1' }],
    tags: ['Auth', 'Me', 'Search', 'Properties', 'Owner', 'Enquiries', 'Agreements', 'Reviews', 'Admin', 'Misc'].map((name) => ({ name })),
    components: {
      securitySchemes: { bearer: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' } },
      responses: {
        Error: {
          description: 'Error',
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  error: {
                    type: 'object',
                    properties: {
                      code: { type: 'string', example: 'VALIDATION_ERROR' },
                      message: { type: 'string' },
                      fields: { type: 'array', items: { type: 'object', properties: { path: { type: 'string' }, message: { type: 'string' } } } },
                    },
                  },
                },
              },
            },
          },
        },
      },
      schemas: {
        Register: schema(s.registerSchema),
        Login: schema(s.loginSchema),
        ForgotPassword: schema(s.forgotPasswordSchema),
        ResetPassword: schema(s.resetPasswordSchema),
        UpdateMe: schema(s.updateMeSchema),
        SearchQuery: schema(s.searchQuerySchema),
        PropertyDraft: schema(s.propertyDraftSchema),
        StatusAction: schema(s.statusActionSchema),
        EnquiryCreate: schema(s.enquiryCreateSchema),
        AgreementRequest: schema(s.agreementRequestSchema),
        AgreementApprove: schema(s.agreementApproveSchema),
        AgreementSign: schema(s.agreementSignSchema),
        AgreementReject: schema(s.agreementRejectSchema),
        ReviewCreate: schema(s.reviewCreateSchema),
        ReviewModerate: schema(s.reviewModerateSchema),
        ReportCreate: schema(s.reportCreateSchema),
        ReportUpdate: schema(s.reportUpdateSchema),
        Contact: schema(s.contactSchema),
      },
    },
    paths: {
      '/health': { get: op('Misc', 'Liveness and database status') },
      '/auth/register': { post: { tags: ['Auth'], summary: 'Create a tenant or owner account', ...body('Register'), ...created } },
      '/auth/login': { post: { tags: ['Auth'], summary: 'Log in; returns user + access token, sets refresh cookie', ...body('Login'), ...ok() } },
      '/auth/refresh': { post: op('Auth', 'Rotate the refresh cookie and get a new access token (204 if not logged in)') },
      '/auth/logout': { post: op('Auth', 'Revoke the refresh token') },
      '/auth/verify-email': { post: op('Auth', 'Confirm an email with the token from the link') },
      '/auth/resend-verification': { post: op('Auth', 'Send the verification email again', auth) },
      '/auth/forgot-password': { post: { tags: ['Auth'], summary: 'Email a reset link (always 200)', ...body('ForgotPassword'), ...ok() } },
      '/auth/reset-password': { post: { tags: ['Auth'], summary: 'Set a new password with the emailed token', ...body('ResetPassword'), ...ok() } },
      '/me': { get: op('Me', 'Current user', auth), patch: { ...op('Me', 'Update name, phone, tenant profile', auth), ...body('UpdateMe') } },
      '/me/saved': { get: op('Me', 'Saved listings (live only)', auth) },
      '/me/saved/{propertyId}': { post: op('Me', 'Save a listing', { ...auth, parameters: [id('propertyId')] }), delete: op('Me', 'Unsave a listing', { ...auth, parameters: [id('propertyId')] }) },
      '/institutions': { get: op('Search', 'Colleges and offices (?q=, ?limit= up to 50)') },
      '/properties': {
        get: op('Search', 'Search live listings: near (institution id) + radiusKm, q, type, gender, sharing, budget, rent, food, amenities, security, sort, page', {
          parameters: [{ name: 'query', in: 'query', style: 'form', explode: true, schema: { $ref: '#/components/schemas/SearchQuery' } }],
        }),
        post: { tags: ['Properties'], summary: 'Create a draft (owner)', ...auth, ...body('PropertyDraft'), ...created },
      },
      '/properties/{id}': {
        get: op('Properties', 'Listing detail (?near= institution id for distance and commute). Exact address only for owner, admin or an approved tenant', { parameters: [id()] }),
        patch: { ...op('Properties', 'Update a listing (owner)', { ...auth, parameters: [id()] }), ...body('PropertyDraft') },
        delete: op('Properties', 'Delete a listing (owner; blocked with approved/signed agreements)', { ...auth, parameters: [id()] }),
      },
      '/properties/{id}/status': { patch: { ...op('Properties', 'submit | pause | resume (owner); approve | reject | verify | unverify (admin)', { ...auth, parameters: [id()] }), ...body('StatusAction') } },
      '/properties/{id}/media': {
        post: op('Properties', 'Upload a photo or 360° image (multipart: file, kind=photo|tour360, roomLabel)', {
          ...auth,
          parameters: [id()],
          requestBody: { content: { 'multipart/form-data': { schema: { type: 'object', properties: { file: { type: 'string', format: 'binary' }, kind: { type: 'string', enum: ['photo', 'tour360'] }, roomLabel: { type: 'string' } } } } } },
        }),
      },
      '/properties/{id}/media/order': { put: op('Properties', 'Reorder photos ({ keys: string[] })', { ...auth, parameters: [id()] }) },
      '/properties/{id}/media/{key}': { delete: op('Properties', 'Remove a photo or 360° image', { ...auth, parameters: [id(), { name: 'key', in: 'path', required: true, schema: { type: 'string' } }] }) },
      '/properties/{id}/enquiries': { post: { tags: ['Enquiries'], summary: 'Message the owner (tenant); joins the existing thread', ...auth, parameters: [id()], ...body('EnquiryCreate'), ...created } },
      '/properties/{id}/agreements': { post: { tags: ['Agreements'], summary: 'Request a bed (tenant)', ...auth, parameters: [id()], ...body('AgreementRequest'), ...created } },
      '/properties/{id}/reviews': {
        get: op('Reviews', 'Visible reviews (?page, ?limit)', { parameters: [id()] }),
        post: { tags: ['Reviews'], summary: 'Review a place (tenant with a signed agreement, once)', ...auth, parameters: [id()], ...body('ReviewCreate'), ...created },
      },
      '/properties/{id}/reports': { post: { tags: ['Reviews'], summary: 'Report a listing', ...auth, parameters: [id()], ...body('ReportCreate'), ...created } },
      '/owner/properties': { get: op('Owner', "Owner's listings with views, enquiries and requests", auth) },
      '/owner/properties/{id}': { get: op('Owner', 'Full listing for the edit wizard', { ...auth, parameters: [id()] }) },
      '/owner/stats': { get: op('Owner', 'Totals and per-listing counts', auth) },
      '/enquiries': { get: op('Enquiries', 'My threads (?status=open|replied|closed)', auth) },
      '/enquiries/{id}': { get: op('Enquiries', 'One thread', { ...auth, parameters: [id()] }), patch: op('Enquiries', 'Close or reopen ({ status })', { ...auth, parameters: [id()] }) },
      '/enquiries/{id}/messages': { post: { tags: ['Enquiries'], summary: 'Reply in a thread', ...auth, parameters: [id()], ...body('EnquiryCreate'), ...created } },
      '/agreements': { get: op('Agreements', 'My agreements (?status=)', auth) },
      '/agreements/{id}': { get: op('Agreements', 'One agreement, with `can` flags for the viewer', { ...auth, parameters: [id()] }) },
      '/agreements/{id}/approve': { patch: { ...op('Agreements', 'Approve a request (owner)', { ...auth, parameters: [id()] }), ...body('AgreementApprove') } },
      '/agreements/{id}/reject': { patch: { ...op('Agreements', 'Decline a request (owner)', { ...auth, parameters: [id()] }), ...body('AgreementReject') } },
      '/agreements/{id}/cancel': { patch: op('Agreements', 'Cancel (tenant or owner, before signing)', { ...auth, parameters: [id()] }) },
      '/agreements/{id}/sign': { post: { ...op('Agreements', 'Sign with your account name (tenant or owner)', { ...auth, parameters: [id()] }), ...body('AgreementSign') } },
      '/agreements/{id}/pdf': {
        get: { tags: ['Agreements'], summary: 'Agreement PDF (approved or signed)', ...auth, parameters: [id()], responses: { 200: { description: 'PDF', content: { 'application/pdf': {} } }, '4XX': { $ref: '#/components/responses/Error' } } },
      },
      '/admin/stats': { get: op('Admin', 'Counts by role and status', auth) },
      '/admin/properties': { get: op('Admin', 'Listings by ?status=pending|reported|live|rejected|paused|draft, ?q=', auth) },
      '/admin/reports': { get: op('Admin', 'Reports (?status=open|resolved)', auth) },
      '/admin/reports/{id}': { patch: { ...op('Admin', 'Resolve or reopen a report', { ...auth, parameters: [id()] }), ...body('ReportUpdate') } },
      '/admin/reviews': { get: op('Admin', 'All reviews (?status=visible|hidden)', auth) },
      '/admin/reviews/{id}': { patch: { ...op('Admin', 'Hide or show a review', { ...auth, parameters: [id()] }), ...body('ReviewModerate') } },
      '/admin/contact': { get: op('Admin', 'Contact form messages (?handled=false)', auth) },
      '/admin/contact/{id}': { patch: op('Admin', 'Mark a message handled ({ handled: boolean })', { ...auth, parameters: [id()] }) },
      '/admin/users': { get: op('Admin', 'Users (?role=, ?q=)', auth) },
      '/contact': { post: { tags: ['Misc'], summary: 'Contact form', ...body('Contact'), ...created } },
    },
  };
}
