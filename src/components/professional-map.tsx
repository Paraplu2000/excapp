import { StyleSheet, Text, View } from 'react-native';

export type MappedProfessional = {
  id: number;
  name: string;
  role: string;
  category: string;
  location: string;
  availability: string;
  rating: string;
  photo: string;
  coordinate: { latitude: number; longitude: number };
  routePoints?: { latitude: number; longitude: number }[];
};

type Props = {
  professionals: MappedProfessional[];
};

export default function ProfessionalMap({ professionals }: Props) {
  return (
    <View style={s.container}>
      <Text style={s.icon}>🗺</Text>
      <Text style={s.title}>Map view</Text>
      <Text style={s.sub}>
        Available in the native app.{'\n'}
        {professionals.length} professional{professionals.length !== 1 ? 's' : ''} in this area.
      </Text>
    </View>
  );
}

const s = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#0e1018',
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.06)',
  },
  icon: { fontSize: 36, marginBottom: 14 },
  title: { color: '#FFFFFF', fontSize: 17, fontWeight: '700', marginBottom: 8 },
  sub: { color: 'rgba(255,255,255,0.38)', fontSize: 13, textAlign: 'center', lineHeight: 20 },
});
