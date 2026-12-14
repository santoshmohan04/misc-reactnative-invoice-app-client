import React from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, View, type ScrollViewProps } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAppTheme } from '../../theme/ThemeProvider';
import { spacing } from '../../theme/tokens';

interface AppScreenProps {
  children: React.ReactNode;
  scroll?: boolean;
  centered?: boolean;
  scrollProps?: ScrollViewProps;
}

export const AppScreen: React.FC<AppScreenProps> = ({
  children,
  scroll = true,
  centered = true,
  scrollProps,
}) => {
  const insets = useSafeAreaInsets();
  const { colors } = useAppTheme();
  const content = (
    <View
      style={{
        width: '100%',
        maxWidth: 480,
        alignSelf: 'center',
      }}
    >
      {children}
    </View>
  );

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: colors.background }}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      {scroll ? (
        <ScrollView
          {...scrollProps}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[
            {
              flexGrow: 1,
              justifyContent: centered ? 'center' : 'flex-start',
              paddingHorizontal: spacing.lg,
              paddingTop: spacing.lg + insets.top,
              paddingBottom: spacing.lg + insets.bottom,
            },
            scrollProps?.contentContainerStyle,
          ]}
        >
          {content}
        </ScrollView>
      ) : (
        <View style={{ flex: 1, paddingTop: insets.top, paddingBottom: insets.bottom }}>{content}</View>
      )}
    </KeyboardAvoidingView>
  );
};
