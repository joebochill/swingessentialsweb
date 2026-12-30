import { EmailCampaignSummary } from '../redux/apiServices/adminEmailsService';

export const getCampaignSentDate = (campaign: EmailCampaignSummary): string | null =>
    campaign.completed_at ?? campaign.started_at ?? campaign.created_at ?? null;

export const formatCampaignDate = (value: string | null): string => {
    if (!value) return '—';
    const parsed = new Date(value);
    if (Number.isNaN(parsed.getTime())) return value;
    return parsed.toLocaleString(undefined, {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
    });
};

export const getCampaignSentLabel = (campaign: EmailCampaignSummary): string => {
    if (campaign.completed_at) {
        return formatCampaignDate(campaign.completed_at);
    }
    if (campaign.started_at) {
        return `Started ${formatCampaignDate(campaign.started_at)}`;
    }
    if (campaign.created_at) {
        return `Queued ${formatCampaignDate(campaign.created_at)}`;
    }
    return '—';
};
