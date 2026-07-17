import { useMemo, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';

type Props = {
  startDate: string | null;
  endDate: string | null;
  onRangeChange: (start: string, end: string | null) => void;
};

const DAYS = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];
const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

function todayISO() { return new Date().toISOString().split('T')[0]; }

function toYMD(year: number, month: number, day: number): string {
  return `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function buildGrid(year: number, month: number): (string | null)[][] {
  const firstDay = new Date(year, month, 1).getDay();
  const startOffset = (firstDay + 6) % 7;
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells: (string | null)[] = Array(startOffset).fill(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(toYMD(year, month, d));
  while (cells.length % 7 !== 0) cells.push(null);
  const rows: (string | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) rows.push(cells.slice(i, i + 7));
  return rows;
}

function fmtShort(d: string): string {
  return new Date(d + 'T00:00:00').toLocaleDateString('en-GB', {
    day: 'numeric', month: 'short', year: 'numeric',
  });
}

export default function DateRangePicker({ startDate, endDate, onRangeChange }: Props) {
  const today = todayISO();
  const [year, setYear] = useState(() => {
    const d = startDate ?? today;
    return parseInt(d.split('-')[0], 10);
  });
  const [month, setMonth] = useState(() => {
    const d = startDate ?? today;
    return parseInt(d.split('-')[1], 10) - 1;
  });

  function prevMonth() {
    if (month === 0) { setMonth(11); setYear(y => y - 1); } else setMonth(m => m - 1);
  }
  function nextMonth() {
    if (month === 11) { setMonth(0); setYear(y => y + 1); } else setMonth(m => m + 1);
  }

  function handleDayPress(date: string) {
    if (!startDate || endDate) {
      // No selection or already complete — start fresh
      onRangeChange(date, null);
    } else if (date < startDate) {
      // Tapped before start — restart with new start
      onRangeChange(date, null);
    } else {
      // Tapped same day or after — complete the range
      onRangeChange(startDate, date);
    }
  }

  const grid = useMemo(() => buildGrid(year, month), [year, month]);

  const hint = !startDate
    ? 'Tap a day to select start'
    : !endDate
    ? 'Now tap end date (or same day for one day)'
    : startDate === endDate
    ? fmtShort(startDate) + ' · single day'
    : `${fmtShort(startDate)}  →  ${fmtShort(endDate)}`;

  return (
    <View style={s.wrap}>
      {/* Month navigation */}
      <View style={s.nav}>
        <TouchableOpacity onPress={prevMonth} hitSlop={12} style={s.navBtn}>
          <Text style={s.navArrow}>‹</Text>
        </TouchableOpacity>
        <Text style={s.monthLabel}>{MONTHS[month]} {year}</Text>
        <TouchableOpacity onPress={nextMonth} hitSlop={12} style={s.navBtn}>
          <Text style={s.navArrow}>›</Text>
        </TouchableOpacity>
      </View>

      {/* Day headers */}
      <View style={s.dayHeaders}>
        {DAYS.map(d => <Text key={d} style={s.dayHeader}>{d}</Text>)}
      </View>

      {/* Grid */}
      {grid.map((row, ri) => (
        <View key={ri} style={s.row}>
          {row.map((dateStr, ci) => {
            if (!dateStr) return <View key={ci} style={s.cell} />;

            const isStart = dateStr === startDate;
            const isEnd = dateStr === endDate;
            const inRange = !!(startDate && endDate && dateStr > startDate && dateStr < endDate);
            const isPast = dateStr < today;

            return (
              <TouchableOpacity
                key={ci}
                style={s.cell}
                onPress={() => !isPast && handleDayPress(dateStr)}
                activeOpacity={isPast ? 1 : 0.7}>

                {/* Range highlight strip */}
                {isStart && !!endDate && <View style={[s.strip, s.stripRight]} />}
                {isEnd && !!startDate && <View style={[s.strip, s.stripLeft]} />}
                {inRange && <View style={[s.strip, s.stripFull]} />}

                <View style={[
                  s.circle,
                  (isStart || isEnd) && s.circleSelected,
                ]}>
                  <Text style={[
                    s.dayText,
                    (isStart || isEnd) && s.dayTextSelected,
                    isPast && s.dayTextPast,
                  ]}>
                    {parseInt(dateStr.split('-')[2], 10)}
                  </Text>
                </View>
              </TouchableOpacity>
            );
          })}
        </View>
      ))}

      {/* Date summary */}
      <View style={s.summary}>
        <Text style={[s.summaryText, !startDate && s.summaryHint]}>{hint}</Text>
        {startDate && endDate && (
          <TouchableOpacity onPress={() => onRangeChange('', null)} hitSlop={8}>
            <Text style={s.clearText}>Clear</Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
}

const CELL = 44;

const s = StyleSheet.create({
  wrap: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#EBEBEB',
    paddingVertical: 12,
    paddingHorizontal: 6,
    marginBottom: 14,
  },
  nav: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 6,
    marginBottom: 12,
  },
  navBtn: { padding: 6 },
  navArrow: { fontSize: 24, fontFamily: 'Inter_400Regular', color: '#111111', lineHeight: 26 },
  monthLabel: { fontSize: 15, fontWeight: '700', fontFamily: 'Lora_700Bold', color: '#101828' },

  dayHeaders: { flexDirection: 'row', marginBottom: 4 },
  dayHeader: {
    flex: 1, textAlign: 'center', fontSize: 11,
    fontWeight: '600', fontFamily: 'Inter_600SemiBold', color: '#AAAAAA', paddingBottom: 4,
  },

  row: { flexDirection: 'row' },
  cell: { flex: 1, alignItems: 'center', paddingVertical: 3, minHeight: CELL },

  strip: { position: 'absolute', top: 5, bottom: 5, backgroundColor: '#F0F0F0' },
  stripRight: { left: '50%', right: 0 },
  stripLeft: { left: 0, right: '50%' },
  stripFull: { left: 0, right: 0 },

  circle: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  circleSelected: { backgroundColor: '#111111' },

  dayText: { fontSize: 14, fontWeight: '500', fontFamily: 'Inter_500Medium', color: '#111111' },
  dayTextSelected: { color: '#FFFFFF', fontWeight: '700', fontFamily: 'Inter_700Bold' },
  dayTextPast: { color: '#CCCCCC' },

  summary: {
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F0F0F0',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    paddingHorizontal: 6,
  },
  summaryText: { fontSize: 13, fontWeight: '600', fontFamily: 'Inter_600SemiBold', color: '#111111', textAlign: 'center' },
  summaryHint: { color: '#AAAAAA', fontWeight: '400', fontFamily: 'Inter_400Regular' },
  clearText: { fontSize: 12, fontFamily: 'Inter_400Regular', color: '#999999', textDecorationLine: 'underline' },
});
