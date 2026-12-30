import React, { useEffect } from 'react';
import {
    useCapturePayPalOrderMutation,
    useCreatePayPalOrderMutation,
} from '../../../redux/apiServices/packagesService';
import { Box, BoxProps } from '@mui/material';
import { PayPalOneTimePaymentButton } from '@paypal/react-paypal-js';

type PayPalButtonProps = BoxProps & {
    packageId: number;
    couponCode: string;
    total: number;
    onSuccess: () => void;
    onClick?: () => void;
    onCanceled?: () => void;
    onError?: () => void;
};
export const PayPalButton: React.FC<PayPalButtonProps> = (props) => {
    const { packageId, couponCode, total, onSuccess, onClick, onCanceled, onError, sx, ...other } = props;
    const [createPayPalOrder] = useCreatePayPalOrderMutation();
    const [capturePayPalOrder, { isSuccess, isError: captureError }] = useCapturePayPalOrderMutation();

    useEffect(() => {
        if (captureError) onError?.();
    }, [captureError]);
    useEffect(() => {
        if (isSuccess) onSuccess?.();
    }, [isSuccess]);
    return (
        <Box
            sx={[
                {
                    cursor: 'pointer',
                    backgroundColor: 'background.paper',
                    colorScheme: 'none',
                    width: '100%',
                    display: 'flex',
                    justifyContent: 'center',
                    '& > paypal-button': { display: 'block', width: '100%' },
                },
                ...(Array.isArray(sx) ? sx : [sx]),
            ]}
            {...other}
        >
            <PayPalOneTimePaymentButton
                type="pay"
                onClick={onClick}
                createOrder={async () => {
                    try {
                        const response = await createPayPalOrder({
                            packageId,
                            coupon: couponCode,
                            total,
                        }).unwrap();
                        if (response.id) {
                            return { orderId: response.id };
                        } else {
                            throw new Error('Failed to create PayPal order');
                        }
                    } catch (e) {
                        console.error(e);
                        throw e;
                    }
                }}
                onApprove={async (data) => {
                    await capturePayPalOrder({
                        orderId: data.orderId,
                        packageId,
                        coupon: couponCode,
                        total,
                    }).unwrap();
                }}
                onCancel={onCanceled}
                onError={(error) => {
                    console.error('PayPal checkout failed:', error);
                    onError?.();
                }}
            />
        </Box>
    );
};
