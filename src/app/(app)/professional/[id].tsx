import { useLocalSearchParams, useRouter } from 'expo-router';
import { Image, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

const professionals = [
  {
    id: '1',
    name: 'Emma Vandenberghe',
    role: 'Freelance Show Groom',
    location: 'Wellington, FL',
    availability: 'Available now',
    rating: '4.9',
    photo: 'https://randomuser.me/api/portraits/women/44.jpg',
    level: 'CSI3★ — CSI4★',
    languages: 'English, Dutch, Spanish',
    licences: 'C+E Truck Licence',
    price: '€180–250/day',
    bio: 'Nine years grooming at international level. Experienced with FEI stabling rules, passport procedures and customs paperwork. Full package available: drive the lorry, run the stables, present the horses.',
    reviews: [
      { name: 'Jan Claes', text: 'Exceptional work at Sunshine Tour. Professional and reliable.', rating: 5 },
      { name: 'Sophie Martens', text: 'Best groom I have worked with at this level.', rating: 5 },
    ],
  },
  {
    id: '2',
    name: 'Mark Davies',
    role: 'Equine Physiotherapist',
    location: 'Oudsbergen, BE',
    availability: 'Available this week',
    rating: '5.0',
    photo: 'https://randomuser.me/api/portraits/men/32.jpg',
    level: 'International',
    languages: 'English, Dutch',
    licences: 'Registered Physiotherapist',
    price: '€85–110/session',
    bio: 'Mobile equine physiotherapy practice covering Belgian Limburg and southern Netherlands. Shockwave, laser and kinesio treatments available.',
    reviews: [
      { name: 'Anouk Peters', text: 'Highly recommended. Excellent results with our dressage horses.', rating: 5 },
    ],
  },
  {
    id: '3',
    name: 'Anouk Peters',
    role: 'Equine Osteopath',
    location: 'Eindhoven, NL',
    availability: 'Route: BE → NL Thursday',
    rating: '4.8',
    photo: 'https://randomuser.me/api/portraits/women/68.jpg',
    level: 'National — International',
    languages: 'Dutch, English',
    licences: 'Hartpury Diploma in Equine Rehabilitation',
    price: '€85–110/session',
    bio: 'Qualified equine physiotherapist with veterinary nursing background. Mobile practice with shockwave, laser and kinesio supplies. Fully booked four weeks out in season.',
    reviews: [
      { name: 'Jan Claes', text: 'Transformed my horse in three sessions.', rating: 5 },
    ],
  },
  {
    id: '4',
    name: 'Jan Claes',
    role: 'Farrier',
    location: 'Limburg, BE',
    availability: 'Available now',
    rating: '4.7',
    photo: 'https://randomuser.me/api/portraits/men/75.jpg',
    level: 'National',
    languages: 'Dutch, English',
    licences: 'Certified Farrier',
    price: '€80–120/visit',
    bio: 'Experienced farrier covering Belgian Limburg and surrounding areas. Specialising in sport horses and performance shoeing.',
    reviews: [
      { name: 'Emma Vandenberghe', text: 'Always reliable and excellent work on our show horses.', rating: 5 },
    ],
  },
  {
    id: '5',
    name: 'Sophie Martens',
    role: 'Show Rider',
    location: 'Mechelen, BE',
    availability: 'Available now',
    rating: '4.6',
    photo: 'https://randomuser.me/api/portraits/women/57.jpg',
    level: 'CSI2★',
    languages: 'Dutch, English, French',
    licences: 'FEI Athlete Licence',
    price: '€150–200/day',
    bio: 'Experienced show rider specialising in young horse development and competition preparation up to CSI2★ level.',
    reviews: [
      { name: 'Mark Davies', text: 'Excellent rider with a great feel for young horses.', rating: 5 },
    ],
  },
  {
    id: '6',
    name: 'Tom Janssen',
    role: 'Horse Truck Driver',
    location: 'Antwerp, BE',
    availability: 'Available this week',
    rating: '4.9',
    photo: 'https://randomuser.me/api/portraits/men/22.jpg',
    level: 'International',
    languages: 'Dutch, English',
    licences: 'C+E Truck Licence, ADR',
    price: '€250–350/day',
    bio: 'Professional horse truck driver with 10 years experience. International routes including France, Germany, Spain and the UK. Custom horse transport available.',
    reviews: [
      { name: 'Emma Vandenberghe', text: 'Our horses always arrive calm and well. Highly recommended.', rating: 5 },
    ],
  },
];

export default function ProfessionalProfile() {
  const { id } = useLocalSearchParams();
  const router = useRouter();
  const professional = professionals.find((p) => p.id === id);

  if (!professional) {
    return (
      <View style={styles.container}>
        <Text style={styles.errorText}>Professional not found</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
        <Text style={styles.backText}>← Back</Text>
      </TouchableOpacity>

      <ScrollView showsVerticalScrollIndicator={false}>
        <View style={styles.hero}>
          <Image source={{ uri: professional.photo }} style={styles.photo} />
          <Text style={styles.name}>{professional.name}</Text>
          <Text style={styles.role}>{professional.role}</Text>
          <Text style={styles.location}>📍 {professional.location}</Text>
          <View style={styles.availBadge}>
            <Text style={styles.availText}>{professional.availability}</Text>
          </View>
        </View>

        <View style={styles.stats}>
          <View style={styles.stat}>
            <Text style={styles.statVal}>★ {professional.rating}</Text>
            <Text style={styles.statLabel}>RATING</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.stat}>
            <Text style={styles.statVal}>{professional.level}</Text>
            <Text style={styles.statLabel}>LEVEL</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.stat}>
            <Text style={styles.statVal}>{professional.price}</Text>
            <Text style={styles.statLabel}>RATE</Text>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>ABOUT</Text>
          <Text style={styles.bio}>{professional.bio}</Text>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>DETAILS</Text>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Languages</Text>
            <Text style={styles.infoValue}>{professional.languages}</Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Licences</Text>
            <Text style={styles.infoValue}>{professional.licences}</Text>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>REVIEWS</Text>
          {professional.reviews.map((r, i) => (
            <View key={i} style={styles.reviewCard}>
              <View style={styles.reviewHeader}>
                <Text style={styles.reviewName}>{r.name}</Text>
                <Text style={styles.reviewRating}>{'★'.repeat(r.rating)}</Text>
              </View>
              <Text style={styles.reviewText}>{r.text}</Text>
            </View>
          ))}
        </View>

        <View style={styles.ctaWrap}>
          <TouchableOpacity style={styles.btnPrimary}>
            <Text style={styles.btnPrimaryText}>Request Booking</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.btnSecondary}>
            <Text style={styles.btnSecondaryText}>Send Message</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0a0e14',
    paddingTop: 60,
  },
  backBtn: {
    paddingHorizontal: 20,
    paddingBottom: 10,
  },
  backText: {
    color: '#FFFFFF',
    fontSize: 16,
  },
  hero: {
    alignItems: 'center',
    paddingVertical: 24,
    paddingHorizontal: 20,
  },
  photo: {
    width: 90,
    height: 90,
    borderRadius: 45,
    marginBottom: 14,
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  name: {
    fontSize: 24,
    fontWeight: '800',
    color: '#FFFFFF',
    marginBottom: 4,
  },
  role: {
    fontSize: 14,
    color: 'rgba(255,255,255,0.5)',
    marginBottom: 6,
  },
  location: {
    fontSize: 12,
    color: 'rgba(255,255,255,0.35)',
    marginBottom: 12,
  },
  availBadge: {
    backgroundColor: 'rgba(74,222,128,0.1)',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderWidth: 1,
    borderColor: 'rgba(74,222,128,0.2)',
  },
  availText: {
    color: '#4ade80',
    fontSize: 11,
    fontWeight: '600',
  },
  stats: {
    flexDirection: 'row',
    backgroundColor: '#0e1018',
    marginHorizontal: 16,
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
  },
  stat: {
    flex: 1,
    alignItems: 'center',
  },
  statVal: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 13,
    marginBottom: 4,
    textAlign: 'center',
  },
  statLabel: {
    color: 'rgba(255,255,255,0.35)',
    fontSize: 9,
    letterSpacing: 1,
  },
  statDivider: {
    width: 1,
    backgroundColor: 'rgba(255,255,255,0.06)',
  },
  section: {
    paddingHorizontal: 20,
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 2,
    color: 'rgba(255,255,255,0.35)',
    marginBottom: 12,
  },
  bio: {
    color: 'rgba(255,255,255,0.7)',
    fontSize: 14,
    lineHeight: 22,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.06)',
  },
  infoLabel: {
    color: 'rgba(255,255,255,0.4)',
    fontSize: 13,
  },
  infoValue: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '500',
  },
  reviewCard: {
    backgroundColor: '#0e1018',
    borderRadius: 12,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
  },
  reviewHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  reviewName: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 13,
  },
  reviewRating: {
    color: '#FFFFFF',
    fontSize: 12,
  },
  reviewText: {
    color: 'rgba(255,255,255,0.6)',
    fontSize: 13,
    lineHeight: 20,
  },
  ctaWrap: {
    paddingHorizontal: 20,
    paddingBottom: 40,
    gap: 10,
  },
  btnPrimary: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 16,
    alignItems: 'center',
  },
  btnPrimaryText: {
    color: '#0a0e14',
    fontWeight: '700',
    fontSize: 15,
  },
  btnSecondary: {
    backgroundColor: 'transparent',
    borderRadius: 14,
    padding: 16,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.15)',
  },
  btnSecondaryText: {
    color: '#FFFFFF',
    fontSize: 15,
  },
  errorText: {
    color: '#FFFFFF',
    textAlign: 'center',
    marginTop: 100,
  },
});
