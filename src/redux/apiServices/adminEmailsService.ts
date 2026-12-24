import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react';
import type { FetchBaseQueryError } from '@reduxjs/toolkit/query';
import { BASE_API_URL } from '../../constants';
import { prepareHeaders } from './utils/prepareHeaders';

export type EmailBlastType = 'marketing' | 'newsletter' | 'reminder';
export type EmailCampaignStatus = 'queued' | 'processing' | 'completed' | 'completed_with_errors' | 'failed';

export type EmailBlastRequest =
    | {
          testRecipient: string;
          subject?: string;
          title?: string;
          html?: string;
          body?: string;
          type?: EmailBlastType;
          audience?: 'all';
      }
    | {
          subject: string;
          title: string;
          html: string;
          type: EmailBlastType;
          audience: 'all';
          testRecipient?: never;
      };

export type EmailBlastResponse =
    | {
          message: string;
          mode: 'test';
          recipient: string;
      }
    | {
          message: string;
          campaignId: number;
          totalCount: number;
          type: EmailBlastType;
          audience: 'all';
          status: 'queued';
      };

export type EmailBlastPreviewRequest = {
    type: EmailBlastType;
    audience?: 'all';
    subject: string;
    title: string;
    html: string;
};

export type EmailBlastPreviewResponse = {
    subject?: string;
    type?: EmailBlastType;
    audience?: 'all' | 'manual';
    recipientCount?: number;
    html: string;
    text?: string;
};

export type EmailCampaignSummary = {
    id: number;
    subject: string;
    title: string;
    type: EmailBlastType;
    audience: 'all' | 'manual';
    created_by: string;
    status: EmailCampaignStatus;
    total_count: number;
    sent_count: number;
    failed_count: number;
    last_error: string | null;
    created_at: string;
    started_at: string | null;
    completed_at: string | null;
};

export type EmailCampaignFailure = {
    id: number;
    username: string;
    user_email: string;
    attempts: number;
    last_error: string | null;
};

export type EmailCampaignDetail = EmailCampaignSummary & {
    failures: EmailCampaignFailure[];
};

export type EmailAsset = {
    name: string;
    url: string;
    size: number;
    updatedAt: string;
};

export type EmailAssetsResponse = {
    assets: EmailAsset[];
};

type ApiErrorPayload = {
    error?: string;
    message?: string;
};

const isApiErrorPayload = (data: unknown): data is ApiErrorPayload => typeof data === 'object' && data !== null;

export const adminEmailsApi = createApi({
    reducerPath: 'adminEmailsApi',
    baseQuery: fetchBaseQuery({
        baseUrl: BASE_API_URL,
        prepareHeaders,
    }),
    tagTypes: ['EmailCampaigns', 'EmailCampaign', 'EmailAssets'],
    endpoints: (builder) => ({
        previewEmailBlast: builder.mutation<EmailBlastPreviewResponse, EmailBlastPreviewRequest>({
            query: (payload) => ({
                url: 'admin/emails/preview',
                method: 'POST',
                body: payload,
            }),
            transformErrorResponse: (response: FetchBaseQueryError): string => {
                if (response.status === 'FETCH_ERROR') {
                    return 'Network error while generating email preview.';
                }
                if (response.status === 'PARSING_ERROR') {
                    return 'Received an unexpected preview response from the server.';
                }
                const payload = isApiErrorPayload(response.data) ? response.data : undefined;
                return payload?.message || payload?.error || 'Failed to generate email preview.';
            },
        }),
        sendEmailBlast: builder.mutation<EmailBlastResponse, EmailBlastRequest>({
            query: (payload) => ({
                url: 'admin/emails/blast',
                method: 'POST',
                body: payload,
            }),
            invalidatesTags: (result) =>
                result && 'campaignId' in result
                    ? ['EmailCampaigns', { type: 'EmailCampaign', id: result.campaignId }]
                    : [],
            transformErrorResponse: (response: FetchBaseQueryError): string => {
                if (response.status === 'FETCH_ERROR') {
                    return 'Network error while sending email blast. Please try again.';
                }
                if (response.status === 'PARSING_ERROR') {
                    return 'Received an unexpected response from the server.';
                }
                const payload = isApiErrorPayload(response.data) ? response.data : undefined;
                return payload?.message || payload?.error || 'Failed to send email blast.';
            },
        }),
        getEmailCampaigns: builder.query<EmailCampaignSummary[], void>({
            query: () => 'admin/emails/campaigns',
            providesTags: ['EmailCampaigns'],
        }),
        getEmailCampaignById: builder.query<EmailCampaignDetail, number>({
            query: (id) => `admin/emails/campaigns/${id}`,
            providesTags: (_result, _error, id) => [{ type: 'EmailCampaign', id }],
        }),
        getEmailAssets: builder.query<EmailAssetsResponse, void>({
            query: () => 'admin/emails/assets',
            providesTags: ['EmailAssets'],
            transformErrorResponse: (response: FetchBaseQueryError): string => {
                if (response.status === 'FETCH_ERROR') {
                    return 'Network error while loading email images.';
                }
                const payload = isApiErrorPayload(response.data) ? response.data : undefined;
                return payload?.message || payload?.error || 'Failed to load email images.';
            },
        }),
        uploadEmailAsset: builder.mutation<EmailAsset, FormData>({
            query: (formData) => ({
                url: 'admin/emails/assets',
                method: 'POST',
                body: formData,
            }),
            invalidatesTags: ['EmailAssets'],
            transformErrorResponse: (response: FetchBaseQueryError): string => {
                if (response.status === 'FETCH_ERROR') {
                    return 'Network error while uploading email image.';
                }
                const payload = isApiErrorPayload(response.data) ? response.data : undefined;
                return payload?.message || payload?.error || 'Failed to upload email image.';
            },
        }),
    }),
});

export const {
    usePreviewEmailBlastMutation,
    useSendEmailBlastMutation,
    useGetEmailCampaignsQuery,
    useGetEmailCampaignByIdQuery,
    useLazyGetEmailAssetsQuery,
    useUploadEmailAssetMutation,
} = adminEmailsApi;
export default adminEmailsApi;
