import {
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
} from 'react-native';
import { Controller, type Control, type FieldPath, type FieldValues } from 'react-hook-form';

import { colors, radius, spacing } from '@/theme';

type FieldChrome = {
  label?: string;
  hint?: string;
  error?: string;
};

export function TextField({
  label,
  hint,
  error,
  multiline,
  style,
  ...props
}: TextInputProps & FieldChrome) {
  return (
    <View style={styles.wrapper}>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      <TextInput
        {...props}
        multiline={multiline}
        placeholderTextColor={colors.textFaint}
        style={[
          styles.input,
          multiline ? styles.multiline : null,
          error ? styles.inputError : null,
          style,
        ]}
      />
      {error ? <Text style={styles.error}>{error}</Text> : null}
      {!error && hint ? <Text style={styles.hint}>{hint}</Text> : null}
    </View>
  );
}

export function TextArea(props: TextInputProps & FieldChrome) {
  return <TextField {...props} multiline numberOfLines={5} />;
}

type FormFieldProps<TFieldValues extends FieldValues> = Omit<
  TextInputProps,
  'value' | 'onChangeText' | 'onBlur'
> & {
  control: Control<TFieldValues>;
  name: FieldPath<TFieldValues>;
} & FieldChrome;

export function FormField<TFieldValues extends FieldValues>({
  control,
  name,
  label,
  hint,
  error: externalError,
  ...inputProps
}: FormFieldProps<TFieldValues>) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field: { value, onChange, onBlur }, fieldState: { error } }) => (
        <TextField
          {...inputProps}
          label={label}
          hint={hint}
          error={externalError ?? error?.message}
          value={value === null || value === undefined ? '' : String(value)}
          onChangeText={onChange}
          onBlur={onBlur}
        />
      )}
    />
  );
}

const styles = StyleSheet.create({
  wrapper: { gap: 6 },
  label: { fontSize: 13, fontWeight: '700', color: colors.text },
  input: {
    minHeight: 46,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    fontSize: 15,
    color: colors.text,
  },
  multiline: {
    minHeight: 104,
    textAlignVertical: 'top',
    paddingTop: spacing.md,
  },
  inputError: { borderColor: colors.danger },
  error: { fontSize: 12, color: colors.danger, fontWeight: '600' },
  hint: { fontSize: 11, color: colors.textMuted },
});
