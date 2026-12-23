import React, { JSX, useEffect, useState } from 'react';
import {
    Alert,
    Box,
    Button,
    Dialog,
    DialogActions,
    DialogContent,
    DialogContentText,
    DialogProps,
    DialogTitle,
    FormControl,
    FormHelperText,
    LinearProgress,
    MenuItem,
    Skeleton,
    Stack,
    Tab,
    Tabs,
    ToggleButton,
    ToggleButtonGroup,
    Typography,
} from '@mui/material';
import {
    ArrowBack,
    CheckCircle,
    DesktopWindows,
    FormatBold,
    FormatItalic,
    FormatListBulleted,
    FormatListNumbered,
    Refresh,
    Send,
    Smartphone,
} from '@mui/icons-material';
import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { StyledTextField } from '../../common/StyledInputs';
import {
    EmailBlastType,
    useGetEmailCampaignByIdQuery,
    usePreviewEmailBlastMutation,
    useSendEmailBlastMutation,
} from '../../../redux/apiServices/adminEmailsService';

type EmailBlastDialogProps = Omit<DialogProps, 'onClose'> & {
    open: boolean;
    onClose: () => void;
    onCampaignQueued?: (campaignId: number) => void;
};

const MAX_SUBJECT_LENGTH = 255;
const MAX_TITLE_LENGTH = 255;

const isEditorEmpty = (html: string): boolean => {
    const stripped = html
        .replace(/<[^>]*>/g, '')
        .replace(/&nbsp;/g, ' ')
        .trim();
    return stripped.length === 0;
};

export const EmailBlastDialog: React.FC<EmailBlastDialogProps> = ({
    open,
    onClose,
    onCampaignQueued,
    ...dialogProps
}): JSX.Element => {
    const [type, setType] = useState<EmailBlastType>('newsletter');
    const [subject, setSubject] = useState<string>('');
    const [title, setTitle] = useState<string>('');
    const [htmlBody, setHtmlBody] = useState<string>('');

    const [touched, setTouched] = useState({
        subject: false,
        title: false,
        body: false,
    });

    const [step, setStep] = useState<'compose' | 'confirm' | 'tracking'>('compose');
    const [previewTab, setPreviewTab] = useState<'html' | 'text'>('html');
    const [previewViewport, setPreviewViewport] = useState<'desktop' | 'mobile'>('desktop');
    const [previewHtml, setPreviewHtml] = useState<string>('');
    const [previewText, setPreviewText] = useState<string>('');
    const [recipientCount, setRecipientCount] = useState<number | null>(null);
    const [previewWarning, setPreviewWarning] = useState<string | null>(null);

    const [activeCampaignId, setActiveCampaignId] = useState<number | null>(null);
    const [queuedTotalCount, setQueuedTotalCount] = useState<number>(0);

    const [statusBanner, setStatusBanner] = useState<{ severity: 'success' | 'error'; message: string } | null>(null);

    const [sendBlast, { isLoading }] = useSendEmailBlastMutation();
    const [fetchPreview, { isLoading: isLoadingPreview }] = usePreviewEmailBlastMutation();

    const editor = useEditor({
        extensions: [StarterKit],
        content: '',
        onUpdate: ({ editor: instance }) => {
            setHtmlBody(instance.getHTML());
            setTouched((prev) => (prev.body ? prev : { ...prev, body: true }));
        },
        onBlur: () => {
            setTouched((prev) => (prev.body ? prev : { ...prev, body: true }));
        },
    });

    useEffect(() => {
        if (!editor) return;
        editor.setEditable(!isLoading && step === 'compose');
    }, [editor, isLoading, step]);

    useEffect(() => {
        return () => {
            editor?.destroy();
        };
    }, [editor]);

    const { data: campaignStatus } = useGetEmailCampaignByIdQuery(activeCampaignId ?? 0, {
        skip: !open || step !== 'tracking' || activeCampaignId === null,
        pollingInterval: 3000,
    });

    const trimmedSubject = subject.trim();
    const trimmedTitle = title.trim();

    const subjectError = touched.subject && (!trimmedSubject || trimmedSubject.length > MAX_SUBJECT_LENGTH);
    const titleError = touched.title && (!trimmedTitle || trimmedTitle.length > MAX_TITLE_LENGTH);
    const bodyError = touched.body && isEditorEmpty(htmlBody);

    const isBlastValid =
        trimmedSubject.length > 0 &&
        trimmedSubject.length <= MAX_SUBJECT_LENGTH &&
        trimmedTitle.length > 0 &&
        trimmedTitle.length <= MAX_TITLE_LENGTH &&
        !isEditorEmpty(htmlBody);

    const loadServerPreview = async () => {
        setPreviewWarning(null);
        try {
            const res = await fetchPreview({
                type,
                audience: 'all',
                subject: trimmedSubject,
                title: trimmedTitle,
                html: htmlBody,
            }).unwrap();

            setPreviewHtml(res.html);
            setPreviewText(res.text ?? '');
            setRecipientCount(typeof res.recipientCount === 'number' ? res.recipientCount : null);
        } catch (err) {
            setPreviewHtml('');
            setPreviewText('');
            setRecipientCount(null);
            setPreviewWarning(
                typeof err === 'string'
                    ? `${err} Showing fallback preview.`
                    : 'Could not load server-rendered template preview.'
            );
        }
    };

    const resetComposer = () => {
        setSubject('');
        setTitle('');
        setHtmlBody('');
        setPreviewHtml('');
        setPreviewText('');
        setRecipientCount(null);
        setPreviewWarning(null);
        setPreviewTab('html');
        setTouched({
            subject: false,
            title: false,
            body: false,
        });
        editor?.commands.clearContent();
        setActiveCampaignId(null);
        setQueuedTotalCount(0);
        setStep('compose');
        setStatusBanner(null);
    };

    const handleClose = () => {
        if (isLoading) return;
        if (step === 'tracking') {
            resetComposer();
        } else {
            setStep('compose');
            setStatusBanner(null);
        }
        onClose();
    };

    const handleProceedToReview = async () => {
        setStatusBanner(null);
        setTouched({
            subject: true,
            title: true,
            body: true,
        });
        if (!isBlastValid) return;
        setPreviewTab('html');
        setStep('confirm');
        await loadServerPreview();
    };

    const handleConfirmSendBlast = async () => {
        setStatusBanner(null);
        if (!isBlastValid) {
            setStep('compose');
            return;
        }

        try {
            const res = await sendBlast({
                type,
                audience: 'all',
                subject: trimmedSubject,
                title: trimmedTitle,
                html: htmlBody,
            }).unwrap();

            if ('campaignId' in res) {
                setActiveCampaignId(res.campaignId);
                setQueuedTotalCount(res.totalCount);
                setStep('tracking');
                onCampaignQueued?.(res.campaignId);
            } else {
                setStatusBanner({
                    severity: 'success',
                    message: res.message || 'Email campaign queued.',
                });
                setStep('compose');
            }
        } catch (err) {
            setStatusBanner({
                severity: 'error',
                message: typeof err === 'string' ? err : 'Failed to queue email blast.',
            });
        }
    };

    const total = campaignStatus?.total_count ?? queuedTotalCount;
    const sent = campaignStatus?.sent_count ?? 0;
    const failed = campaignStatus?.failed_count ?? 0;
    const processed = sent + failed;
    const progressPct = total > 0 ? Math.min(100, Math.round((processed / total) * 100)) : 0;
    const currentStatus = campaignStatus?.status ?? 'queued';
    const isFinished =
        currentStatus === 'completed' || currentStatus === 'completed_with_errors' || currentStatus === 'failed';

    return (
        <Dialog
            open={open}
            onClose={(_e, _reason) => handleClose()}
            fullWidth
            maxWidth={step === 'confirm' ? 'md' : 'sm'}
            {...dialogProps}
        >
            <DialogTitle>
                {step === 'compose' && 'Compose Email Blast'}
                {step === 'confirm' && 'Review & Confirm Email Blast'}
                {step === 'tracking' && `Campaign #${activeCampaignId} Progress`}
            </DialogTitle>

            <DialogContent>
                <DialogContentText>
                    {step === 'compose' && 'Sends to all users opted into the selected email category.'}
                    {step === 'confirm' &&
                        'Inspect the rendered email as recipients will receive it, then confirm to queue.'}
                    {step === 'tracking' &&
                        'Your campaign has been accepted and is working through the recipient queue.'}
                </DialogContentText>

                <Stack spacing={2} sx={{ mt: 2 }}>
                    {statusBanner && (
                        <Alert
                            severity={statusBanner.severity}
                            icon={statusBanner.severity === 'success' ? <CheckCircle /> : undefined}
                            onClose={() => setStatusBanner(null)}
                        >
                            {statusBanner.message}
                        </Alert>
                    )}

                    {step === 'compose' && (
                        <>
                            <StyledTextField
                                select
                                fullWidth
                                variant="filled"
                                color="secondary"
                                label="Email Type"
                                name="type"
                                value={type}
                                onChange={(e) => setType(e.target.value as EmailBlastType)}
                                disabled={isLoading}
                                helperText="Audience defaults automatically to all subscribed users for this category."
                            >
                                <MenuItem value="newsletter">Newsletter</MenuItem>
                                <MenuItem value="marketing">Marketing</MenuItem>
                                <MenuItem value="reminder">Reminder</MenuItem>
                            </StyledTextField>

                            <StyledTextField
                                fullWidth
                                variant="filled"
                                color="secondary"
                                label="Subject"
                                name="subject"
                                value={subject}
                                required
                                error={subjectError}
                                disabled={isLoading}
                                slotProps={{ htmlInput: { maxLength: MAX_SUBJECT_LENGTH } }}
                                onBlur={() => setTouched((prev) => ({ ...prev, subject: true }))}
                                onChange={(e) => {
                                    setSubject(e.target.value);
                                    if (!touched.subject) {
                                        setTouched((prev) => ({ ...prev, subject: true }));
                                    }
                                }}
                                helperText={
                                    subjectError && !trimmedSubject
                                        ? 'Subject is required.'
                                        : `Inbox subject line recipients see in their email client (${MAX_SUBJECT_LENGTH - subject.length} left)`
                                }
                            />

                            <StyledTextField
                                fullWidth
                                variant="filled"
                                color="secondary"
                                label="Email Title"
                                name="title"
                                value={title}
                                required
                                error={titleError}
                                disabled={isLoading}
                                slotProps={{ htmlInput: { maxLength: MAX_TITLE_LENGTH } }}
                                onBlur={() => setTouched((prev) => ({ ...prev, title: true }))}
                                onChange={(e) => {
                                    setTitle(e.target.value);
                                    if (!touched.title) {
                                        setTouched((prev) => ({ ...prev, title: true }));
                                    }
                                }}
                                helperText={
                                    titleError && !trimmedTitle
                                        ? 'Email title is required.'
                                        : `Large heading rendered inside the email body below the A.J. Nelson banner (${MAX_TITLE_LENGTH - title.length} left)`
                                }
                            />

                            <FormControl fullWidth variant="filled" error={bodyError}>
                                <Box
                                    sx={{
                                        bgcolor: 'action.hover',
                                        border: 1,
                                        borderColor: bodyError ? 'error.main' : 'divider',
                                        overflow: 'hidden',
                                    }}
                                >
                                    <Stack
                                        direction="row"
                                        spacing={0.5}
                                        sx={{
                                            px: 1,
                                            py: 0.75,
                                            borderBottom: 1,
                                            borderColor: 'divider',
                                            bgcolor: 'background.paper',
                                        }}
                                    >
                                        <Button
                                            size="small"
                                            color={editor?.isActive('bold') ? 'secondary' : 'inherit'}
                                            onClick={() => editor?.chain().focus().toggleBold().run()}
                                            disabled={!editor || isLoading}
                                            sx={{ minWidth: 36 }}
                                        >
                                            <FormatBold fontSize="small" />
                                        </Button>
                                        <Button
                                            size="small"
                                            color={editor?.isActive('italic') ? 'secondary' : 'inherit'}
                                            onClick={() => editor?.chain().focus().toggleItalic().run()}
                                            disabled={!editor || isLoading}
                                            sx={{ minWidth: 36 }}
                                        >
                                            <FormatItalic fontSize="small" />
                                        </Button>
                                        <Button
                                            size="small"
                                            color={editor?.isActive('bulletList') ? 'secondary' : 'inherit'}
                                            onClick={() => editor?.chain().focus().toggleBulletList().run()}
                                            disabled={!editor || isLoading}
                                            sx={{ minWidth: 36 }}
                                        >
                                            <FormatListBulleted fontSize="small" />
                                        </Button>
                                        <Button
                                            size="small"
                                            color={editor?.isActive('orderedList') ? 'secondary' : 'inherit'}
                                            onClick={() => editor?.chain().focus().toggleOrderedList().run()}
                                            disabled={!editor || isLoading}
                                            sx={{ minWidth: 36 }}
                                        >
                                            <FormatListNumbered fontSize="small" />
                                        </Button>
                                    </Stack>
                                    <Box
                                        sx={{
                                            px: 1.5,
                                            py: 1,
                                            minHeight: 160,
                                            '& .ProseMirror': {
                                                outline: 'none',
                                                minHeight: 140,
                                            },
                                            '& .ProseMirror p': {
                                                mt: 0,
                                                mb: 1,
                                            },
                                        }}
                                    >
                                        <EditorContent editor={editor} />
                                    </Box>
                                </Box>
                                <FormHelperText>
                                    {bodyError
                                        ? 'Email body is required.'
                                        : 'Rich-text content rendered inside the email template.'}
                                </FormHelperText>
                            </FormControl>
                        </>
                    )}

                    {step === 'confirm' && (
                        <Stack spacing={2}>
                            <Alert severity="warning">
                                This campaign will send emails to{' '}
                                <strong>
                                    {recipientCount !== null ? `${recipientCount} subscribed` : 'all subscribed'} {type}
                                </strong>{' '}
                                users.
                            </Alert>

                            {previewWarning && <Alert severity="info">{previewWarning}</Alert>}

                            <Box
                                sx={{
                                    p: 1.5,
                                    bgcolor: 'action.hover',
                                    border: 1,
                                    borderColor: 'divider',
                                }}
                            >
                                <Typography variant="caption" color="text.secondary">
                                    Subject Line
                                </Typography>
                                <Typography variant="body1" sx={{ fontWeight: 600 }}>
                                    {trimmedSubject}
                                </Typography>
                                <Typography variant="caption" color="text.secondary" sx={{ mt: 1, display: 'block' }}>
                                    Subscription Category
                                </Typography>
                                <Typography variant="body2">{type}</Typography>
                            </Box>

                            <Stack
                                direction={{ xs: 'column', sm: 'row' }}
                                spacing={1.5}
                                sx={{ justifyContent: 'space-between', alignItems: { sm: 'center' } }}
                            >
                                <Tabs
                                    value={previewTab}
                                    onChange={(_e, val: 'html' | 'text') => setPreviewTab(val)}
                                    textColor="secondary"
                                    indicatorColor="secondary"
                                >
                                    <Tab value="html" label="Rendered HTML" />
                                    <Tab value="text" label="Plain Text" disabled={!previewText && !isLoadingPreview} />
                                </Tabs>

                                <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                                    {previewTab === 'html' && (
                                        <ToggleButtonGroup
                                            size="small"
                                            exclusive
                                            value={previewViewport}
                                            onChange={(_e, val) => {
                                                if (val) setPreviewViewport(val);
                                            }}
                                        >
                                            <ToggleButton value="desktop" aria-label="Desktop preview">
                                                <DesktopWindows fontSize="small" />
                                            </ToggleButton>
                                            <ToggleButton value="mobile" aria-label="Mobile preview">
                                                <Smartphone fontSize="small" />
                                            </ToggleButton>
                                        </ToggleButtonGroup>
                                    )}
                                    <Button
                                        size="small"
                                        variant="outlined"
                                        color="secondary"
                                        startIcon={<Refresh />}
                                        onClick={loadServerPreview}
                                        disabled={isLoadingPreview || isLoading}
                                    >
                                        Refresh
                                    </Button>
                                </Stack>
                            </Stack>

                            {isLoadingPreview ? (
                                <Skeleton variant="rectangular" height={420} />
                            ) : previewTab === 'html' ? (
                                <Box
                                    sx={{
                                        bgcolor: '#e5e7eb',
                                        p: 2,
                                        border: 1,
                                        borderColor: 'divider',
                                        display: 'flex',
                                        justifyContent: 'center',
                                    }}
                                >
                                    <Box
                                        component="iframe"
                                        title="Email Preview"
                                        sandbox=""
                                        srcDoc={
                                            previewHtml ||
                                            `<!doctype html><html><body style="font-family:sans-serif;padding:24px;"><h2>${trimmedTitle}</h2>${htmlBody}</body></html>`
                                        }
                                        sx={{
                                            width: previewViewport === 'mobile' ? 375 : '100%',
                                            maxWidth: '100%',
                                            height: 440,
                                            border: 0,
                                            bgcolor: '#ffffff',
                                        }}
                                    />
                                </Box>
                            ) : (
                                <Box
                                    component="pre"
                                    sx={{
                                        m: 0,
                                        p: 2,
                                        maxHeight: 380,
                                        overflow: 'auto',
                                        bgcolor: 'action.hover',
                                        border: 1,
                                        borderColor: 'divider',
                                        fontSize: 12,
                                        whiteSpace: 'pre-wrap',
                                    }}
                                >
                                    {previewText}
                                </Box>
                            )}
                        </Stack>
                    )}

                    {step === 'tracking' && (
                        <Stack spacing={2}>
                            <Stack direction="row" sx={{ justifyContent: 'space-between' }}>
                                <Typography variant="body2" sx={{ fontWeight: 600 }}>
                                    Status: {currentStatus}
                                </Typography>
                                <Typography variant="body2" color="text.secondary">
                                    {processed} / {total} processed ({progressPct}%)
                                </Typography>
                            </Stack>
                            <LinearProgress
                                variant={isFinished ? 'determinate' : 'buffer'}
                                value={progressPct}
                                valueBuffer={Math.min(100, progressPct + 10)}
                                color={failed > 0 ? 'warning' : 'secondary'}
                            />
                            <Typography variant="body2" color="text.secondary">
                                Sent: {sent} · Failed: {failed}
                            </Typography>
                            {campaignStatus?.failures && campaignStatus.failures.length > 0 && (
                                <Alert severity="error">
                                    {campaignStatus.failures.length} recipient(s) failed. First error:{' '}
                                    {campaignStatus.failures[0].last_error || 'Unknown error'}
                                </Alert>
                            )}
                        </Stack>
                    )}
                </Stack>
            </DialogContent>

            <DialogActions sx={{ justifyContent: 'space-between', px: 3, pb: 2 }}>
                {step === 'compose' && (
                    <Stack direction="row" spacing={2} sx={{ width: '100%', justifyContent: 'space-between' }}>
                        <Button color="inherit" variant="outlined" onClick={handleClose} disabled={isLoading}>
                            Cancel
                        </Button>
                        <Button
                            color="primary"
                            variant="contained"
                            onClick={handleProceedToReview}
                            disabled={isLoading || !isBlastValid}
                        >
                            Review Blast
                        </Button>
                    </Stack>
                )}

                {step === 'confirm' && (
                    <Stack direction="row" spacing={2} sx={{ width: '100%', justifyContent: 'space-between' }}>
                        <Button
                            color="inherit"
                            variant="outlined"
                            startIcon={<ArrowBack />}
                            onClick={() => {
                                setStatusBanner(null);
                                setStep('compose');
                            }}
                            disabled={isLoading || isLoadingPreview}
                        >
                            Back
                        </Button>
                        <Button
                            color="primary"
                            variant="contained"
                            startIcon={<Send />}
                            onClick={handleConfirmSendBlast}
                            disabled={isLoading || isLoadingPreview || !isBlastValid}
                        >
                            {isLoading ? 'Queueing…' : 'Send Campaign'}
                        </Button>
                    </Stack>
                )}

                {step === 'tracking' && (
                    <Button color="primary" variant="contained" onClick={handleClose} sx={{ ml: 'auto' }}>
                        {isFinished ? 'Done' : 'Close (Keeps Sending)'}
                    </Button>
                )}
            </DialogActions>
        </Dialog>
    );
};
