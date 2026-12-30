import React, { JSX, useCallback, useEffect, useRef, useState } from 'react';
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
    Grid,
    IconButton,
    LinearProgress,
    MenuItem,
    Select,
    Skeleton,
    Stack,
    Tab,
    Tabs,
    ToggleButton,
    ToggleButtonGroup,
    Tooltip,
    Typography,
} from '@mui/material';
import {
    ArrowBack,
    CheckCircle,
    CloudUpload,
    DesktopWindows,
    FormatBold,
    FormatItalic,
    FormatListBulleted,
    FormatListNumbered,
    Image as ImageIcon,
    Link as LinkIcon,
    LinkOff,
    Refresh,
    Send,
    Smartphone,
} from '@mui/icons-material';
import { EditorContent, Mark, mergeAttributes, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Image from '@tiptap/extension-image';
import Link from '@tiptap/extension-link';
import { StyledTextField } from '../../common/StyledInputs';
import {
    EmailAsset,
    EmailBlastType,
    useGetEmailCampaignByIdQuery,
    useLazyGetEmailAssetsQuery,
    usePreviewEmailBlastMutation,
    useSendEmailBlastMutation,
    useUploadEmailAssetMutation,
} from '../../../redux/apiServices/adminEmailsService';

type EmailBlastDialogProps = Omit<DialogProps, 'onClose'> & {
    open: boolean;
    onClose: () => void;
    onCampaignQueued?: (campaignId: number) => void;
};

type FontSizePreset = '13px' | '15px' | '18px' | '22px';
type ImageWidthPreset = 'auto' | 'full' | '240' | '360' | '520';

const FONT_SIZE_OPTIONS: { value: FontSizePreset; label: string }[] = [
    { value: '13px', label: 'Small (13px)' },
    { value: '15px', label: 'Body (15px)' },
    { value: '18px', label: 'Large (18px)' },
    { value: '22px', label: 'Heading (22px)' },
];

const IMAGE_WIDTH_OPTIONS: { value: ImageWidthPreset; label: string }[] = [
    { value: 'auto', label: 'Actual Size' },
    { value: 'full', label: 'Full Width (100%)' },
    { value: '520', label: '520px' },
    { value: '360', label: '360px' },
    { value: '240', label: '240px' },
];

const TextSizeMark = Mark.create({
    name: 'textSize',
    addAttributes() {
        return {
            fontSize: {
                default: '15px',
                parseHTML: (element) => {
                    const size = element.style.fontSize || element.getAttribute('data-font-size');
                    return size && ['13px', '15px', '18px', '22px'].includes(size) ? size : '15px';
                },
                renderHTML: (attributes) => ({
                    'data-font-size': attributes.fontSize,
                    style: `font-size: ${attributes.fontSize};`,
                }),
            },
        };
    },
    parseHTML() {
        return [{ tag: 'span[data-font-size]' }, { tag: 'span[style*="font-size"]' }];
    },
    renderHTML({ HTMLAttributes }) {
        return ['span', mergeAttributes(HTMLAttributes), 0];
    },
});

const CampaignImage = Image.extend({
    addAttributes() {
        return {
            ...this.parent?.(),
            fullWidth: {
                default: false,
                parseHTML: (element) => element.getAttribute('data-width') === 'full' || element.style.width === '100%',
                renderHTML: (attributes) => {
                    if (attributes.fullWidth) {
                        return {
                            'data-width': 'full',
                            style: 'width: 100%; height: auto;',
                        };
                    }
                    return {};
                },
            },
            width: {
                default: null,
                parseHTML: (element) => {
                    const raw = element.getAttribute('width');
                    const parsed = raw ? Number(raw) : NaN;
                    return Number.isFinite(parsed) ? parsed : null;
                },
                renderHTML: (attributes) => {
                    if (attributes.width) {
                        return {
                            width: String(attributes.width),
                            style: `width: ${attributes.width}px; max-width: 100%; height: auto;`,
                        };
                    }
                    return {
                        style: 'max-width: 100%; height: auto;',
                    };
                },
            },
        };
    },
});

const MAX_SUBJECT_LENGTH = 255;
const MAX_TITLE_LENGTH = 255;

const normalizeHref = (rawUrl: string): string | null => {
    const trimmed = rawUrl.trim();
    if (!trimmed) return null;
    if (/^(https?:\/\/|mailto:)/i.test(trimmed)) {
        return trimmed;
    }
    if (/^[\w.-]+\.[a-z]{2,}([/?#].*)?$/i.test(trimmed)) {
        return `https://${trimmed}`;
    }
    return null;
};

const isEditorEmpty = (html: string): boolean => {
    const stripped = html
        .replace(/<[^>]*>/g, '')
        .replace(/&nbsp;/g, ' ')
        .trim();
    const hasImage = /<img\b/i.test(html);
    return stripped.length === 0 && !hasImage;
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
    const [textSize, setTextSize] = useState<FontSizePreset>('15px');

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

    // Media picker state
    const [pickerOpen, setPickerOpen] = useState(false);
    const [assets, setAssets] = useState<EmailAsset[]>([]);
    const [assetError, setAssetError] = useState<string | null>(null);
    const [selectedAsset, setSelectedAsset] = useState<EmailAsset | null>(null);
    const [imageAlt, setImageAlt] = useState('');
    const [imageWidth, setImageWidth] = useState<ImageWidthPreset>('auto');
    const [pastingImage, setPastingImage] = useState(false);

    // Link dialog state
    const [linkDialogOpen, setLinkDialogOpen] = useState(false);
    const [linkUrl, setLinkUrl] = useState('');
    const [linkText, setLinkText] = useState('');
    const [linkHasSelection, setLinkHasSelection] = useState(false);
    const [linkError, setLinkError] = useState<string | null>(null);

    const [sendBlast, { isLoading }] = useSendEmailBlastMutation();
    const [fetchPreview, { isLoading: isLoadingPreview }] = usePreviewEmailBlastMutation();
    const [triggerGetAssets, { isFetching: loadingAssets }] = useLazyGetEmailAssetsQuery();
    const [uploadAsset, { isLoading: uploadingAsset }] = useUploadEmailAssetMutation();

    const uploadAssetRef = useRef(uploadAsset);
    uploadAssetRef.current = uploadAsset;

    const editor = useEditor({
        extensions: [
            StarterKit,
            TextSizeMark,
            CampaignImage.configure({
                inline: false,
                allowBase64: false,
            }),
            Link.configure({
                openOnClick: false,
                autolink: true,
                linkOnPaste: true,
                defaultProtocol: 'https',
                HTMLAttributes: {
                    rel: 'noopener noreferrer',
                    target: '_blank',
                },
            }),
        ],
        content: '',
        editorProps: {
            handlePaste: (view, event) => {
                const items = event.clipboardData?.items;
                if (!items) return false;

                const imageItem = Array.from(items).find(
                    (item) => item.kind === 'file' && item.type.startsWith('image/')
                );
                if (!imageItem) return false;

                const file = imageItem.getAsFile();
                if (!file) return false;

                event.preventDefault();
                setStatusBanner(null);
                setPastingImage(true);

                const ext = file.type.split('/')[1]?.replace('jpeg', 'jpg') || 'png';
                const namedFile =
                    file.name && file.name !== 'image.png'
                        ? file
                        : new File([file], `pasted-${Date.now()}.${ext}`, { type: file.type });

                const formData = new FormData();
                formData.append('image', namedFile);
                formData.append('name', namedFile.name);

                void uploadAssetRef
                    .current(formData)
                    .unwrap()
                    .then((uploaded) => {
                        setAssets((prev) => [uploaded, ...prev]);
                        setSelectedAsset(uploaded);
                        const node = view.state.schema.nodes.image.create({
                            src: uploaded.url,
                            alt: '',
                            fullWidth: true,
                        });
                        view.dispatch(view.state.tr.replaceSelectionWith(node).scrollIntoView());
                    })
                    .catch((err) => {
                        setStatusBanner({
                            severity: 'error',
                            message: typeof err === 'string' ? err : 'Failed to upload pasted image.',
                        });
                    })
                    .finally(() => {
                        setPastingImage(false);
                    });

                return true;
            },
        },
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
        editor.setEditable(!isLoading && !pastingImage && step === 'compose');
    }, [editor, isLoading, pastingImage, step]);

    useEffect(() => {
        return () => {
            editor?.destroy();
        };
    }, [editor]);

    const { data: campaignStatus } = useGetEmailCampaignByIdQuery(activeCampaignId ?? 0, {
        skip: !open || step !== 'tracking' || activeCampaignId === null,
        pollingInterval: 3000,
    });

    const loadAssets = useCallback(async () => {
        setAssetError(null);
        try {
            const data = await triggerGetAssets().unwrap();
            const list = Array.isArray(data.assets) ? data.assets : [];
            setAssets(list);
            setSelectedAsset((prev) => prev ?? list[0] ?? null);
        } catch (err) {
            setAssetError(typeof err === 'string' ? err : 'Failed to load images');
        }
    }, [triggerGetAssets]);

    useEffect(() => {
        if (pickerOpen) {
            void loadAssets();
        }
    }, [pickerOpen, loadAssets]);

    const handleUploadAsset = async (file: File) => {
        setAssetError(null);
        try {
            const formData = new FormData();
            formData.append('image', file);
            formData.append('name', file.name);

            const uploaded = await uploadAsset(formData).unwrap();
            setAssets((prev) => [uploaded, ...prev]);
            setSelectedAsset(uploaded);
        } catch (err) {
            setAssetError(typeof err === 'string' ? err : 'Upload failed');
        }
    };

    const handleApplyTextSize = (size: FontSizePreset) => {
        setTextSize(size);
        if (!editor) return;
        if (size === '15px') {
            editor.chain().focus().unsetMark('textSize').run();
        } else {
            editor.chain().focus().setMark('textSize', { fontSize: size }).run();
        }
    };

    const handleOpenLinkDialog = () => {
        if (!editor) return;
        const { from, to, empty } = editor.state.selection;
        const currentHref = (editor.getAttributes('link').href as string | undefined) || '';
        const selectedText = empty ? '' : editor.state.doc.textBetween(from, to, ' ');

        setLinkHasSelection(!empty || editor.isActive('link'));
        setLinkUrl(currentHref);
        setLinkText(selectedText);
        setLinkError(null);
        setLinkDialogOpen(true);
    };

    const handleApplyLink = () => {
        if (!editor) return;
        const href = normalizeHref(linkUrl);
        if (!href) {
            setLinkError('Enter a valid URL (https://, http://, or mailto:).');
            return;
        }

        const chain = editor.chain().focus();
        if (editor.state.selection.empty && !editor.isActive('link')) {
            const label = linkText.trim() || href;
            chain.insertContent({
                type: 'text',
                text: label,
                marks: [
                    {
                        type: 'link',
                        attrs: {
                            href,
                            target: '_blank',
                            rel: 'noopener noreferrer',
                        },
                    },
                ],
            });
        } else {
            chain.extendMarkRange('link').setLink({
                href,
                target: '_blank',
                rel: 'noopener noreferrer',
            });
        }
        chain.run();

        setLinkDialogOpen(false);
        setLinkUrl('');
        setLinkText('');
        setLinkError(null);
    };

    const handleRemoveLink = () => {
        if (!editor) return;
        editor.chain().focus().extendMarkRange('link').unsetLink().run();
        setLinkDialogOpen(false);
        setLinkUrl('');
        setLinkText('');
        setLinkError(null);
    };

    const handleInsertImage = () => {
        if (!editor || !selectedAsset) return;

        const attrs: { src: string; alt: string; width?: number; fullWidth?: boolean } = {
            src: selectedAsset.url,
            alt: imageAlt.trim(),
        };

        if (imageWidth === 'full') {
            attrs.fullWidth = true;
        } else if (imageWidth !== 'auto') {
            attrs.width = Number(imageWidth);
        }

        editor
            .chain()
            .focus()
            .insertContent({
                type: 'image',
                attrs,
            })
            .run();

        setPickerOpen(false);
        setImageAlt('');
        setImageWidth('auto');
    };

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
        setTextSize('15px');
        setImageWidth('auto');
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
        if (isLoading || pastingImage) return;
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

    const toolbarDisabled = !editor || isLoading || pastingImage;

    return (
        <>
            <Dialog
                open={open}
                onClose={() => handleClose()}
                fullWidth
                maxWidth={step === 'confirm' ? 'md' : 'sm'}
                {...dialogProps}
            >
                <DialogTitle>
                    {step === 'compose' && 'Compose Email Campaign'}
                    {step === 'confirm' && 'Preview & Send Campaign'}
                    {step === 'tracking' && `Campaign #${activeCampaignId} Progress`}
                </DialogTitle>

                <DialogContent>
                    <DialogContentText>
                        {step === 'compose' && 'Sends to all users opted into the selected email category.'}
                        {step === 'confirm' &&
                            'Inspect the rendered email as recipients will receive it, then confirm to start the campaign.'}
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

                        {pastingImage && <Alert severity="info">Uploading pasted image…</Alert>}

                        {step === 'compose' && (
                            <>
                                <StyledTextField
                                    select
                                    fullWidth
                                    variant="filled"
                                    color="secondary"
                                    label="Email Category"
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
                                    label="Email Subject"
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
                                    label="Body Headline"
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
                                            : `First line of the email body (${MAX_TITLE_LENGTH - title.length} left)`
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
                                                flexWrap: 'wrap',
                                                alignItems: 'center',
                                            }}
                                        >
                                            <Select
                                                size="small"
                                                variant="outlined"
                                                value={textSize}
                                                onChange={(e) => handleApplyTextSize(e.target.value as FontSizePreset)}
                                                disabled={toolbarDisabled}
                                                aria-label="Text size"
                                                sx={{
                                                    width: 'auto',
                                                    minWidth: 128,
                                                    '& .MuiSelect-select': { py: 0.5, px: 1, fontSize: '0.8125rem' },
                                                }}
                                            >
                                                {FONT_SIZE_OPTIONS.map((opt) => (
                                                    <MenuItem key={opt.value} value={opt.value}>
                                                        {opt.label}
                                                    </MenuItem>
                                                ))}
                                            </Select>

                                            <Tooltip title="Bold">
                                                <span>
                                                    <IconButton
                                                        size="small"
                                                        color={editor?.isActive('bold') ? 'secondary' : 'default'}
                                                        onClick={() => editor?.chain().focus().toggleBold().run()}
                                                        disabled={toolbarDisabled}
                                                    >
                                                        <FormatBold fontSize="small" />
                                                    </IconButton>
                                                </span>
                                            </Tooltip>

                                            <Tooltip title="Italic">
                                                <span>
                                                    <IconButton
                                                        size="small"
                                                        color={editor?.isActive('italic') ? 'secondary' : 'default'}
                                                        onClick={() => editor?.chain().focus().toggleItalic().run()}
                                                        disabled={toolbarDisabled}
                                                    >
                                                        <FormatItalic fontSize="small" />
                                                    </IconButton>
                                                </span>
                                            </Tooltip>

                                            <Tooltip title="Bulleted list">
                                                <span>
                                                    <IconButton
                                                        size="small"
                                                        color={editor?.isActive('bulletList') ? 'secondary' : 'default'}
                                                        onClick={() => editor?.chain().focus().toggleBulletList().run()}
                                                        disabled={toolbarDisabled}
                                                    >
                                                        <FormatListBulleted fontSize="small" />
                                                    </IconButton>
                                                </span>
                                            </Tooltip>

                                            <Tooltip title="Numbered list">
                                                <span>
                                                    <IconButton
                                                        size="small"
                                                        color={
                                                            editor?.isActive('orderedList') ? 'secondary' : 'default'
                                                        }
                                                        onClick={() =>
                                                            editor?.chain().focus().toggleOrderedList().run()
                                                        }
                                                        disabled={toolbarDisabled}
                                                    >
                                                        <FormatListNumbered fontSize="small" />
                                                    </IconButton>
                                                </span>
                                            </Tooltip>

                                            <Tooltip title="Insert or edit link">
                                                <span>
                                                    <IconButton
                                                        size="small"
                                                        color={editor?.isActive('link') ? 'secondary' : 'default'}
                                                        onClick={handleOpenLinkDialog}
                                                        disabled={toolbarDisabled}
                                                    >
                                                        <LinkIcon fontSize="small" />
                                                    </IconButton>
                                                </span>
                                            </Tooltip>

                                            {editor?.isActive('link') && (
                                                <Tooltip title="Remove link">
                                                    <span>
                                                        <IconButton
                                                            size="small"
                                                            color="default"
                                                            onClick={handleRemoveLink}
                                                            disabled={toolbarDisabled}
                                                        >
                                                            <LinkOff fontSize="small" />
                                                        </IconButton>
                                                    </span>
                                                </Tooltip>
                                            )}

                                            <Tooltip title="Insert image">
                                                <span>
                                                    <IconButton
                                                        size="small"
                                                        color="secondary"
                                                        onClick={() => setPickerOpen(true)}
                                                        disabled={toolbarDisabled}
                                                        sx={{ ml: 'auto' }}
                                                    >
                                                        <ImageIcon fontSize="small" />
                                                    </IconButton>
                                                </span>
                                            </Tooltip>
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
                                                '& .ProseMirror a': {
                                                    color: 'secondary.main',
                                                    textDecoration: 'underline',
                                                    cursor: 'pointer',
                                                },
                                                '& .ProseMirror img': {
                                                    display: 'block',
                                                    maxWidth: '100%',
                                                    height: 'auto',
                                                    my: 1.5,
                                                    borderRadius: 1,
                                                },
                                                '& .ProseMirror img[data-width="full"]': {
                                                    width: '100%',
                                                    height: 'auto',
                                                },
                                            }}
                                        >
                                            <EditorContent editor={editor} />
                                        </Box>
                                    </Box>
                                    <FormHelperText>
                                        {bodyError
                                            ? 'Email body is required.'
                                            : 'Rich-text content rendered inside the email template. You can also paste images directly.'}
                                    </FormHelperText>
                                </FormControl>
                            </>
                        )}

                        {step === 'confirm' && (
                            <Stack spacing={2}>
                                <Alert severity="warning">
                                    This campaign will send emails to{' '}
                                    <strong>
                                        {recipientCount !== null ? `${recipientCount} subscribed` : 'all subscribed'}{' '}
                                        {type}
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
                                    <Typography
                                        variant="caption"
                                        color="text.secondary"
                                        sx={{ mt: 1, display: 'block' }}
                                    >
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
                                        <Tab
                                            value="text"
                                            label="Plain Text"
                                            disabled={!previewText && !isLoadingPreview}
                                        />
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
                                disabled={isLoading || pastingImage || !isBlastValid}
                            >
                                Preview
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
                                {isLoading ? 'Queueing…' : 'Send'}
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

            {/* Hyperlink Dialog */}
            <Dialog
                open={linkDialogOpen}
                onClose={() => {
                    setLinkDialogOpen(false);
                    setLinkError(null);
                }}
                fullWidth
                maxWidth="xs"
            >
                <DialogTitle>{editor?.isActive('link') ? 'Edit Link' : 'Insert Link'}</DialogTitle>
                <DialogContent>
                    <Stack spacing={2} sx={{ mt: 1 }}>
                        {!linkHasSelection && (
                            <StyledTextField
                                fullWidth
                                variant="filled"
                                color="secondary"
                                label="Link Text"
                                value={linkText}
                                onChange={(e) => setLinkText(e.target.value)}
                                helperText="Optional; defaults to the URL if left blank."
                            />
                        )}
                        <StyledTextField
                            fullWidth
                            variant="filled"
                            color="secondary"
                            label="URL"
                            placeholder="https://example.com"
                            value={linkUrl}
                            error={Boolean(linkError)}
                            helperText={linkError || 'Supports https://, http://, or mailto: links.'}
                            onChange={(e) => {
                                setLinkUrl(e.target.value);
                                if (linkError) setLinkError(null);
                            }}
                            onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                    e.preventDefault();
                                    handleApplyLink();
                                }
                            }}
                        />
                    </Stack>
                </DialogContent>
                <DialogActions sx={{ justifyContent: 'space-between', px: 3, pb: 2 }}>
                    <Stack direction="row" spacing={1}>
                        <Button
                            color="inherit"
                            variant="outlined"
                            onClick={() => {
                                setLinkDialogOpen(false);
                                setLinkError(null);
                            }}
                        >
                            Cancel
                        </Button>
                        {editor?.isActive('link') && (
                            <Button color="error" variant="outlined" onClick={handleRemoveLink}>
                                Unlink
                            </Button>
                        )}
                    </Stack>
                    <Button variant="contained" color="primary" onClick={handleApplyLink}>
                        {editor?.isActive('link') ? 'Update Link' : 'Apply Link'}
                    </Button>
                </DialogActions>
            </Dialog>

            {/* Image Selector & Upload Dialog */}
            <Dialog open={pickerOpen} onClose={() => setPickerOpen(false)} fullWidth maxWidth="md">
                <DialogTitle>Select or Upload Email Image</DialogTitle>
                <DialogContent>
                    <Stack spacing={2} sx={{ mt: 2 }}>
                        {assetError && <Alert severity="error">{assetError}</Alert>}

                        <Stack
                            direction="row"
                            spacing={2}
                            sx={{ justifyContent: 'space-between', alignItems: 'center' }}
                        >
                            <Typography variant="body2" color="text.secondary">
                                Choose an existing asset or upload a new file (JPEG, PNG, WebP, GIF · max 5 MB)
                            </Typography>
                            <Button
                                component="label"
                                variant="outlined"
                                color="secondary"
                                startIcon={<CloudUpload />}
                                disabled={uploadingAsset}
                            >
                                {uploadingAsset ? 'Uploading…' : 'Upload New'}
                                <input
                                    type="file"
                                    hidden
                                    accept=".jpg,.jpeg,.png,.webp,.gif"
                                    onChange={(e) => {
                                        const file = e.target.files?.[0];
                                        e.currentTarget.value = '';
                                        if (file) void handleUploadAsset(file);
                                    }}
                                />
                            </Button>
                        </Stack>

                        {loadingAssets ? (
                            <Grid container spacing={1.5}>
                                {Array.from({ length: 6 }).map((_, idx) => (
                                    <Grid key={idx} size={{ xs: 6, sm: 4 }}>
                                        <Skeleton variant="rectangular" height={120} />
                                    </Grid>
                                ))}
                            </Grid>
                        ) : assets.length === 0 ? (
                            <Alert severity="info">No email images uploaded yet.</Alert>
                        ) : (
                            <Grid container spacing={1.5} sx={{ maxHeight: 320, overflowY: 'auto' }}>
                                {assets.map((asset) => {
                                    const isSelected = selectedAsset?.name === asset.name;
                                    return (
                                        <Grid key={asset.name} size={{ xs: 6, sm: 4 }}>
                                            <Box
                                                onClick={() => setSelectedAsset(asset)}
                                                sx={{
                                                    p: 1,
                                                    border: 2,
                                                    borderColor: isSelected ? 'secondary.main' : 'divider',
                                                    borderRadius: 1,
                                                    cursor: 'pointer',
                                                    bgcolor: isSelected ? 'action.selected' : 'background.paper',
                                                }}
                                            >
                                                <Box
                                                    component="img"
                                                    src={asset.url}
                                                    alt={asset.name}
                                                    sx={{
                                                        width: '100%',
                                                        height: 96,
                                                        objectFit: 'cover',
                                                        borderRadius: 0.5,
                                                        display: 'block',
                                                    }}
                                                />
                                                <Typography
                                                    variant="caption"
                                                    noWrap
                                                    sx={{ display: 'block', mt: 0.75, fontWeight: 600 }}
                                                >
                                                    {asset.name}
                                                </Typography>
                                            </Box>
                                        </Grid>
                                    );
                                })}
                            </Grid>
                        )}

                        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
                            <StyledTextField
                                fullWidth
                                variant="filled"
                                color="secondary"
                                label="Alt text (accessibility / plain text label)"
                                value={imageAlt}
                                onChange={(e) => setImageAlt(e.target.value)}
                            />
                            <StyledTextField
                                select
                                variant="filled"
                                color="secondary"
                                label="Image Width"
                                value={imageWidth}
                                onChange={(e) => setImageWidth(e.target.value as ImageWidthPreset)}
                                sx={{ minWidth: 200 }}
                            >
                                {IMAGE_WIDTH_OPTIONS.map((opt) => (
                                    <MenuItem key={opt.value} value={opt.value}>
                                        {opt.label}
                                    </MenuItem>
                                ))}
                            </StyledTextField>
                        </Stack>
                    </Stack>
                </DialogContent>
                <DialogActions sx={{ justifyContent: 'space-between', px: 3, pb: 2 }}>
                    <Button color="inherit" variant="outlined" onClick={() => setPickerOpen(false)}>
                        Cancel
                    </Button>
                    <Button
                        variant="contained"
                        color="primary"
                        disabled={!selectedAsset || uploadingAsset}
                        onClick={handleInsertImage}
                    >
                        Insert Image
                    </Button>
                </DialogActions>
            </Dialog>
        </>
    );
};
