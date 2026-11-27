import { useEffect, useState } from 'react';
import {
  AdvancedMarker,
  APIProvider,
  InfoWindow,
  Map as GoogleMap,
  MapMouseEvent,
  Pin,
  useAdvancedMarkerRef,
  useMap,
} from '@vis.gl/react-google-maps';
import { MapPin } from 'lucide-react';
import { ComplaintRecord, Language } from '../types';

export interface PickedMapLocation {
  lat: number;
  lng: number;
  label?: string;
}

interface ComplaintsMapProps {
  apiKey: string;
  complaints: ComplaintRecord[];
  language?: Language;
  selectedId?: string | null;
  pickedLocation?: PickedMapLocation | null;
  onSelectComplaint?: (id: string) => void;
  onTrackComplaint?: (id: string) => void;
  onMapPickLocation?: (coords: { lat: number; lng: number }) => void;
  heightClass?: string;
}

const DEFAULT_INDIA_CENTER = { lat: 15.3173, lng: 75.7139 };

function pinPalette(status: ComplaintRecord['status']) {
  if (status === 'Resolved') {
    return { background: '#15803D', borderColor: '#14532D', glyphColor: '#FFFFFF' };
  }
  if (status === 'In Progress') {
    return { background: '#D97706', borderColor: '#92400E', glyphColor: '#FFFFFF' };
  }
  return { background: '#1D4ED8', borderColor: '#1E3A8A', glyphColor: '#FFFFFF' };
}

function ComplaintPinMarker({
  complaint,
  isSelected,
  onSelect,
  onClose,
  onTrack,
}: {
  complaint: ComplaintRecord;
  isSelected: boolean;
  onSelect: () => void;
  onClose: () => void;
  onTrack?: (id: string) => void;
}) {
  const [markerRef, marker] = useAdvancedMarkerRef();
  const colors = pinPalette(complaint.status);

  if (typeof complaint.lat !== 'number' || typeof complaint.lng !== 'number') {
    return null;
  }

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={{ lat: complaint.lat, lng: complaint.lng }}
        title={`${complaint.id} · ${complaint.location}`}
        onClick={onSelect}
      >
        <Pin
          background={colors.background}
          borderColor={colors.borderColor}
          glyphColor={colors.glyphColor}
          scale={isSelected ? 1.2 : 1.0}
        />
      </AdvancedMarker>
      {isSelected && marker && (
        <InfoWindow anchor={marker} maxWidth={270} onCloseClick={onClose}>
          <div className="p-1 text-slate-900 space-y-1.5">
            <div className="text-xs font-mono-tabular font-bold text-blue-700">
              {complaint.id} · {complaint.status}
            </div>
            <div className="text-sm font-bold leading-snug">{complaint.location}</div>
            <div className="text-xs font-medium text-violet-700">{complaint.category}</div>
            <p className="text-xs text-slate-600 leading-relaxed">{complaint.description}</p>
            {onTrack && (
              <button
                type="button"
                onClick={() => onTrack(complaint.id)}
                className="mt-1 inline-flex items-center px-2.5 py-1 rounded-md bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold cursor-pointer"
              >
                Track {complaint.id}
              </button>
            )}
          </div>
        </InfoWindow>
      )}
    </>
  );
}

function PickedLocationMarker({
  pickedLocation,
}: {
  pickedLocation: PickedMapLocation;
}) {
  const [markerRef, marker] = useAdvancedMarkerRef();
  const [open, setOpen] = useState(true);

  useEffect(() => {
    setOpen(true);
  }, [pickedLocation.lat, pickedLocation.lng, pickedLocation.label]);

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={{ lat: pickedLocation.lat, lng: pickedLocation.lng }}
        title={pickedLocation.label || 'Your selected location'}
        onClick={() => setOpen((v) => !v)}
      >
        <Pin
          background="#7C3AED"
          borderColor="#4C1D95"
          glyphColor="#FFFFFF"
          scale={1.25}
        />
      </AdvancedMarker>
      {open && marker && (
        <InfoWindow anchor={marker} maxWidth={240} onCloseClick={() => setOpen(false)}>
          <div className="p-1 text-slate-900 space-y-0.5">
            <div className="text-xs font-bold text-violet-700">Selected Location</div>
            <div className="text-xs text-slate-700 leading-snug">
              {pickedLocation.label ||
                `${pickedLocation.lat.toFixed(5)}, ${pickedLocation.lng.toFixed(5)}`}
            </div>
          </div>
        </InfoWindow>
      )}
    </>
  );
}

function MapCameraController({
  complaints,
  selectedId,
  pickedLocation,
}: {
  complaints: ComplaintRecord[];
  selectedId?: string | null;
  pickedLocation?: PickedMapLocation | null;
}) {
  const map = useMap();

  useEffect(() => {
    if (!map) return;

    if (pickedLocation) {
      map.panTo({ lat: pickedLocation.lat, lng: pickedLocation.lng });
      map.setZoom(14);
      return;
    }

    if (selectedId) {
      const target = complaints.find(
        (c) => c.id === selectedId && typeof c.lat === 'number' && typeof c.lng === 'number',
      );
      if (target && typeof target.lat === 'number' && typeof target.lng === 'number') {
        map.panTo({ lat: target.lat, lng: target.lng });
        map.setZoom(14);
        return;
      }
    }

    const withCoords = complaints.filter(
      (c) => typeof c.lat === 'number' && typeof c.lng === 'number',
    );
    if (withCoords.length === 1) {
      map.panTo({ lat: withCoords[0].lat!, lng: withCoords[0].lng! });
      map.setZoom(14);
    } else if (withCoords.length > 1) {
      let north = -90;
      let south = 90;
      let east = -180;
      let west = 180;
      for (const item of withCoords) {
        const lat = item.lat!;
        const lng = item.lng!;
        if (lat > north) north = lat;
        if (lat < south) south = lat;
        if (lng > east) east = lng;
        if (lng < west) west = lng;
      }
      map.fitBounds({ north, south, east, west }, 48);
    }
  }, [map, complaints, selectedId, pickedLocation?.lat, pickedLocation?.lng]);

  return null;
}

export function ComplaintsMap({
  apiKey,
  complaints,
  language = 'en',
  selectedId = null,
  pickedLocation = null,
  onSelectComplaint,
  onTrackComplaint,
  onMapPickLocation,
  heightClass = 'h-[360px] sm:h-[420px]',
}: ComplaintsMapProps) {
  const [internalSelected, setInternalSelected] = useState<string | null>(selectedId);

  useEffect(() => {
    setInternalSelected(selectedId);
  }, [selectedId]);

  const geolocated = complaints.filter(
    (c) => typeof c.lat === 'number' && typeof c.lng === 'number',
  );

  if (!apiKey) {
    return (
      <div
        className={`w-full ${heightClass} rounded-2xl border border-slate-200 bg-slate-50 flex flex-col items-center justify-center text-center p-6 text-slate-600`}
      >
        <MapPin className="w-7 h-7 text-blue-700 mb-2" />
        <p className="text-sm font-semibold text-slate-800">Google Maps view unavailable</p>
        <p className="mt-1 text-xs text-slate-500 max-w-sm">
          Connect a Google Maps API key to see live complaint pins on the map.
        </p>
      </div>
    );
  }

  const initialCenter = pickedLocation
    ? { lat: pickedLocation.lat, lng: pickedLocation.lng }
    : geolocated.length > 0
      ? { lat: geolocated[0].lat!, lng: geolocated[0].lng! }
      : DEFAULT_INDIA_CENTER;

  const handleMapClick = (event: MapMouseEvent) => {
    if (!onMapPickLocation) return;
    const latLng = event.detail.latLng;
    if (latLng && typeof latLng.lat === 'number' && typeof latLng.lng === 'number') {
      setInternalSelected(null);
      onMapPickLocation({ lat: latLng.lat, lng: latLng.lng });
    }
  };

  return (
    <div
      className={`w-full ${heightClass} rounded-2xl overflow-hidden border border-slate-200 bg-slate-100`}
    >
      <APIProvider apiKey={apiKey} libraries={['marker']} language={language} region="IN">
        <GoogleMap
          mapId="DEMO_MAP_ID"
          internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
          defaultCenter={initialCenter}
          defaultZoom={pickedLocation || geolocated.length === 1 ? 14 : 6}
          gestureHandling="greedy"
          onClick={handleMapClick}
          style={{ width: '100%', height: '100%' }}
        >
          <MapCameraController
            complaints={geolocated}
            selectedId={internalSelected}
            pickedLocation={pickedLocation}
          />
          {pickedLocation && <PickedLocationMarker pickedLocation={pickedLocation} />}
          {geolocated.map((item) => (
            <ComplaintPinMarker
              key={item.id}
              complaint={item}
              isSelected={internalSelected === item.id}
              onSelect={() => {
                setInternalSelected(item.id);
                onSelectComplaint?.(item.id);
              }}
              onClose={() => setInternalSelected(null)}
              onTrack={onTrackComplaint}
            />
          ))}
        </GoogleMap>
      </APIProvider>
    </div>
  );
}
