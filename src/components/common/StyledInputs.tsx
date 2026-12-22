import React, { useState } from 'react';
import {
    TextFieldProps,
    TextField,
    InputAdornment,
    IconButton,
    Theme,
    Tooltip,
    Button,
    DialogActions,
    useMediaQuery,
} from '@mui/material';
import {
    DatePicker,
    DatePickerProps,
    MobileDatePicker,
    PickersActionBarProps,
    PickersTextField,
    usePickerActionsContext,
} from '@mui/x-date-pickers';
import { Visibility, VisibilityOff } from '@mui/icons-material';
import { useDarkMode } from '../../hooks';

const styles = {
    input: {
        background: 'rgba(var(--inputBackgroundColor),0.6)',
        '&:hover': {
            background: 'rgba(var(--inputBackgroundColor),0.8)',
        },
        '&:focus-visible': {
            background: 'rgba(var(--inputBackgroundColor),1)',
        },
        '&.Mui-disabled': {
            pointerEvents: 'none',
            background: 'rgba(var(--inputBackgroundColor),0.3)',
        },
    },
    focused: {
        background: 'rgba(var(--inputBackgroundColor),1)',
        '&:hover': {
            background: 'rgba(var(--inputBackgroundColor),1)',
        },
        '&:focus-visible': {
            background: 'rgba(var(--inputBackgroundColor),1)',
        },
    },
};

const getDarkInputSx = (theme: Theme) => ({
    textAlign: 'left',
    '--inputBackgroundColor': '255,255,255',
    ...styles.input,
    '&.Mui-focused': styles.focused,
    ...(theme.applyStyles &&
        theme.applyStyles('dark', {
            '--inputBackgroundColor': '0,0,0',
        })),
});

type StyledTextFieldProps = TextFieldProps & { darkStyle?: boolean };
export const StyledTextField: React.FC<StyledTextFieldProps> = (props) => {
    const { isDarkMode } = useDarkMode();
    const { slotProps = {}, darkStyle = isDarkMode, variant = 'filled', color = 'secondary', ...other } = props;

    const { input: inputSlotProps, ...otherSlotProps } = slotProps;

    return (
        <TextField
            fullWidth
            variant={variant}
            color={color}
            slotProps={{
                input: (ownerState) => {
                    const providedInputProps =
                        typeof inputSlotProps === 'function' ? inputSlotProps(ownerState) : (inputSlotProps ?? {});

                    return {
                        ...providedInputProps,
                        sx: darkStyle ? getDarkInputSx : providedInputProps.sx,
                    };
                },
                ...otherSlotProps,
            }}
            {...other}
        />
    );
};

export const StyledPassword: React.FC<StyledTextFieldProps> = (props) => {
    const { type, ...textFieldProps } = props;
    const [showPassword, setShowPassword] = useState(false);

    return (
        <StyledTextField
            type={type ? type : showPassword ? 'text' : 'password'}
            slotProps={{
                input: {
                    endAdornment: (
                        <InputAdornment position="end">
                            <Tooltip placement="right" title={showPassword ? 'Hide Password' : 'Show Password'}>
                                <IconButton
                                    aria-label="toggle password visibility"
                                    onClick={(): void => setShowPassword(!showPassword)}
                                    onMouseDown={(e): void => e.preventDefault()}
                                    tabIndex={1}
                                >
                                    {showPassword ? <Visibility /> : <VisibilityOff />}
                                </IconButton>
                            </Tooltip>
                        </InputAdornment>
                    ),
                },
            }}
            {...textFieldProps}
        />
    );
};

const StyledDatePickerActionBar: React.FC<PickersActionBarProps> = () => {
    const { cancelValueChanges, acceptValueChanges } = usePickerActionsContext();

    return (
        <DialogActions style={{ gridColumn: '1 / 4', gridRow: 3 }}>
            <Button color="secondary" variant="outlined" onClick={cancelValueChanges}>
                Cancel
            </Button>
            <Button color="primary" variant="contained" onClick={acceptValueChanges}>
                OK
            </Button>
        </DialogActions>
    );
};

type StyledDatePickerProps = DatePickerProps & {
    darkStyle?: boolean;
};
export const StyledDatePicker: React.FC<StyledDatePickerProps> = (props) => {
    const { darkStyle, slotProps, slots, ...pickerProps } = props;
    const { isDarkMode } = useDarkMode();
    const isTouchDevice = useMediaQuery('(pointer: coarse)'); // Detect coarse pointer devices
    const shouldUseDarkStyle = darkStyle ?? isDarkMode;
    const textFieldSlotProps: NonNullable<DatePickerProps['slotProps']>['textField'] = (ownerState) => {
        const providedProps =
            typeof slotProps?.textField === 'function' ? slotProps.textField(ownerState) : (slotProps?.textField ?? {});
        const inputSlotProps = providedProps.slotProps?.input;

        return {
            fullWidth: true,
            variant: 'filled',
            color: 'secondary',
            ...providedProps,
            slotProps: {
                ...providedProps.slotProps,
                input: {
                    ...inputSlotProps,
                    sx: shouldUseDarkStyle ? getDarkInputSx : inputSlotProps?.sx,
                },
            },
        };
    };
    const pickerSlots = {
        textField: PickersTextField,
        ...slots,
    };
    const pickerSlotProps = {
        ...slotProps,
        textField: textFieldSlotProps,
    };

    return isTouchDevice ? (
        <MobileDatePicker
            slots={{
                ...pickerSlots,
                actionBar: slots?.actionBar ?? StyledDatePickerActionBar,
            }}
            slotProps={pickerSlotProps}
            {...pickerProps}
        />
    ) : (
        <DatePicker slots={pickerSlots} slotProps={pickerSlotProps} {...pickerProps} />
    );
};
