import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';

type Result = {
  name: string;
  subtitle: string;
  formatted: string;
};

type Props = {
  value: string;
  onSelect: (location: string) => void;
  placeholder?: string;
  label?: string;
};

function parseFeature(f: any): Result {
  const p = f.properties ?? {};
  const name = p.name || p.city || p.town || p.village || p.hamlet || '';
  if (!name) return { name: '', subtitle: '', formatted: '' };

  const parts: string[] = [];
  if (p.state && p.state !== name) parts.push(p.state);
  else if (p.county && p.county !== name) parts.push(p.county);
  if (p.country) parts.push(p.country);

  const subtitle = parts.join(', ');
  const formatted = subtitle ? `${name}, ${subtitle}` : name;
  return { name, subtitle, formatted };
}

export default function LocationAutocomplete({ value, onSelect, placeholder, label }: Props) {
  const [query, setQuery] = useState(value);
  const [results, setResults] = useState<Result[]>([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const debounce = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    setQuery(value);
  }, [value]);

  function handleChange(text: string) {
    setQuery(text);
    onSelect(text);
    setOpen(true);

    if (debounce.current) clearTimeout(debounce.current);
    if (text.length < 2) { setResults([]); return; }

    debounce.current = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await fetch(
          `https://photon.komoot.io/api/?q=${encodeURIComponent(text)}&limit=7&lang=en`,
        );
        const json = await res.json();
        const parsed: Result[] = (json.features ?? [])
          .map(parseFeature)
          .filter((r: Result) => r.name.length > 0);

        const seen = new Set<string>();
        setResults(
          parsed.filter((r: Result) => {
            if (seen.has(r.formatted)) return false;
            seen.add(r.formatted);
            return true;
          }).slice(0, 6),
        );
      } catch {
        setResults([]);
      }
      setLoading(false);
    }, 350);
  }

  function handleSelect(r: Result) {
    setQuery(r.formatted);
    onSelect(r.formatted);
    setResults([]);
    setOpen(false);
  }

  function handleClear() {
    setQuery('');
    onSelect('');
    setResults([]);
    setOpen(false);
  }

  const showDropdown = open && (loading || results.length > 0);

  return (
    <View style={s.wrap}>
      <View style={[s.inputRow, open && results.length > 0 && s.inputRowOpen]}>
        <TextInput
          style={s.input}
          value={query}
          onChangeText={handleChange}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 200)}
          placeholder={placeholder ?? 'e.g. Mechelen, Belgium'}
          placeholderTextColor="#BBBBBB"
          autoCorrect={false}
          autoCapitalize="words"
        />
        {loading ? (
          <ActivityIndicator size="small" color="#AAAAAA" style={s.adornment} />
        ) : query.length > 0 ? (
          <TouchableOpacity onPress={handleClear} hitSlop={10}>
            <Text style={s.clearBtn}>✕</Text>
          </TouchableOpacity>
        ) : (
          <Text style={s.pinIcon}>📍</Text>
        )}
      </View>

      {showDropdown && (
        <View style={s.dropdown}>
          {results.map((r, i) => (
            <TouchableOpacity
              key={i}
              style={[s.item, i < results.length - 1 && s.itemBorder]}
              onPress={() => handleSelect(r)}
              activeOpacity={0.7}>
              <Text style={s.itemName}>{r.name}</Text>
              {r.subtitle ? <Text style={s.itemSub}>{r.subtitle}</Text> : null}
            </TouchableOpacity>
          ))}
        </View>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { marginBottom: 14 },

  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#EBEBEB',
    borderRadius: 10,
    backgroundColor: '#F9F9F9',
    paddingHorizontal: 14,
  },
  inputRowOpen: { borderColor: '#111111', backgroundColor: '#FFFFFF', borderBottomLeftRadius: 0, borderBottomRightRadius: 0 },

  input: { flex: 1, fontSize: 14, color: '#111111', paddingVertical: 11 },
  adornment: { marginLeft: 8 },
  clearBtn: { color: '#BBBBBB', fontSize: 14, paddingLeft: 8 },
  pinIcon: { fontSize: 14, paddingLeft: 6 },

  dropdown: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderTopWidth: 0,
    borderColor: '#111111',
    borderBottomLeftRadius: 10,
    borderBottomRightRadius: 10,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 6,
  },
  item: { paddingHorizontal: 14, paddingVertical: 12 },
  itemBorder: { borderBottomWidth: 1, borderBottomColor: '#F5F5F5' },
  itemName: { fontSize: 14, fontWeight: '600', color: '#111111', marginBottom: 1 },
  itemSub: { fontSize: 12, color: '#999999' },
});
