import { configureStore } from '@reduxjs/toolkit';
import { blogsApi } from './apiServices/blogsService';
import authApi from './apiServices/authService';
import authReducer from './slices/authSlice';
import navigationReducer from './slices/navigationSlice';
import { userDetailsApi } from './apiServices/userDetailsService';
import { testimonialsApi } from './apiServices/testimonialsService';
import { prosApi } from './apiServices/prosService';
import registrationApi from './apiServices/registrationService';
import unsubscribeApi from './apiServices/unsubscribeService';
import { tipsApi } from './apiServices/tipsService';
import { lessonsApi } from './apiServices/lessonsService';
import { packagesApi } from './apiServices/packagesService';
import { creditsApi } from './apiServices/creditsService';
import { configurationApi } from './apiServices/configurationService';
import { logsApi } from './apiServices/logsService';
import adminEmailsApi from './apiServices/adminEmailsService';

export const store = configureStore({
    reducer: {
        [blogsApi.reducerPath]: blogsApi.reducer,
        [authApi.reducerPath]: authApi.reducer,
        [userDetailsApi.reducerPath]: userDetailsApi.reducer,
        [testimonialsApi.reducerPath]: testimonialsApi.reducer,
        [prosApi.reducerPath]: prosApi.reducer,
        [registrationApi.reducerPath]: registrationApi.reducer,
        [unsubscribeApi.reducerPath]: unsubscribeApi.reducer,
        [tipsApi.reducerPath]: tipsApi.reducer,
        [lessonsApi.reducerPath]: lessonsApi.reducer,
        [packagesApi.reducerPath]: packagesApi.reducer,
        [creditsApi.reducerPath]: creditsApi.reducer,
        [configurationApi.reducerPath]: configurationApi.reducer,
        [logsApi.reducerPath]: logsApi.reducer,
        [adminEmailsApi.reducerPath]: adminEmailsApi.reducer,

        auth: authReducer,
        navigation: navigationReducer,
    },
    middleware: (getDefaultMiddleware) =>
        getDefaultMiddleware({
            serializableCheck: {
                ignoredActions: [`logsApi/executeMutation/fulfilled`],
            },
        }).concat(
            blogsApi.middleware,
            authApi.middleware,
            userDetailsApi.middleware,
            testimonialsApi.middleware,
            prosApi.middleware,
            registrationApi.middleware,
            unsubscribeApi.middleware,
            tipsApi.middleware,
            lessonsApi.middleware,
            packagesApi.middleware,
            creditsApi.middleware,
            configurationApi.middleware,
            logsApi.middleware,
            adminEmailsApi.middleware
        ),
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
