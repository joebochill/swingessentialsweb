import React, { JSX } from 'react';
import { Box, BoxProps, Theme, Typography, TypographyProps, useMediaQuery } from '@mui/material';
import { FancyHeadline, FancyHeadlineProps } from './FancyHeadline';

type SectionBlurbProps = BoxProps & {
    headline: string;
    subheading?: string;
    body: React.ReactNode;
    icon?: JSX.Element;
    slotProps?: FancyHeadlineProps['slotProps'] & {
        body?: TypographyProps;
    };
};
export const SectionBlurb: React.FC<SectionBlurbProps> = (props) => {
    const { headline, sx, subheading, body, icon, slotProps = {}, ...other } = props;
    const { body: bodySlotProps, ...headlineSlotProps } = slotProps;
    const { sx: bodySx, ...otherBodyProps } = bodySlotProps ?? {};
    const isSmall = useMediaQuery((theme: Theme) => theme.breakpoints.down('md'));

    return (
        <Box
            sx={[
                { maxWidth: { xs: 'initial', sm: 512, md: 900 }, color: 'text.primary' },
                ...(Array.isArray(sx) ? sx : [sx]),
            ]}
            {...other}
        >
            <FancyHeadline icon={icon} headline={headline} subheading={subheading} slotProps={headlineSlotProps} />
            <Typography
                variant={isSmall ? 'h6' : 'h5'}
                {...otherBodyProps}
                sx={[
                    { fontWeight: 400, lineHeight: 1.6 },
                    { textAlign: { xs: 'center', md: 'left' }, wordBreak: 'break-word' },
                    ...(Array.isArray(bodySx) ? bodySx : [bodySx]),
                ]}
            >
                {body}
            </Typography>
        </Box>
    );
};
