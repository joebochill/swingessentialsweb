import React, { useEffect } from 'react';
import { MainRouter } from './router/MainRouter';
import { PayPalProvider } from '@paypal/react-paypal-js';
import { store } from './redux/store';
import { initializeData } from './redux/thunks';
import { TokenModal } from './components/common/TokenModal';

export const App: React.FC = () => {
    useEffect(() => {
        store.dispatch(initializeData());
    }, []);

    const PP_MODE = import.meta.env.VITE_PAYPAL_MODE;
    const PP_ENVIRONMENT = PP_MODE === 'production' ? 'production' : 'sandbox';
    const PP_CLIENT_ID =
        PP_MODE === 'production'
            ? import.meta.env.VITE_PAYPAL_CLIENT_ID_PROD
            : import.meta.env.VITE_PAYPAL_CLIENT_ID_SANDBOX;

    return (
        <PayPalProvider
            clientId={PP_CLIENT_ID}
            environment={PP_ENVIRONMENT}
            components={['paypal-payments']}
            pageType="checkout"
        >
            <MainRouter />
            <TokenModal />
        </PayPalProvider>
    );
};
