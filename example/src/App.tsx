import { useEffect, useMemo, useState } from 'react';
import {
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  Pressable,
  View,
} from 'react-native';
import {
  abortDfu,
  addDfuErrorListener,
  addDfuProgressListener,
  addDfuStateListener,
  startDfu,
} from 'react-native-nordic-dfu-turbo';

export default function App() {
  const [deviceAddress, setDeviceAddress] = useState('');
  const [filePath, setFilePath] = useState('');
  const [percent, setPercent] = useState(0);
  const [state, setState] = useState('IDLE');
  const [logs, setLogs] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  const canStart = useMemo(
    () =>
      deviceAddress.trim().length > 0 && filePath.trim().length > 0 && !busy,
    [busy, deviceAddress, filePath]
  );

  useEffect(() => {
    const progressSub = addDfuProgressListener((event) => {
      setPercent(event.percent);
      setLogs((prev) => [`Progress ${event.percent}%`, ...prev].slice(0, 30));
    });
    const stateSub = addDfuStateListener((event) => {
      setState(event.state);
      setLogs((prev) =>
        [
          `State: ${event.state}${event.message ? ` (${event.message})` : ''}`,
          ...prev,
        ].slice(0, 30)
      );
    });
    const errorSub = addDfuErrorListener((event) => {
      setState('DFU_FAILED');
      setLogs((prev) => [`Error: ${event.message}`, ...prev].slice(0, 30));
    });

    return () => {
      progressSub.remove();
      stateSub.remove();
      errorSub.remove();
    };
  }, []);

  const onStart = async () => {
    try {
      setBusy(true);
      setPercent(0);
      setState('DFU_PROCESS_STARTING');
      const result = await startDfu({
        deviceAddress: deviceAddress.trim(),
        filePath: filePath.trim(),
        deviceName: 'Nordic DFU Target',
      });
      setState(result);
      setLogs((prev) => [`Resolved: ${result}`, ...prev].slice(0, 30));
    } catch (error: any) {
      setState('DFU_FAILED');
      setLogs((prev) =>
        [`Rejected: ${error?.message ?? String(error)}`, ...prev].slice(0, 30)
      );
    } finally {
      setBusy(false);
    }
  };

  const onAbort = async () => {
    const aborted = await abortDfu();
    setLogs((prev) => [`Abort requested: ${aborted}`, ...prev].slice(0, 30));
  };

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.container}>
        <Text style={styles.title}>Nordic DFU Turbo</Text>
        <Text style={styles.sub}>
          Start OTA with progress + state listeners (New Architecture
          TurboModule)
        </Text>

        <Text style={styles.label}>
          Device address (Android MAC / iOS UUID)
        </Text>
        <TextInput
          value={deviceAddress}
          onChangeText={setDeviceAddress}
          autoCapitalize="none"
          placeholder="AA:BB:CC:DD:EE:FF or UUID"
          style={styles.input}
        />

        <Text style={styles.label}>Firmware ZIP path</Text>
        <TextInput
          value={filePath}
          onChangeText={setFilePath}
          autoCapitalize="none"
          placeholder="/path/to/firmware.zip"
          style={styles.input}
        />

        <View style={styles.row}>
          <Pressable
            style={[styles.btn, styles.primary, !canStart && styles.disabled]}
            disabled={!canStart}
            onPress={onStart}
          >
            <Text style={styles.btnText}>
              {busy ? 'Updating…' : 'Start DFU'}
            </Text>
          </Pressable>
          <Pressable style={[styles.btn, styles.secondary]} onPress={onAbort}>
            <Text style={styles.btnText}>Abort</Text>
          </Pressable>
        </View>

        <View style={styles.card}>
          <Text style={styles.meta}>State: {state}</Text>
          <Text style={styles.meta}>Progress: {percent}%</Text>
          <View style={styles.barTrack}>
            <View
              style={[
                styles.barFill,
                { width: `${Math.max(0, Math.min(100, percent))}%` },
              ]}
            />
          </View>
        </View>

        <Text style={styles.label}>Event log</Text>
        <View style={styles.logBox}>
          {logs.length === 0 ? (
            <Text style={styles.logEmpty}>No events yet</Text>
          ) : (
            logs.map((line, index) => (
              <Text key={`${index}-${line}`} style={styles.logLine}>
                {line}
              </Text>
            ))
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#f5f5f0' },
  container: { padding: 20, gap: 10 },
  title: { fontSize: 24, fontWeight: '800', color: '#111' },
  sub: { color: '#666', marginBottom: 8 },
  label: { marginTop: 6, fontWeight: '700', color: '#222' },
  input: {
    borderWidth: 1,
    borderColor: '#d7d7d0',
    backgroundColor: '#fff',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  row: { flexDirection: 'row', gap: 10, marginTop: 8 },
  btn: {
    flex: 1,
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
  },
  primary: { backgroundColor: '#8faa3f' },
  secondary: { backgroundColor: '#333' },
  disabled: { opacity: 0.5 },
  btnText: { color: '#fff', fontWeight: '700' },
  card: {
    marginTop: 8,
    backgroundColor: '#fff',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#e4e4dc',
    padding: 14,
    gap: 8,
  },
  meta: { fontWeight: '600', color: '#222' },
  barTrack: {
    height: 10,
    borderRadius: 999,
    backgroundColor: '#ecece4',
    overflow: 'hidden',
  },
  barFill: { height: '100%', backgroundColor: '#8faa3f' },
  logBox: {
    minHeight: 160,
    backgroundColor: '#111',
    borderRadius: 14,
    padding: 12,
    gap: 6,
  },
  logEmpty: { color: '#999' },
  logLine: { color: '#d8f5a0', fontSize: 12 },
});
