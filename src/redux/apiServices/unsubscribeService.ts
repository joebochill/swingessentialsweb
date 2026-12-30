import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react';
import type { FetchBaseQueryError } from '@reduxjs/toolkit/query';
import { BASE_API_URL } from '../../constants';
import { prepareHeaders } from './utils/prepareHeaders';

export type UnsubscribeCategory = 'marketing' | 'newsletter' | 'reminders';

export type UnsubscribeResponse = {
    success?: boolean;
    alreadyUnsubscribed?: boolean;
    category?: UnsubscribeCategory;
    message?: string;
};

type ApiErrorPayload = {
    code?: number;
    error?: string;
    message?: string;
};

const isApiErrorPayload = (data: unknown): data is ApiErrorPayload => typeof data === 'object' && data !== null;

const unsubscribeApi = createApi({
    reducerPath: 'unsubscribeApi',
    baseQuery: fetchBaseQuery({
        baseUrl: BASE_API_URL,
        prepareHeaders,
    }),
    endpoints: (builder) => ({
        unsubscribeFromEmails: builder.mutation<UnsubscribeResponse, string>({
            query: (token) => ({
                url: 'unsubscribe',
                method: 'POST',
                body: { token },
            }),
            transformErrorResponse: (response: FetchBaseQueryError): string => {
                if (response.status === 'FETCH_ERROR') {
                    return 'Network error while updating your email preferences. Please try again.';
                }
                if (response.status === 'PARSING_ERROR') {
                    return 'Received an unexpected response from the server. Please try again.';
                }

                const payload = isApiErrorPayload(response.data) ? response.data : undefined;
                const code = payload?.code;

                switch (code) {
                    case 400:
                    case 400401:
                        return 'This unsubscribe link is invalid or malformed. Please manage your preferences in your profile.';
                    case 410:
                    case 400402:
                        return 'This unsubscribe link has expired. You can update your email preferences anytime in your profile.';
                    default:
                        return (
                            payload?.message ||
                            payload?.error ||
                            'We could not process your unsubscribe request. Please try again.'
                        );
                }
            },
        }),
    }),
});

export const { useUnsubscribeFromEmailsMutation } = unsubscribeApi;
export default unsubscribeApi;
