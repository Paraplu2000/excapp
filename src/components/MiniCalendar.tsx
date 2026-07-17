import { useMemo, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';

// ─── Types ────────────────────────────────────────────────────────────────────

export type CalendarDot = { key: string; color: string };

export type MarkedDates = Record<
  string,
  { dots?: CalendarDot[]; selected?: boolean; selectedColor?: string }
>;

type Props = {
  current?: string;             // YYYY-MM-DD — initial month
  selectedDate: string;         // YYYY-MM-DD
  onDayPress: (dateString: string) => void;
  markedDates?: MarkedDates;
};

// ─── Helpers ──────────────────────────────────────────────────────────────────

const DAYS = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];
const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

function todayISO() {
  return new Date().toISOString().split('T')[0];
}

function toYMD(year: number, month: number, day: number): string {
  return `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function buildGrid(year: number, month: number): (string | null)[][] {
  // month is 0-indexed
  const firstDay = new Date(year, month, 1).getDay(); // 0 = Sun
  // shift to Mon-first: Sun=6, Mon=0 ...
  const startOffset = (firstDay + 6) % 7;
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const cells: (string | null)[] = Array(startOffset).fill(null);
  for (let d = 1; d <= daysInMonth; d++) {
    cells.push(toYMD(year, month, d));
  }
  // Pad to full rows
  while (cells.length % 7 !== 0) cells.push(null);

  const rows: (string | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) rows.push(cells.slice(i, i + 7));
  return rows;
}

// ─── Component ────────────────────────────────────────────────────────────────

export default function MiniCalendar({ current, selectedDate, onDayPress, markedDates = {} }: Props) {
  const today = todayISO();
  const [year, setYear] = useState(() => {
    const d = current ?? selectedDate ?? today;
    return parseInt(d.split('-')[0], 10);
  });
  const [month, setMonth] = useState(() => {
    const d = current ?? selectedDate ?? today;
    return parseInt(d.split('-')[1], 10) - 1; // 0-indexed
  });

  function prevMonth() {
    if (month === 0) { setMonth(11); setYear(y => y - 1); }
    else setMonth(m => m - 1);
  }
  function nextMonth() {
    if (month === 11) { setMonth(0); setYear(y => y + 1); }
    else setMonth(m => m + 1);
  }

  const grid = useMemo(() => buildGrid(year, month), [year, month]);

  return (
    <View style={s.wrap}>
      {/* Month navigation */}
      <View style={s.nav}>
        <TouchableOpacity onPress={prevMonth} style={s.navBtn} hitSlop={12}>
          <Text style={s.navArrow}>‹</Text>
        </TouchableOpacity>
        <Text style={s.monthLabel}>{MONTHS[month]} {year}</Text>
        <TouchableOpacity onPress={nextMonth} style={s.navBtn} hitSlop={12}>
          <Text style={s.navArrow}>›</Text>
        </TouchableOpacity>
      </View>

      {/* Day headers */}
      <View style={s.dayHeaders}>
        {DAYS.map(d => (
          <Text key={d} style={s.dayHeader}>{d}</Text>
        ))}
      </View>

      {/* Grid */}
      {grid.map((row, ri) => (
        <View key={ri} style={s.row}>
          {row.map((dateStr, ci) => {
            if (!dateStr) return <View key={ci} style={s.cell} />;

            const mark = markedDates[dateStr];
            const isSelected = dateStr === selectedDate;
            const isToday = dateStr === today;
            const dots = mark?.dots ?? [];

            return (
              <TouchableOpacity
                key={ci}
                style={s.cell}
                onPress={() => onDayPress(dateStr)}
                activeOpacity={0.7}>
                <View style={[
                  s.dayCircle,
                  isSelected && { backgroundColor: '#111111' },
                  !isSelected && isToday && s.todayCircle,
                ]}>
                  <Text style={[
                    s.dayText,
                    isSelected && s.dayTextSelected,
                    !isSelected && isToday && s.dayTextToday,
                  ]}>
                    {parseInt(dateStr.split('-')[2], 10)}
                  </Text>
                </View>
                {/* Dot row */}
                <View style={s.dotRow}>
                  {dots.slice(0, 3).map((dot, di) => (
                    <View
                      key={`${dot.key}-${di}`}
                      style={[s.dot, { backgroundColor: isSelected ? '#FFFFFF' : dot.color }]}
                    />
                  ))}
                </View>
              </TouchableOpacity>
            );
          })}
        </View>
      ))}
    </View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const CELL_SIZE = 44;

const s = StyleSheet.create({
  wrap: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#EBEBEB',
    marginHorizontal: 16,
    paddingVertical: 12,
    paddingHorizontal: 8,
  },
  nav: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
    paddingHorizontal: 4,
  },
  navBtn: { padding: 6 },
  navArrow: { fontSize: 24, fontFamily: 'Inter_400Regular', color: '#111111', lineHeight: 26 },
  monthLabel: { fontSize: 16, fontWeight: '700', fontFamily: 'Lora_700Bold', color: '#101828' },

  dayHeaders: { flexDirection: 'row', marginBottom: 4 },
  dayHeader: {
    flex: 1,
    textAlign: 'center',
    fontSize: 11,
    fontWeight: '600', fontFamily: 'Inter_600SemiBold',
    color: '#AAAAAA',
    paddingBottom: 4,
  },

  row: { flexDirection: 'row' },
  cell: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 3,
    minHeight: CELL_SIZE,
  },
  dayCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  todayCircle: { backgroundColor: '#F5F5F5' },
  dayText: { fontSize: 14, fontWeight: '500', fontFamily: 'Inter_500Medium', color: '#111111' },
  dayTextSelected: { color: '#FFFFFF', fontWeight: '700', fontFamily: 'Inter_700Bold' },
  dayTextToday: { fontWeight: '700', fontFamily: 'Inter_700Bold', color: '#111111' },

  dotRow: { flexDirection: 'row', gap: 2, marginTop: 2, height: 6, alignItems: 'center' },
  dot: { width: 5, height: 5, borderRadius: 3 },
});
