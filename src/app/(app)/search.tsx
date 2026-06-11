import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { supabase } from '../../lib/supabase';

type Professional = {
  id: string;
  name: string;
  role: string;
  category: string;
  location: string;
  availability: string;
  availableNow: boolean;
  rating: string;
  photo: string;
};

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
  const [professionals, setProfessionals] = useState<Professional[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase
      .from('professionals')
      .select('id, name, role, category, location, availability, photo_url, rating')
      .order('created_at', { ascending: false })
      .then(({ data }) => {
        if (data) {
          setProfessionals(data.map((p) => ({
            id: p.id,
            name: p.name ?? '',
            role: p.role ?? '',
            category: p.category ?? '',
            location: p.location ?? '',
            availability: p.availability ?? '',
            availableNow: p.availability === 'Available now',
            rating: p.rating ? String(p.rating) : '—',
            photo: p.photo_url ?? `https://ui-avatars.com/api/?name=${encodeURIComponent(p.name ?? 'P')}&background=111111&color=fff&size=128`,
          })));
        }
        setLoading(false);
      });
  }, []);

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
      <View style={s.header}>
        <Text style={s.headerLabel}>SEARCH</Text>
      </View>

      <View style={s.searchWrap}>
        <Text style={s.searchIcon}>🔍</Text>
        <TextInput
          style={s.searchInput}
          placeholder="Name, role, location..."
          placeholderTextColor="#BBBBBB"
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

      {filtersOpen && (
        <View style={s.filterPanel}>
          <View style={s.filterSection}>
            <Text style={s.filterLabel}>LOCATION</Text>
            <TextInput
              style={s.filterInput}
              placeholder="e.g. Belgium, Limburg"
              placeholderTextColor="#BBBBBB"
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

      <ScrollView style={s.results} showsVerticalScrollIndicator={false}>
        {loading ? (
          <View style={s.empty}>
            <ActivityIndicator color="#111111" />
          </View>
        ) : results.length === 0 ? (
          <View style={s.empty}>
            <Text style={s.emptyTitle}>No results</Text>
            <Text style={s.emptySub}>Try broadening your search or adjusting the filters.</Text>
          </View>
        ) : (
          results.map((p) => (
            <TouchableOpacity
              key={p.id}
              style={s.card}
              onPress={() => router.push({ pathname: '/professional/[id]', params: { id: String(p.id), from: 'search' } } as any)}
              activeOpacity={0.8}>
              <Image source={{ uri: p.photo }} style={s.photo} />
              <View style={s.cardInfo}>
                <View style={s.nameRow}>
                  <Text style={s.name} numberOfLines={1}>{p.name}</Text>
                  <View style={s.verifiedBadge}>
                    <Text style={s.verifiedText}>✓ Verified</Text>
                  </View>
                </View>
                <Text style={s.role}>{p.role}</Text>
                <Text style={s.cardLocation}>📍 {p.location}</Text>
                <View style={s.cardBottom}>
                  <View style={s.availRow}>
                    <View style={[s.dot, { backgroundColor: p.availableNow ? '#16A34A' : '#D97706' }]} />
                    <Text style={[s.availText, { color: p.availableNow ? '#16A34A' : '#D97706' }]}>
                      {p.availability}
                    </Text>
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
  container: { flex: 1, backgroundColor: '#F5F5F5', paddingTop: 60 },

  header: { paddingHorizontal: 20, marginBottom: 16 },
  headerLabel: { fontSize: 10, fontWeight: '700', letterSpacing: 3, color: '#AAAAAA' },

  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    marginHorizontal: 16,
    paddingHorizontal: 14,
    paddingVertical: 13,
    borderWidth: 1,
    borderColor: '#EBEBEB',
    marginBottom: 14,
  },
  searchIcon: { fontSize: 14, marginRight: 8 },
  searchInput: { flex: 1, color: '#111111', fontSize: 15 },
  clearBtn: { color: '#BBBBBB', fontSize: 15, paddingLeft: 8 },

  chipsRow: { paddingLeft: 16, marginBottom: 14, flexGrow: 0 },
  chip: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 7,
    marginRight: 8,
    borderWidth: 1,
    borderColor: '#EBEBEB',
  },
  chipActive: { backgroundColor: '#111111', borderColor: '#111111' },
  chipText: { color: '#666666', fontSize: 12, fontWeight: '500' },
  chipTextActive: { color: '#FFFFFF', fontWeight: '700' },

  resultsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    marginBottom: 10,
  },
  resultsLabel: { fontSize: 10, fontWeight: '700', letterSpacing: 2, color: '#AAAAAA' },
  filterToggle: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#EBEBEB',
  },
  filterToggleActive: { backgroundColor: '#111111', borderColor: '#111111' },
  filterToggleText: { fontSize: 12, fontWeight: '600', color: '#666666' },
  filterToggleTextActive: { color: '#FFFFFF' },

  filterPanel: {
    marginHorizontal: 16,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 18,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#EBEBEB',
  },
  filterSection: { marginBottom: 18 },
  filterLabel: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 2,
    color: '#AAAAAA',
    marginBottom: 10,
  },
  filterInput: {
    backgroundColor: '#F5F5F5',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 11,
    color: '#111111',
    fontSize: 14,
    borderWidth: 1,
    borderColor: '#EBEBEB',
  },
  filterChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  filterChip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 20,
    backgroundColor: '#F5F5F5',
    borderWidth: 1,
    borderColor: '#EBEBEB',
  },
  filterChipActive: { backgroundColor: '#111111', borderColor: '#111111' },
  filterChipText: { color: '#666666', fontSize: 12, fontWeight: '500' },
  filterChipTextActive: { color: '#FFFFFF', fontWeight: '700' },
  clearFilters: {
    color: '#999999',
    fontSize: 12,
    textDecorationLine: 'underline',
    textAlign: 'right',
  },

  results: { flex: 1, paddingHorizontal: 16 },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    marginBottom: 10,
    flexDirection: 'row',
    borderWidth: 1,
    borderColor: '#EBEBEB',
  },
  photo: { width: 56, height: 56, borderRadius: 28, marginRight: 12 },
  cardInfo: { flex: 1 },
  nameRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 2, gap: 6 },
  name: { color: '#111111', fontSize: 15, fontWeight: '700', flexShrink: 1 },
  verifiedBadge: {
    backgroundColor: '#F0F9FF',
    borderRadius: 4,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderWidth: 1,
    borderColor: '#BAE6FD',
  },
  verifiedText: { color: '#0369A1', fontSize: 9, fontWeight: '700' },
  role: { color: '#666666', fontSize: 12, marginBottom: 4 },
  cardLocation: { color: '#999999', fontSize: 11, marginBottom: 8 },
  cardBottom: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  availRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  dot: { width: 6, height: 6, borderRadius: 3 },
  availText: { fontSize: 11, fontWeight: '600' },
  rating: { color: '#D97706', fontSize: 13, fontWeight: '700' },

  empty: { alignItems: 'center', paddingTop: 60, paddingHorizontal: 32 },
  emptyTitle: { color: '#999999', fontSize: 17, fontWeight: '700', marginBottom: 8 },
  emptySub: { color: '#BBBBBB', fontSize: 13, textAlign: 'center', lineHeight: 20 },
});
