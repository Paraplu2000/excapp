import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Image, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import ProfessionalMap from '../../components/professional-map';

const professionals = [
  {
    id: 1,
    name: 'Emma Vandenberghe',
    role: 'Freelance Show Groom',
    category: 'Grooms',
    location: 'Wellington, FL',
    availability: 'Available now',
    rating: '4.9',
    photo: 'https://randomuser.me/api/portraits/women/44.jpg',
    coordinate: { latitude: 26.6589, longitude: -80.2420 },
  },
  {
    id: 2,
    name: 'Mark Davies',
    role: 'Equine Physiotherapist',
    category: 'Physios',
    location: 'Oudsbergen, BE',
    availability: 'Available this week',
    rating: '5.0',
    photo: 'https://randomuser.me/api/portraits/men/32.jpg',
    coordinate: { latitude: 51.0522, longitude: 5.4697 },
  },
  {
    id: 3,
    name: 'Anouk Peters',
    role: 'Equine Osteopath',
    category: 'Physios',
    location: 'Eindhoven, NL',
    availability: 'Route: BE → NL Thursday',
    rating: '4.8',
    photo: 'https://randomuser.me/api/portraits/women/68.jpg',
    coordinate: { latitude: 51.4416, longitude: 5.4597 },
    routePoints: [
      { latitude: 51.0522, longitude: 5.4697 },
      { latitude: 51.2400, longitude: 5.5100 },
      { latitude: 51.4416, longitude: 5.4597 },
    ],
  },
  {
    id: 4,
    name: 'Jan Claes',
    role: 'Farrier',
    category: 'Farriers',
    location: 'Limburg, BE',
    availability: 'Available now',
    rating: '4.7',
    photo: 'https://randomuser.me/api/portraits/men/75.jpg',
    coordinate: { latitude: 50.9665, longitude: 5.4076 },
  },
  {
    id: 5,
    name: 'Sophie Martens',
    role: 'Show Rider',
    category: 'Riders',
    location: 'Mechelen, BE',
    availability: 'Available now',
    rating: '4.6',
    photo: 'https://randomuser.me/api/portraits/women/57.jpg',
    coordinate: { latitude: 51.0282, longitude: 4.4777 },
  },
  {
    id: 6,
    name: 'Tom Janssen',
    role: 'Horse Truck Driver',
    category: 'Drivers',
    location: 'Antwerp, BE',
    availability: 'Available this week',
    rating: '4.9',
    photo: 'https://randomuser.me/api/portraits/men/22.jpg',
    coordinate: { latitude: 51.2194, longitude: 4.4025 },
  },
];

const chips = ['All', 'Grooms', 'Physios', 'Farriers', 'Riders', 'Drivers'];

export default function HomeScreen() {
  const [activeChip, setActiveChip] = useState('All');
  const [search, setSearch] = useState('');
  const [viewMode, setViewMode] = useState<'list' | 'map'>('list');
  const router = useRouter();

  const filtered = professionals.filter((p) => {
    const matchesChip = activeChip === 'All' || p.category === activeChip;
    const matchesSearch =
      p.name.toLowerCase().includes(search.toLowerCase()) ||
      p.role.toLowerCase().includes(search.toLowerCase()) ||
      p.location.toLowerCase().includes(search.toLowerCase());
    return matchesChip && matchesSearch;
  });

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.logo}>EXC</Text>
          <Text style={styles.sub}>EQUIXCONNECT</Text>
        </View>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>A</Text>
        </View>
      </View>

      {/* Search */}
      <View style={styles.searchWrap}>
        <Text style={styles.searchIcon}>🔍</Text>
        <TextInput
          style={styles.searchInput}
          placeholder="Find a groom, physio, farrier..."
          placeholderTextColor="#555"
          value={search}
          onChangeText={setSearch}
        />
        {search.length > 0 && (
          <TouchableOpacity onPress={() => setSearch('')}>
            <Text style={{ color: '#555', fontSize: 16 }}>✕</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Filter chips */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.chipsWrap}
        contentContainerStyle={{ paddingRight: 16 }}>
        {chips.map((chip, i) => (
          <TouchableOpacity
            key={i}
            style={[styles.chip, activeChip === chip && styles.chipActive]}
            onPress={() => setActiveChip(chip)}>
            <Text style={[styles.chipText, activeChip === chip && styles.chipTextActive]}>{chip}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {/* Section label + view toggle */}
      <View style={styles.sectionRow}>
        <Text style={styles.sectionLabel}>
          {filtered.length} {activeChip === 'All' ? 'PROFESSIONALS' : activeChip.toUpperCase()} AVAILABLE
        </Text>
        <View style={styles.toggle}>
          <TouchableOpacity
            style={[styles.toggleBtn, viewMode === 'list' && styles.toggleBtnActive]}
            onPress={() => setViewMode('list')}>
            <Text style={[styles.toggleText, viewMode === 'list' && styles.toggleTextActive]}>List</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.toggleBtn, viewMode === 'map' && styles.toggleBtnActive]}
            onPress={() => setViewMode('map')}>
            <Text style={[styles.toggleText, viewMode === 'map' && styles.toggleTextActive]}>Map</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* List view */}
      {viewMode === 'list' && (
        <ScrollView style={styles.cardsList} showsVerticalScrollIndicator={false}>
          {filtered.length === 0 ? (
            <View style={styles.empty}>
              <Text style={styles.emptyText}>No professionals found</Text>
            </View>
          ) : (
            filtered.map((p) => (
              <TouchableOpacity
                key={p.id}
                style={styles.card}
                onPress={() => router.push(`/professional/${p.id}` as any)}>
                <Image source={{ uri: p.photo }} style={styles.cardPhoto} />
                <View style={styles.cardInfo}>
                  <Text style={styles.cardName}>{p.name}</Text>
                  <Text style={styles.cardRole}>{p.role}</Text>
                  <Text style={styles.cardLocation}>📍 {p.location}</Text>
                  <View style={styles.cardBottom}>
                    <View style={styles.availBadge}>
                      <Text style={styles.availText}>{p.availability}</Text>
                    </View>
                    <Text style={styles.rating}>★ {p.rating}</Text>
                  </View>
                </View>
              </TouchableOpacity>
            ))
          )}
        </ScrollView>
      )}

      {/* Map view */}
      {viewMode === 'map' && (
        <ProfessionalMap professionals={filtered} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0a0e14',
    paddingTop: 60,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    marginBottom: 16,
  },
  logo: {
    fontSize: 36,
    fontWeight: '900',
    color: '#FFFFFF',
    letterSpacing: -1,
  },
  sub: {
    fontSize: 9,
    color: 'rgba(255,255,255,0.35)',
    letterSpacing: 3,
  },
  avatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#1a1a2e',
    borderWidth: 1,
    borderColor: '#333',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 16,
  },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#141720',
    borderRadius: 14,
    marginHorizontal: 16,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
    marginBottom: 14,
  },
  searchIcon: { fontSize: 14, marginRight: 8 },
  searchInput: { flex: 1, color: '#FFFFFF', fontSize: 14 },
  chipsWrap: {
    paddingLeft: 16,
    marginBottom: 12,
    flexGrow: 0,
  },
  chip: {
    backgroundColor: '#141720',
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 7,
    marginRight: 8,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  chipActive: { backgroundColor: '#FFFFFF', borderColor: '#FFFFFF' },
  chipText: { color: 'rgba(255,255,255,0.5)', fontSize: 12, fontWeight: '500' },
  chipTextActive: { color: '#0a0e14', fontWeight: '700' },
  sectionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    marginBottom: 10,
  },
  sectionLabel: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 2,
    color: 'rgba(255,255,255,0.35)',
  },
  toggle: {
    flexDirection: 'row',
    backgroundColor: '#141720',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    overflow: 'hidden',
  },
  toggleBtn: {
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
  toggleBtnActive: {
    backgroundColor: '#FFFFFF',
  },
  toggleText: {
    fontSize: 12,
    fontWeight: '600',
    color: 'rgba(255,255,255,0.4)',
  },
  toggleTextActive: {
    color: '#0a0e14',
  },
  cardsList: { paddingHorizontal: 16 },
  card: {
    backgroundColor: '#0e1018',
    borderRadius: 16,
    padding: 14,
    marginBottom: 10,
    flexDirection: 'row',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
  },
  cardPhoto: { width: 56, height: 56, borderRadius: 28, marginRight: 12 },
  cardInfo: { flex: 1 },
  cardName: { color: '#FFFFFF', fontSize: 15, fontWeight: '700', marginBottom: 2 },
  cardRole: { color: 'rgba(255,255,255,0.5)', fontSize: 12, marginBottom: 4 },
  cardLocation: { color: 'rgba(255,255,255,0.35)', fontSize: 11, marginBottom: 8 },
  cardBottom: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  availBadge: {
    backgroundColor: 'rgba(74,222,128,0.1)',
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderWidth: 1,
    borderColor: 'rgba(74,222,128,0.2)',
  },
  availText: { color: '#4ade80', fontSize: 10, fontWeight: '600' },
  rating: { color: '#FFFFFF', fontSize: 13, fontWeight: '700' },
  empty: { alignItems: 'center', paddingTop: 60 },
  emptyText: { color: 'rgba(255,255,255,0.3)', fontSize: 16 },
});
