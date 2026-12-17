// 지도: 지금은 키가 필요 없는 OpenStreetMap 타일. 출시 전에 타일 제공처(또는 네이버 지도)로 바꾼다
import { Camera, GeoJSONSource, Layer, Map } from '@maplibre/maplibre-react-native';
import type { StyleSpecification } from '@maplibre/maplibre-react-native';
import { View } from 'react-native';
import { bounds, LatLng } from '../lib/geo';

const STYLE = {
  version: 8,
  sources: { osm: { type: 'raster', tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'], tileSize: 256, attribution: '© OpenStreetMap contributors' } },
  layers: [{ id: 'osm', type: 'raster', source: 'osm', paint: { 'raster-saturation': -0.6, 'raster-brightness-max': 0.75 } }],
} as unknown as StyleSpecification;

const line = (p: LatLng[]): GeoJSON.Feature => ({ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: p.map(([a, b]) => [b, a]) } });
const pt = (p: LatLng): GeoJSON.Feature => ({ type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: [p[1], p[0]] } });

export function CourseMap({ path, trail, me, height = 260, follow = false }: { path: LatLng[]; trail?: LatLng[]; me?: LatLng | null; height?: number; follow?: boolean }) {
  const b = bounds(path);
  return (
    <View style={{ height, borderRadius: 14, overflow: 'hidden', borderWidth: 2, borderColor: '#000' }}>
      <Map style={{ flex: 1 }} mapStyle={STYLE} logo={false} attribution compass={false}>
        {follow && me ? <Camera center={[me[1], me[0]]} zoom={16} duration={600} /> : <Camera initialViewState={{ bounds: b, padding: { top: 30, right: 30, bottom: 30, left: 30 } }} />}
        <GeoJSONSource id="course" data={line(path)}>
          <Layer id="course-casing" type="line" style={{ lineColor: '#07050F', lineWidth: 8, lineJoin: 'round', lineCap: 'round' }} />
          <Layer id="course-line" type="line" style={{ lineColor: '#FB923C', lineWidth: 5, lineJoin: 'round', lineCap: 'round' }} />
        </GeoJSONSource>
        <GeoJSONSource id="start" data={pt(path[0])}>
          <Layer id="start-dot" type="circle" style={{ circleRadius: 8, circleColor: '#4ADE80', circleStrokeColor: '#07050F', circleStrokeWidth: 3 }} />
        </GeoJSONSource>
        {trail && trail.length > 1 ? (
          <GeoJSONSource id="trail" data={line(trail)}>
            <Layer id="trail-line" type="line" style={{ lineColor: '#4ADE80', lineWidth: 4, lineJoin: 'round' }} />
          </GeoJSONSource>
        ) : null}
        {me ? (
          <GeoJSONSource id="me" data={pt(me)}>
            <Layer id="me-dot" type="circle" style={{ circleRadius: 8, circleColor: '#FACC15', circleStrokeColor: '#07050F', circleStrokeWidth: 3 }} />
          </GeoJSONSource>
        ) : null}
      </Map>
    </View>
  );
}
