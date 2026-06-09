import { useRouter } from 'expo-router';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

const USER_TYPES = [
  {
    key: 'freelancer',
    title: 'Freelancer',
    sub: 'Show groom · Rider · Driver',
    description: 'Offer your services per day, week or season.',
    route: '/(onboarding)/freelancer',
    available: true,
  },
  {
    key: 'care',
    title: 'Care Professional',
    sub: 'Physio · Farrier · Vet · Osteopath',
    description: 'Set your route, list open slots, take bookings.',
    route: '/(onboarding)/care-professional',
    available: true,
  },
  {
    key: 'employer',
    title: 'Employer',
    sub: 'Yard owner · Breeder · Competition Stable',
    description: 'Post positions and find the right people.',
    route: null,
    available: false,
  },
  {
    key: 'organiser',
    title: 'Event Organiser',
    sub: 'Clinics & Competitions',
    description: 'Build your crew for your next event.',
    route: null,
    available: false,
  },
  {
    key: 'jobseeker',
    title: 'Jobseeker',
    sub: 'Looking for a position',
    description: 'Find full-time, seasonal or freelance work.',
    route: null,
    available: false,
  },
];

export default function UserTypeScreen() {
  const router = useRouter();

  return (
    <SafeAreaView style={styles.container}>
      <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
        <Text style={styles.backText}>← Back</Text>
      </TouchableOpacity>

      <View style={styles.header}>
        <Text style={styles.heading}>Who are you?</Text>
        <Text style={styles.sub}>We'll set up your profile to match.</Text>
      </View>

      <ScrollView
        style={styles.list}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 40 }}>
        {USER_TYPES.map((type) => (
          <TouchableOpacity
            key={type.key}
            style={[styles.card, !type.available && styles.cardDimmed]}
            onPress={() => type.route && router.push(type.route as any)}
            activeOpacity={type.available ? 0.7 : 1}>
            <View style={styles.cardContent}>
              <Text style={styles.cardTitle}>{type.title}</Text>
              <Text style={styles.cardSub}>{type.sub}</Text>
              <Text style={styles.cardDesc}>{type.description}</Text>
            </View>
            <View style={styles.cardRight}>
              {type.available ? (
                <Text style={styles.arrow}>→</Text>
              ) : (
                <Text style={styles.soon}>SOON</Text>
              )}
            </View>
          </TouchableOpacity>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0a0e14',
  },
  backBtn: {
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 4,
  },
  backText: {
    color: 'rgba(255,255,255,0.45)',
    fontSize: 15,
  },
  header: {
    paddingHorizontal: 24,
    paddingTop: 20,
    paddingBottom: 24,
  },
  heading: {
    fontSize: 30,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: -0.5,
    marginBottom: 6,
  },
  sub: {
    fontSize: 14,
    color: 'rgba(255,255,255,0.38)',
  },
  list: {
    paddingHorizontal: 16,
  },
  card: {
    backgroundColor: '#0e1018',
    borderRadius: 16,
    padding: 18,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.07)',
    flexDirection: 'row',
    alignItems: 'center',
  },
  cardDimmed: {
    opacity: 0.42,
  },
  cardContent: {
    flex: 1,
  },
  cardTitle: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '700',
    marginBottom: 3,
  },
  cardSub: {
    color: 'rgba(255,255,255,0.38)',
    fontSize: 12,
    marginBottom: 6,
  },
  cardDesc: {
    color: 'rgba(255,255,255,0.58)',
    fontSize: 13,
    lineHeight: 18,
  },
  cardRight: {
    paddingLeft: 14,
    alignItems: 'center',
  },
  arrow: {
    color: '#FFFFFF',
    fontSize: 20,
  },
  soon: {
    color: 'rgba(255,255,255,0.28)',
    fontSize: 9,
    letterSpacing: 1.5,
    fontWeight: '700',
  },
});
