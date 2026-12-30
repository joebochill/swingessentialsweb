import React, { JSX, useState } from 'react';
import {
    Button,
    Typography,
    Card,
    CardHeader,
    IconButton,
    List,
    ListItem,
    ListItemIcon,
    ListItemText,
    Stack,
    Skeleton,
    LinearProgress,
} from '@mui/material';
import { Add, Security, Edit, Download } from '@mui/icons-material';

import bg from '../../../assets/images/banners/pros2.jpg';
import { FullDiscount, useGetDiscountsQuery } from '../../../redux/apiServices/packagesService';
import { useGetEmailCampaignsQuery } from '../../../redux/apiServices/adminEmailsService';
import { getCampaignSentDate, formatCampaignDate } from '../../../utilities/campaignDateUtils';
import { Banner } from '../../layout/Banner';
import { SectionBlurb } from '../../common/SectionBlurb';
import { AdminActionToolbar } from '../../common/AdminActionToolbar';
import { Section } from '../../layout/Section';
import { EditDiscountDialog } from './EditDiscountDialog';
import { EmailBlastDialog } from './EmailBlastDialog';
import { useGetLogsMutation } from '../../../redux/apiServices/logsService';

const BlankDiscount: FullDiscount = {
    id: -1,
    code: '',
    description: '',
    type: 'percent',
    value: '',
    expires: -1,
    quantity: 0,
};

type DialogOpen = {
    open: boolean;
    isNew: boolean;
};

export const AdminPortalPage: React.FC = (): JSX.Element => {
    const { data: discounts = [], isLoading: isLoadingDiscounts } = useGetDiscountsQuery();
    const [downloadLogs] = useGetLogsMutation();

    const [activeDiscount, setActiveDiscount] = useState<FullDiscount | null>(null);
    const [showDiscountDialog, setShowDiscountDialog] = useState<DialogOpen>({ open: false, isNew: true });
    const [showEmailBlastDialog, setShowEmailBlastDialog] = useState<boolean>(false);
    const [hasActiveCampaign, setHasActiveCampaign] = useState<boolean>(false);

    const {
        data: campaigns = [],
        isLoading: isLoadingCampaigns,
        refetch: refetchCampaigns,
    } = useGetEmailCampaignsQuery(undefined, {
        pollingInterval: hasActiveCampaign ? 60000 : 0,
    });

    const syncActivePolling = (list: typeof campaigns) => {
        const anyInProgress = list.some((campaign) => campaign.status === 'queued' || campaign.status === 'processing');
        setHasActiveCampaign(anyInProgress);
    };

    const refreshCampaigns = async () => {
        const result = await refetchCampaigns();
        if (result.data) {
            syncActivePolling(result.data);
        }
    };

    return (
        <>
            <Banner background={{ src: bg, position: 'right bottom' }}>
                <SectionBlurb
                    icon={<Security fontSize={'inherit'} />}
                    headline={'Admin Portal'}
                    subheading={'Do the dirty'}
                    body={`This page will give you access to common behind-the-scenes administrative actions, including updating packages, adding discount codes, etc.`}
                    sx={{ color: 'primary.contrastText', zIndex: 100, maxWidth: 900 }}
                />
            </Banner>
            <AdminActionToolbar show>
                <Button
                    variant={'text'}
                    color={'secondary'}
                    onClick={async (): Promise<void> => {
                        try {
                            const result = await downloadLogs().unwrap();
                            if (result.url) {
                                const link = document.createElement('a');
                                link.href = result.url;
                                link.download = 'logs.zip';
                                document.body.appendChild(link);
                                link.click();
                                link.remove();
                                window.URL.revokeObjectURL(result.url);
                            } else {
                                console.error('Error downloading logs: No URL returned');
                            }
                        } catch (error) {
                            console.error('Error downloading logs:', error);
                        }
                    }}
                    startIcon={<Download />}
                >
                    Get Logs
                </Button>
            </AdminActionToolbar>

            <EditDiscountDialog
                isNew={showDiscountDialog.isNew}
                discount={showDiscountDialog.isNew ? BlankDiscount : activeDiscount ? activeDiscount : BlankDiscount}
                open={showDiscountDialog.open}
                onClose={(): void => {
                    setShowDiscountDialog({ open: false, isNew: showDiscountDialog.isNew });
                }}
            />

            <EmailBlastDialog
                open={showEmailBlastDialog}
                onClose={(): void => {
                    setShowEmailBlastDialog(false);
                    void refreshCampaigns();
                }}
                onCampaignQueued={() => {
                    setHasActiveCampaign(true);
                    void refreshCampaigns();
                }}
            />

            <Section sx={{ alignItems: 'center' }}>
                <Stack
                    direction={{ xs: 'column', md: 'row' }}
                    spacing={3}
                    sx={{ width: '100%', maxWidth: 1048, alignItems: 'flex-start' }}
                >
                    <Card sx={{ width: '100%', flex: { md: '1 1 0px' } }}>
                        <CardHeader
                            title={'Available Discounts'}
                            slotProps={{
                                title: { variant: 'subtitle2' },
                            }}
                            action={
                                <IconButton
                                    aria-label="New Discount"
                                    onClick={(): void => setShowDiscountDialog({ open: true, isNew: true })}
                                    sx={{ color: 'common.white' }}
                                >
                                    <Add />
                                </IconButton>
                            }
                        />
                        <List disablePadding>
                            {discounts.map((discount, ind) => (
                                <ListItem key={`discount_${ind}`} divider={ind !== discounts.length - 1}>
                                    <ListItemIcon>
                                        <Edit
                                            onClick={(): void => {
                                                setActiveDiscount(discount);
                                                setShowDiscountDialog({ open: true, isNew: false });
                                            }}
                                            sx={{ cursor: 'pointer' }}
                                        />
                                    </ListItemIcon>
                                    <ListItemText primary={discount.code} secondary={discount.description} />
                                    <Stack
                                        direction={'row'}
                                        spacing={1}
                                        sx={{
                                            alignItems: 'center',
                                        }}
                                    >
                                        <Typography
                                            variant={'overline'}
                                            sx={{
                                                fontSize: 10,
                                                display: 'block',
                                                lineHeight: 1,
                                                p: 0.75,
                                                backgroundColor: 'success.main',
                                                color: 'success.contrastText',
                                                fontWeight: 900,
                                            }}
                                        >
                                            {`${discount.type === 'amount' ? '$' : ''}${parseInt(
                                                discount.value,
                                                10
                                            ).toFixed(0)}${discount.type === 'percent' ? '%' : ''}`}
                                        </Typography>

                                        {parseInt(`${discount.quantity}`, 10) !== -1 && (
                                            <Typography
                                                variant={'overline'}
                                                sx={{
                                                    fontSize: 10,
                                                    display: 'block',
                                                    lineHeight: 1,
                                                    p: 0.75,
                                                    backgroundColor: 'primary.main',
                                                    color: 'primary.contrastText',
                                                    fontWeight: 900,
                                                }}
                                            >
                                                {`${discount.quantity} Left`}
                                            </Typography>
                                        )}
                                    </Stack>
                                </ListItem>
                            ))}
                            {isLoadingDiscounts &&
                                discounts.length === 0 &&
                                Array.from({ length: 8 }).map((_, i) => (
                                    <ListItem key={i} dense divider>
                                        <Skeleton sx={{ width: '100%', height: 64 }} />
                                    </ListItem>
                                ))}
                        </List>
                    </Card>

                    <Card sx={{ width: '100%', flex: { md: '1 1 0px' } }}>
                        <CardHeader
                            title={'Recent Email Campaigns'}
                            slotProps={{
                                title: { variant: 'subtitle2' },
                            }}
                            action={
                                <IconButton
                                    aria-label="New Email Campaign"
                                    onClick={(): void => setShowEmailBlastDialog(true)}
                                    sx={{ color: 'common.white' }}
                                >
                                    <Add />
                                </IconButton>
                            }
                        />
                        <List disablePadding>
                            {campaigns.map((campaign, ind) => {
                                const processed = campaign.sent_count + campaign.failed_count;
                                const pct =
                                    campaign.total_count > 0
                                        ? Math.min(100, Math.round((processed / campaign.total_count) * 100))
                                        : 0;
                                const isActive = campaign.status === 'queued' || campaign.status === 'processing';
                                const sentDate = getCampaignSentDate(campaign);
                                const datePrefix = campaign.completed_at
                                    ? 'Sent'
                                    : campaign.started_at
                                      ? 'Started'
                                      : 'Queued';
                                const datePart = sentDate ? `${datePrefix} ${formatCampaignDate(sentDate)}` : null;

                                return (
                                    <ListItem
                                        key={campaign.id}
                                        divider={ind !== campaigns.length - 1}
                                        sx={{ flexDirection: 'column', alignItems: 'stretch' }}
                                    >
                                        <Stack
                                            direction="row"
                                            spacing={1}
                                            sx={{ justifyContent: 'space-between', alignItems: 'center' }}
                                        >
                                            <ListItemText
                                                primary={`#${campaign.id} · ${campaign.subject} ${datePart ? `(${datePart})` : ''}`}
                                                secondary={`${campaign.status} · ${campaign.sent_count}/${campaign.total_count} sent${campaign.failed_count > 0 ? ` (${campaign.failed_count} failed)` : ''}`}
                                            />
                                        </Stack>
                                        {isActive && (
                                            <LinearProgress
                                                variant="determinate"
                                                value={pct}
                                                color="secondary"
                                                sx={{ mt: 1 }}
                                            />
                                        )}
                                    </ListItem>
                                );
                            })}
                            {!isLoadingCampaigns && campaigns.length === 0 && (
                                <ListItem>
                                    <ListItemText secondary="No email campaigns sent yet." />
                                </ListItem>
                            )}
                            {isLoadingCampaigns && campaigns.length === 0 && (
                                <ListItem dense>
                                    <Skeleton sx={{ width: '100%', height: 56 }} />
                                </ListItem>
                            )}
                        </List>
                    </Card>
                </Stack>
            </Section>
        </>
    );
};
