import React from 'react';
import { Text, type TextInputProps } from 'react-native';
import { AppTextInput } from './AppTextInput';

interface AppPasswordInputProps extends TextInputProps {
  label: string;
  error?: string;
  showValue?: boolean;
  onToggleVisibility?: () => void;
  required?: boolean;
}

export const AppPasswordInput: React.FC<AppPasswordInputProps> = ({
  label,
  error,
  showValue,
  onToggleVisibility,
  required,
  ...props
}) => {
  const controlled = typeof showValue === 'boolean';
  const [visible, setVisible] = React.useState(false);
  const isVisible = controlled ? showValue : visible;
  const toggle = controlled ? onToggleVisibility : () => setVisible((value) => !value);

  return (
    <AppTextInput
      {...props}
      label={label}
      required={required}
      error={error}
      secureTextEntry={!isVisible}
      autoCapitalize="none"
      autoCorrect={false}
      textContentType={props.textContentType ?? 'password'}
      trailing={<Text style={{ color: '#315FEA', fontSize: 13, fontWeight: '600' }}>{isVisible ? 'Hide' : 'Show'}</Text>}
      onTrailingPress={toggle}
      trailingAccessibilityLabel={`${isVisible ? 'Hide' : 'Show'} ${label.toLowerCase()}`}
    />
  );
};

