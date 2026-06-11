import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import MapView, { Marker, Polyline, PROVIDER_DEFAULT } from 'react-native-maps';
import { useRouter } from 'expo-router';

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

type LatLng = { latitude: number; longitude: number };
type Props = { professionals: MappedProfessional[] };

const API_KEY = process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY!;

function decodePolyline(encoded: string): LatLng[] {
  const points: LatLng[] = [];
  let index = 0, lat = 0, lng = 0;
  while (index < encoded.length) {
    let result = 0, shift = 0, b: number;
    do { b = encoded.charCodeAt(index++) - 63; result |= (b & 0x1f) << shift; shift += 5; } while (b >= 0x20);
    lat += result & 1 ? ~(result >> 1) : result >> 1;
    result = 0; shift = 0;
    do { b = encoded.charCodeAt(index++) - 63; result |= (b & 0x1f) << shift; shift += 5; } while (b >= 0x20);
    lng += result & 1 ? ~(result >> 1) : result >> 1;
    points.push({ latitude: lat / 1e5, longitude: lng / 1e5 });
  }
  return points;
}

function fitRegion(professionals: MappedProfessional[]) {
  if (professionals.length === 0) {
    return { latitude: 51.0, longitude: 5.0, latitudeDelta: 3, longitudeDelta: 3 };
  }
  const lats = professionals.map(p => p.coordinate.latitude);
  const lngs = professionals.map(p => p.coordinate.longitude);
  const minLat = Math.min(...lats), maxLat = Math.max(...lats);
  const minLng = Math.min(...lngs), maxLng = Math.max(...lngs);
  return {
    latitude: (minLat + maxLat) / 2,
    longitude: (minLng + maxLng) / 2,
    latitudeDelta: Math.max((maxLat - minLat) * 1.4, 0.05),
    longitudeDelta: Math.max((maxLng - minLng) * 1.4, 0.05),
  };
}

async function fetchRoute(points: LatLng[]): Promise<LatLng[]> {
  const origin = `${points[0].latitude},${points[0].longitude}`;
  const destination = `${points[points.length - 1].latitude},${points[points.length - 1].longitude}`;
  const mid = points.slice(1, -1).map(p => `via:${p.latitude},${p.longitude}`).join('|');
  const url =
    `https://maps.googleapis.com/maps/api/directions/json` +
    `?origin=${origin}&destination=${destination}` +
    `${mid ? `&waypoints=${mid}` : ''}` +
    `&key=${API_KEY}`;
  const res = await fetch(url);
  const data = await res.json();
  if (data.routes?.[0]?.overview_polyline?.points) {
    return decodePolyline(data.routes[0].overview_polyline.points);
  }
  // Fall back to straight lines if Directions API fails
  return points;
}

export default function ProfessionalMap({ professionals }: Props) {
  const router = useRouter();
  const mapRef = useRef<MapView>(null);
  const [routes, setRoutes] = useState<Record<number, LatLng[]>>({});
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const routeBased = professionals.filter(p => p.routePoints && p.routePoints.length >= 2);
    setRoutes({});
    routeBased.forEach(p => {
      fetchRoute(p.routePoints!).then(coords => {
        setRoutes(prev => ({ ...prev, [p.id]: coords }));
      });
    });
  }, [professionals]);

  useEffect(() => {
    if (ready && mapRef.current && professionals.length > 0) {
      mapRef.current.fitToCoordinates(
        professionals.map(p => p.coordinate),
        { edgePadding: { top: 60, right: 40, bottom: 60, left: 40 }, animated: true }
      );
    }
  }, [ready, professionals]);

  return (
    <View style={s.container}>
      <MapView
        ref={mapRef}
        style={StyleSheet.absoluteFillObject}
        provider={PROVIDER_DEFAULT}
        initialRegion={fitRegion(professionals)}
        onMapReady={() => setReady(true)}
        showsUserLocation
        showsCompass={false}
      >
        {professionals.map(p => (
          <Marker
            key={p.id}
            coordinate={p.coordinate}
            title={p.name}
            description={p.role}
            pinColor={p.routePoints ? '#208AEF' : '#111111'}
            onCalloutPress={() => router.push(`/professional/${p.id}` as any)}
          />
        ))}

        {Object.entries(routes).map(([id, coords]) => (
          <Polyline
            key={id}
            coordinates={coords}
            strokeColor="#208AEF"
            strokeWidth={3}
            lineDashPattern={[0]}
          />
        ))}
      </MapView>

      {Object.keys(routes).length < professionals.filter(p => p.routePoints?.length).length && (
        <View style={s.loadingOverlay} pointerEvents="none">
          <ActivityIndicator color="#208AEF" />
        </View>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  container: { flex: 1 },
  loadingOverlay: {
    position: 'absolute',
    top: 16,
    alignSelf: 'center',
    backgroundColor: 'rgba(255,255,255,0.9)',
    borderRadius: 20,
    padding: 8,
  },
});
