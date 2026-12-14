import React from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useRoute, type RouteProp } from '@react-navigation/native';
import InnerPageHeader from '../../components/InnerPageHeader';
import { AppButton } from '../../shared/components/AppButton';
import { useLazyGetInvoiceQuery } from '../../store/apis/dataApi';
import type { RootStackParamList } from '../../types';
import type { Invoice } from '../../types/domain';
import { useAppTheme } from '../../theme/ThemeProvider';
import { radius, spacing } from '../../theme/tokens';
import { buildInvoiceDocumentData } from '../../features/invoices/utils/invoiceDocument';
import { deleteInvoicePdf, generateInvoicePdfFile, openInvoicePdf, printInvoice } from '../../utils/invoicePdf';

type PreviewRoute = RouteProp<RootStackParamList, 'invoicePdfPreview'>;

const InvoicePdfPreview: React.FC = () => {
  const route = useRoute<PreviewRoute>();
  const { colors } = useAppTheme();
  const invoiceId = route.params?.invoiceId;
  const [getInvoice] = useLazyGetInvoiceQuery();
  const [invoice, setInvoice] = React.useState<Invoice | null>(null);
  const [fileUri, setFileUri] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [attempt, setAttempt] = React.useState(0);
  const generationInProgress = React.useRef(false);
  const generatedUri = React.useRef<string | null>(null);

  React.useEffect(() => () => {
    if (generatedUri.current) deleteInvoicePdf(generatedUri.current);
  }, []);

  React.useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    setFileUri(null);
    if (!invoiceId || generationInProgress.current) {
      if (!invoiceId) {
        setLoading(false);
        setError('Invoice identifier is missing.');
      }
      return () => { active = false; };
    }
    generationInProgress.current = true;
    void (async () => {
      try {
        const detail = await getInvoice(invoiceId).unwrap();
        if (!active) return;
        setInvoice(detail);
        const documentData = buildInvoiceDocumentData(detail);
        const file = await generateInvoicePdfFile(documentData);
        if (!active) return;
        generatedUri.current = file.uri;
        setFileUri(file.uri);
      } catch (failure) {
        if (!active) return;
        setError(failure instanceof Error ? failure.message : 'The PDF could not be generated.');
      } finally {
        generationInProgress.current = false;
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
  }, [attempt, getInvoice, invoiceId]);

  const openPdf = async () => {
    if (!fileUri) return;
    try {
      const opened = await openInvoicePdf(fileUri);
      if (!opened) setError('PDF preview is unavailable on this device.');
    } catch {
      setError('The PDF could not be opened.');
    }
  };

  const printPdf = async () => {
    if (!invoice) return;
    try {
      await printInvoice(buildInvoiceDocumentData(invoice));
    } catch {
      setError('The PDF could not be sent to the printer.');
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <InnerPageHeader title="PDF Preview" />
      {loading ? (
        <View accessibilityLabel="Generating PDF" style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.lg }}>
          <Text style={{ color: colors.textSecondary }}>Generating PDF...</Text>
        </View>
      ) : error ? (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.lg }}>
          <Text accessibilityRole="alert" style={{ color: colors.error, fontSize: 16, fontWeight: '700', textAlign: 'center' }}>
            PDF unavailable
          </Text>
          <Text style={{ color: colors.textSecondary, textAlign: 'center', marginTop: 6, marginBottom: spacing.md }}>
            {error}
          </Text>
          <AppButton title="Retry" onPress={() => setAttempt((value) => value + 1)} />
        </View>
      ) : (
        <ScrollView contentContainerStyle={{ flexGrow: 1, padding: spacing.lg, justifyContent: 'center' }}>
          <View style={{
            minHeight: 220,
            borderWidth: 1,
            borderColor: colors.border,
            borderRadius: radius.card,
            backgroundColor: colors.surface,
            alignItems: 'center',
            justifyContent: 'center',
            padding: spacing.xl,
            marginBottom: spacing.lg,
          }}>
            <Text style={{ color: colors.textPrimary, fontSize: 18, fontWeight: '700', textAlign: 'center' }}>
              PDF ready
            </Text>
            <Text style={{ color: colors.textSecondary, fontSize: 13, textAlign: 'center', marginTop: 6 }}>
              Open the generated document using the device PDF viewer or share sheet.
            </Text>
          </View>
          <View style={{ gap: spacing.sm }}>
            <AppButton title="Open PDF" disabled={!fileUri} onPress={() => { void openPdf(); }} />
            <AppButton title="Print" variant="outline" disabled={!invoice} onPress={() => { void printPdf(); }} />
          </View>
        </ScrollView>
      )}
    </View>
  );
};

export default InvoicePdfPreview;
