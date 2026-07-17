import { StyleSheet, Text, View } from 'react-native';
import type { MappedProfessional } from './professional-map';

export type { MappedProfessional };
type Props = { professionals: MappedProfessional[] };

// react-native-maps has no web support; this stub keeps expo-router's web
// bundle buildable for local preview. The native app still uses the real map.
export default function ProfessionalMap({ professionals }: Props) {
  return (
    <View style={s.container}>
      <Text style={s.text}>Map preview isn't available on web ({professionals.length} professionals)</Text>
    </View>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#F5F5F5', padding: 20 },
  text: { color: '#999999', fontSize: 13, textAlign: 'center' },
});
