import { useRouter } from 'expo-router';
import { useState } from 'react';
import {
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';

const professionals = [
  {
    id: 1,
    name: 'Emma Vandenberghe',
    role: 'Freelance Show Groom',
    category: 'Grooms',
    location: 'Wellington, FL',
    availability: 'Available now',
    contract: 'Freelance',
    rating: '4.9',
    photo: 'https://randomuser.me/api/portraits/women/44.jpg',
  },
  {
    id: 2,
    name: 'Mark Davies',
    role: 'Equine Physiotherapist',
    category: 'Physios',
    location: 'Oudsbergen, BE',
    availability: 'Available this week',
    contract: 'Freelance',
    rating: '5.0',
    photo: 'https://randomuser.me/api/portraits/men/32.jpg',
  },
  {
    id: 3,
    name: 'Anouk Peters',
    role: 'Equine Osteopath',
    category: 'Physios',
    location: 'Eindhoven, NL',
    availability: 'Available this week',
    contract: 'Freelance',
    rating: '4.8',
    photo: 'https://randomuser.me/api/portraits/women/68.jpg',
  },
  {
    id: 4,
    name: 'Jan Claes',
    role: 'Farrier',
    category: 'Farriers',
    location: 'Limburg, BE',
    availability: 'Available now',
    contract: 'Freelance',
    rating: '4.7',
    photo: 'https://randomuser.me/api/portraits/men/75.jpg',
  },
  {
    id: 5,
    name: 'Sophie Martens',
    role: 'Show Rider',
    category: 'Riders',
    location: 'Mechelen, BE',
    availability: 'Available now',
    contract: 'Seasonal',
    rating: '4.6',
    photo: 'https://randomuser.me/api/portraits/women/57.jpg',
  },
  {
    id: 6,
    name: 'Tom Janssen',
    role: 'Horse Truck Driver',
    category: 'Drivers',
    location: 'Antwerp, BE',
    availability: 'Available this week',
    contract: 'Freelance',
    rating: '4.9',
    photo: 'https://randomuser.me/api/portraits/men/22.jpg',
  },
];

const CATEGORIES = ['All', 'Grooms', 'Physios', 'Farriers', 'Riders', 'Drivers'];
const AVAILABILITY_OPTIONS = ['Available now', 'Available this week', 'By arrangement'];
const CONTRACT_OPTIONS = ['Freelance', 'Seasonal', 'Full-time'];

export default function SearchScreen() {
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('All');
  const [location, setLocation] = useState('');
  const [availability, setAvailability] = useState('');
  const [contract, setContract] = useState('');
  const [filtersOpen, setFiltersOpen] = useState(false);

  const activeFilterCount = [location, availability, contract].filter(Boolean).length;

  const results = professionals.filter((p) => {
    const matchesQuery =
      query === '' ||
      p.name.toLowerCase().includes(query.toLowerCase()) ||
      p.role.toLowerCase().includes(query.toLowerCase());
    const matchesCategory = category === 'All' || p.category === category;
    const matchesLocation =
      location === '' || p.location.toLowerCase().includes(location.toLowerCase());
    const matchesAvailability =
      availability === '' || p.availability.toLowerCase().includes(availability.toLowerCase());
    const matchesContract = contract === '' || p.contract === contract;
    return matchesQuery && matchesCategory && matchesLocation && matchesAvailability && matchesContract;
  });

  function clearFilters() {
    setLocation('');
    setAvailability('');
    setContract('');
  }

  return (
    <View style={s.container}>
      {/* Header */}
      <View style={s.header}>
        <Text style={s.headerLabel}>SEARCH</Text>
      </View>

      {/* Search bar */}
      <View style={s.searchWrap}>
        <Text style={s.searchIcon}>🔍</Text>
        <TextInput
          style={s.searchInput}
          placeholder="Name, role, location..."
          placeholderTextColor="rgba(255,255,255,0.22)"
          value={query}
          onChangeText={setQuery}
          returnKeyType="search"
        />
        {query.length > 0 && (
          <TouchableOpacity onPress={() => setQuery('')}>
            <Text style={s.clearBtn}>✕</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Category chips */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={s.chipsRow}
        contentContainerStyle={{ paddingRight: 16 }}>
        {CATEGORIES.map((cat) => (
          <TouchableOpacity
            key={cat}
            style={[s.chip, category === cat && s.chipActive]}
            onPress={() => setCategory(cat)}>
            <Text style={[s.chipText, category === cat && s.chipTextActive]}>{cat}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {/* Results count + filter toggle */}
      <View style={s.resultsRow}>
        <Text style={s.resultsLabel}>
          {results.length} {results.length === 1 ? 'RESULT' : 'RESULTS'}
        </Text>
        <TouchableOpacity
          style={[s.filterToggle, filtersOpen && s.filterToggleActive]}
          onPress={() => setFiltersOpen(!filtersOpen)}>
          <Text style={[s.filterToggleText, filtersOpen && s.filterToggleTextActive]}>
            Filters{activeFilterCount > 0 ? ` · ${activeFilterCount}` : ''}{' '}
            {filtersOpen ? '▲' : '▼'}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Filter panel */}
      {filtersOpen && (
        <View style={s.filterPanel}>
          <View style={s.filterSection}>
            <Text style={s.filterLabel}>LOCATION</Text>
            <TextInput
              style={s.filterInput}
              placeholder="e.g. Belgium, Limburg"
              placeholderTextColor="rgba(255,255,255,0.18)"
              value={location}
              onChangeText={setLocation}
            />
          </View>

          <View style={s.filterSection}>
            <Text style={s.filterLabel}>AVAILABILITY</Text>
            <View style={s.filterChips}>
              {AVAILABILITY_OPTIONS.map((opt) => (
                <TouchableOpacity
                  key={opt}
                  style={[s.filterChip, availability === opt && s.filterChipActive]}
                  onPress={() => setAvailability(availability === opt ? '' : opt)}>
                  <Text style={[s.filterChipText, availability === opt && s.filterChipTextActive]}>
                    {opt}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          <View style={s.filterSection}>
            <Text style={s.filterLabel}>CONTRACT TYPE</Text>
            <View style={s.filterChips}>
              {CONTRACT_OPTIONS.map((opt) => (
                <TouchableOpacity
                  key={opt}
                  style={[s.filterChip, contract === opt && s.filterChipActive]}
                  onPress={() => setContract(contract === opt ? '' : opt)}>
                  <Text style={[s.filterChipText, contract === opt && s.filterChipTextActive]}>
                    {opt}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          {activeFilterCount > 0 && (
            <TouchableOpacity onPress={clearFilters}>
              <Text style={s.clearFilters}>Clear all filters</Text>
            </TouchableOpacity>
          )}
        </View>
      )}

      {/* Results */}
      <ScrollView style={s.results} showsVerticalScrollIndicator={false}>
        {results.length === 0 ? (
          <View style={s.empty}>
            <Text style={s.emptyTitle}>No results</Text>
            <Text style={s.emptySub}>Try broadening your search or adjusting the filters.</Text>
          </View>
        ) : (
          results.map((p) => (
            <TouchableOpacity
              key={p.id}
              style={s.card}
              onPress={() => router.push(`/professional/${p.id}` as any)}
              activeOpacity={0.75}>
              <Image source={{ uri: p.photo }} style={s.photo} />
              <View style={s.cardInfo}>
                <Text style={s.name}>{p.name}</Text>
                <Text style={s.role}>{p.role}</Text>
                <Text style={s.cardLocation}>📍 {p.location}</Text>
                <View style={s.cardBottom}>
                  <View style={s.badge}>
                    <Text style={s.badgeText}>{p.availability}</Text>
                  </View>
                  <Text style={s.rating}>★ {p.rating}</Text>
                </View>
              </View>
            </TouchableOpacity>
          ))
        )}
        <View style={{ height: 40 }} />
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0a0e14', paddingTop: 60 },

  header: { paddingHorizontal: 20, marginBottom: 16 },
  headerLabel: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 3,
    color: 'rgba(255,255,255,0.32)',
  },

  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0e1018',
    borderRadius: 14,
    marginHorizontal: 16,
    paddingHorizontal: 14,
    paddingVertical: 13,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    marginBottom: 14,
  },
  searchIcon: { fontSize: 14, marginRight: 8 },
  searchInput: { flex: 1, color: '#FFFFFF', fontSize: 15 },
  clearBtn: { color: 'rgba(255,255,255,0.3)', fontSize: 15, paddingLeft: 8 },

  chipsRow: { paddingLeft: 16, marginBottom: 14, flexGrow: 0 },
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

  resultsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    marginBottom: 10,
  },
  resultsLabel: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 2,
    color: 'rgba(255,255,255,0.32)',
  },
  filterToggle: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 10,
    backgroundColor: '#141720',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  filterToggleActive: {
    backgroundColor: '#FFFFFF',
    borderColor: '#FFFFFF',
  },
  filterToggleText: {
    fontSize: 12,
    fontWeight: '600',
    color: 'rgba(255,255,255,0.5)',
  },
  filterToggleTextActive: { color: '#0a0e14' },

  filterPanel: {
    marginHorizontal: 16,
    backgroundColor: '#0e1018',
    borderRadius: 16,
    padding: 18,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.07)',
  },
  filterSection: { marginBottom: 18 },
  filterLabel: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 2,
    color: 'rgba(255,255,255,0.32)',
    marginBottom: 10,
  },
  filterInput: {
    backgroundColor: '#141720',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 11,
    color: '#FFFFFF',
    fontSize: 14,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.07)',
  },
  filterChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  filterChip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 20,
    backgroundColor: '#141720',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  filterChipActive: { backgroundColor: '#FFFFFF', borderColor: '#FFFFFF' },
  filterChipText: { color: 'rgba(255,255,255,0.5)', fontSize: 12, fontWeight: '500' },
  filterChipTextActive: { color: '#0a0e14', fontWeight: '700' },
  clearFilters: {
    color: 'rgba(255,255,255,0.35)',
    fontSize: 12,
    textDecorationLine: 'underline',
    textAlign: 'right',
  },

  results: { flex: 1, paddingHorizontal: 16 },
  card: {
    backgroundColor: '#0e1018',
    borderRadius: 16,
    padding: 14,
    marginBottom: 10,
    flexDirection: 'row',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
  },
  photo: { width: 56, height: 56, borderRadius: 28, marginRight: 12 },
  cardInfo: { flex: 1 },
  name: { color: '#FFFFFF', fontSize: 15, fontWeight: '700', marginBottom: 2 },
  role: { color: 'rgba(255,255,255,0.5)', fontSize: 12, marginBottom: 4 },
  cardLocation: { color: 'rgba(255,255,255,0.35)', fontSize: 11, marginBottom: 8 },
  cardBottom: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  badge: {
    backgroundColor: 'rgba(74,222,128,0.1)',
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderWidth: 1,
    borderColor: 'rgba(74,222,128,0.2)',
  },
  badgeText: { color: '#4ade80', fontSize: 10, fontWeight: '600' },
  rating: { color: '#FFFFFF', fontSize: 13, fontWeight: '700' },

  empty: { alignItems: 'center', paddingTop: 60, paddingHorizontal: 32 },
  emptyTitle: { color: 'rgba(255,255,255,0.5)', fontSize: 17, fontWeight: '700', marginBottom: 8 },
  emptySub: {
    color: 'rgba(255,255,255,0.28)',
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 20,
  },
});
