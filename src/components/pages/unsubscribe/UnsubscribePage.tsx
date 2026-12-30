import React, { useEffect, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Button, CircularProgress, Stack, Typography } from '@mui/material';
import bg from '../../../assets/images/banners/landing.jpg';
import { ROUTES } from '../../../constants/routes';
import { useUnsubscribeFromEmailsMutation, UnsubscribeCategory } from '../../../redux/apiServices/unsubscribeService';
import { Banner } from '../../layout/Banner';

const CATEGORY_LABELS: Record<UnsubscribeCategory, string> = {
    marketing: 'Marketing',
    newsletter: 'Newsletters',
    reminders: 'Reminders',
};

export const UnsubscribePage: React.FC = () => {
    const navigate = useNavigate();
    const { token: paramToken } = useParams<{ token?: string }>();
    const [searchParams] = useSearchParams();

    const token = paramToken || searchParams.get('token') || '';

    const [unsubscribe, { data, error, isLoading, isUninitialized, isSuccess }] = useUnsubscribeFromEmailsMutation();

    const [confirmed, setConfirmed] = useState(false);

    useEffect(() => {
        if (!token || !confirmed || !isUninitialized) return;

        let cancelled = false;

        const run = async (): Promise<void> => {
            try {
                await unsubscribe(token).unwrap();
            } catch {
                if (!cancelled) {
                    // Mutation hook captures the error state
                }
            }
        };

        void run();

        return () => {
            cancelled = true;
        };
    }, [token, confirmed, isUninitialized, unsubscribe]);

    const errorMessage =
        typeof error === 'string'
            ? error
            : error && 'message' in error && typeof error.message === 'string'
              ? error.message
              : null;

    const categoryLabel = data?.category ? CATEGORY_LABELS[data.category] : 'email';

    return (
        <Banner background={{ src: bg, position: 'center 70%' }} justifyContent={'center'}>
            <Stack
                spacing={2}
                sx={{
                    alignItems: 'center',
                    width: '80%',
                    maxWidth: 512,
                    color: 'primary.contrastText',
                    textAlign: 'center',
                }}
            >
                {!token && (
                    <>
                        <Typography variant={'h6'}>
                            Missing unsubscribe token. Please use the link from your email or manage preferences in your
                            profile.
                        </Typography>
                        <Button
                            fullWidth
                            variant={'contained'}
                            color={'primary'}
                            onClick={(): void => {
                                navigate(ROUTES.PROFILE);
                            }}
                        >
                            Go to Profile
                        </Button>
                    </>
                )}

                {token && !confirmed && isUninitialized && (
                    <>
                        <Typography variant={'h6'}>Confirm that you want to unsubscribe from these emails.</Typography>
                        <Typography variant={'body2'} sx={{ opacity: 0.9 }}>
                            Account and lesson notifications are managed separately in your profile settings.
                        </Typography>
                        <Button
                            fullWidth
                            variant={'contained'}
                            color={'primary'}
                            onClick={(): void => setConfirmed(true)}
                        >
                            Unsubscribe
                        </Button>
                    </>
                )}

                {isLoading && (
                    <>
                        <CircularProgress color={'inherit'} />
                        <Typography variant={'h6'}>Updating your email preferences...</Typography>
                    </>
                )}

                {isSuccess && (
                    <>
                        <Typography variant={'h6'}>
                            {data?.alreadyUnsubscribed
                                ? `You are already unsubscribed from ${categoryLabel} emails.`
                                : `You have been unsubscribed from ${categoryLabel} emails.`}
                        </Typography>
                        <Button
                            fullWidth
                            variant={'contained'}
                            color={'primary'}
                            onClick={(): void => {
                                navigate(ROUTES.PROFILE);
                            }}
                        >
                            Manage Preferences
                        </Button>
                    </>
                )}

                {errorMessage && (
                    <>
                        <Typography variant={'h6'}>{errorMessage}</Typography>
                        <Button
                            fullWidth
                            variant={'contained'}
                            color={'primary'}
                            onClick={(): void => {
                                navigate(ROUTES.PROFILE);
                            }}
                        >
                            Go to Profile
                        </Button>
                    </>
                )}
            </Stack>
        </Banner>
    );
};
