import React, { useEffect, useRef } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import WebView from 'react-native-webview';

export interface MapPoint {
  lat: number;
  lng: number;
}

interface Props {
  riderLocation?: MapPoint | null;
  pickupLocation?: MapPoint | null;   // customer / pickup
  merchantLocation?: MapPoint | null; // kandy shop / drop-off
  style?: object;
}

const TOKEN = process.env.EXPO_PUBLIC_MAPBOX_TOKEN ?? '';

function buildHtml(token: string): string {
  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<link href="https://api.mapbox.com/mapbox-gl-js/v3.3.0/mapbox-gl.css" rel="stylesheet" />
<script src="https://api.mapbox.com/mapbox-gl-js/v3.3.0/mapbox-gl.js"></script>
<style>
  * { margin: 0; padding: 0; box-sizing: border-box; }
  html, body, #map { width: 100%; height: 100%; }

  /* ── Rider: pulsing blue dot ── */
  .rider-wrap { display: flex; flex-direction: column; align-items: center; gap: 4px; }
  .rider-dot {
    width: 20px; height: 20px;
    background: #005CE6; border: 3px solid #fff; border-radius: 50%;
    box-shadow: 0 0 0 rgba(0,92,230,0.6);
    animation: pulse 1.6s infinite;
  }
  @keyframes pulse {
    0%   { box-shadow: 0 0 0 0 rgba(0,92,230,0.5); }
    70%  { box-shadow: 0 0 0 14px rgba(0,92,230,0); }
    100% { box-shadow: 0 0 0 0 rgba(0,92,230,0); }
  }
  .rider-label {
    background: #005CE6; color: #fff;
    font-size: 10px; font-weight: 700;
    padding: 2px 7px; border-radius: 8px;
    white-space: nowrap;
    box-shadow: 0 1px 4px rgba(0,0,0,0.25);
  }

  /* ── Pickup (customer) marker ── */
  .pickup-wrap { display: flex; flex-direction: column; align-items: center; gap: 4px; }
  .pickup-pin {
    width: 34px; height: 34px; background: #00875A;
    border: 3px solid #fff; border-radius: 50%;
    display: flex; align-items: center; justify-content: center;
    font-size: 16px; box-shadow: 0 3px 8px rgba(0,0,0,0.3);
    animation: appear 0.4s cubic-bezier(0.34,1.56,0.64,1);
  }
  .pickup-label {
    background: #00875A; color: #fff;
    font-size: 10px; font-weight: 700;
    padding: 2px 7px; border-radius: 8px;
    white-space: nowrap;
    box-shadow: 0 1px 4px rgba(0,0,0,0.2);
  }

  /* ── Merchant (drop-off) marker ── */
  .merchant-wrap { display: flex; flex-direction: column; align-items: center; gap: 4px; }
  .merchant-pin {
    width: 34px; height: 34px; background: #F59E0B;
    border: 3px solid #fff; border-radius: 50%;
    display: flex; align-items: center; justify-content: center;
    font-size: 16px; box-shadow: 0 3px 8px rgba(0,0,0,0.3);
    animation: appear 0.4s cubic-bezier(0.34,1.56,0.64,1);
  }
  .merchant-label {
    background: #F59E0B; color: #fff;
    font-size: 10px; font-weight: 700;
    padding: 2px 7px; border-radius: 8px;
    white-space: nowrap;
    box-shadow: 0 1px 4px rgba(0,0,0,0.2);
  }

  @keyframes appear {
    from { transform: scale(0) translateY(20px); opacity: 0; }
    to   { transform: scale(1) translateY(0);    opacity: 1; }
  }
</style>
</head>
<body>
<div id="map"></div>
<script>
mapboxgl.accessToken = '${token}';

const map = new mapboxgl.Map({
  container: 'map',
  style: 'mapbox://styles/mapbox/streets-v12',
  center: [3.3792, 6.5244],
  zoom: 13,
  attributionControl: false,
});
map.addControl(new mapboxgl.AttributionControl({ compact: true }));

let riderMarker = null, pickupMarker = null, merchantMarker = null;

// Smooth animated marker movement
function animateTo(marker, targetLng, targetLat, durationMs) {
  const startPos = marker.getLngLat();
  const startLng = startPos.lng, startLat = startPos.lat;
  const dLng = targetLng - startLng, dLat = targetLat - startLat;
  const start = performance.now();

  function step(now) {
    const t = Math.min((now - start) / durationMs, 1);
    const ease = t < 0.5 ? 2*t*t : -1+(4-2*t)*t; // easeInOut
    marker.setLngLat([startLng + dLng * ease, startLat + dLat * ease]);
    if (t < 1) requestAnimationFrame(step);
    else updateRoute();
  }
  requestAnimationFrame(step);
}

function makeEl(wrapClass, pinClass, pinEmoji, labelClass, labelText) {
  const wrap = document.createElement('div');
  wrap.className = wrapClass;
  const pin = document.createElement('div');
  pin.className = pinClass;
  if (pinEmoji) pin.textContent = pinEmoji;
  const lbl = document.createElement('div');
  lbl.className = labelClass;
  lbl.textContent = labelText;
  wrap.appendChild(pin);
  wrap.appendChild(lbl);
  return wrap;
}

function updateRoute() {
  const coords = [];
  if (riderMarker)   coords.push(riderMarker.getLngLat().toArray());
  if (pickupMarker)  coords.push(pickupMarker.getLngLat().toArray());
  if (merchantMarker) coords.push(merchantMarker.getLngLat().toArray());

  if (map.getSource('route')) {
    map.getSource('route').setData({
      type: 'Feature',
      geometry: { type: 'LineString', coordinates: coords },
    });
  } else if (map.isStyleLoaded() && coords.length >= 2) {
    map.addSource('route', {
      type: 'geojson',
      data: { type: 'Feature', geometry: { type: 'LineString', coordinates: coords } },
    });
    map.addLayer({
      id: 'route', type: 'line', source: 'route',
      layout: { 'line-join': 'round', 'line-cap': 'round' },
      paint: { 'line-color': '#005CE6', 'line-width': 3.5, 'line-dasharray': [2, 1.8] },
    });
  }

  if (coords.length >= 2) {
    const bounds = coords.reduce(
      (b, c) => b.extend(c),
      new mapboxgl.LngLatBounds(coords[0], coords[0])
    );
    map.fitBounds(bounds, { padding: 90, maxZoom: 15, duration: 900 });
  } else if (coords.length === 1) {
    map.flyTo({ center: coords[0], zoom: 14, duration: 700 });
  }
}

window.addEventListener('message', (e) => {
  try {
    const msg = JSON.parse(e.data);

    // ── Rider ──
    if (msg.rider) {
      const [lng, lat] = [msg.rider.lng, msg.rider.lat];
      if (!riderMarker) {
        riderMarker = new mapboxgl.Marker({
          element: makeEl('rider-wrap', 'rider-dot', null, 'rider-label', 'YOU'),
          anchor: 'bottom',
        }).setLngLat([lng, lat]).addTo(map);
        updateRoute();
      } else {
        animateTo(riderMarker, lng, lat, 900);
      }
    }

    // ── Pickup / customer ──
    if (msg.pickup) {
      const [lng, lat] = [msg.pickup.lng, msg.pickup.lat];
      if (!pickupMarker) {
        pickupMarker = new mapboxgl.Marker({
          element: makeEl('pickup-wrap', 'pickup-pin', '📦', 'pickup-label', 'PICKUP'),
          anchor: 'bottom',
        }).setLngLat([lng, lat]).addTo(map);
        updateRoute();
      } else {
        animateTo(pickupMarker, lng, lat, 600);
      }
    } else if (msg.pickup === null && pickupMarker) {
      pickupMarker.remove(); pickupMarker = null; updateRoute();
    }

    // ── Merchant / drop-off ──
    if (msg.merchant) {
      const [lng, lat] = [msg.merchant.lng, msg.merchant.lat];
      if (!merchantMarker) {
        merchantMarker = new mapboxgl.Marker({
          element: makeEl('merchant-wrap', 'merchant-pin', '🏪', 'merchant-label', 'DROP-OFF'),
          anchor: 'bottom',
        }).setLngLat([lng, lat]).addTo(map);
        updateRoute();
      } else {
        animateTo(merchantMarker, lng, lat, 600);
      }
    } else if (msg.merchant === null && merchantMarker) {
      merchantMarker.remove(); merchantMarker = null; updateRoute();
    }
  } catch (_) {}
});

map.on('load', () => {
  if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage('ready');
});
</script>
</body>
</html>`;
}

export default function MapboxMap({ riderLocation, pickupLocation, merchantLocation, style }: Props) {
  const webRef = useRef<WebView>(null);

  const sendLocations = () => {
    if (!webRef.current) return;
    const msg = JSON.stringify({
      rider:    riderLocation    ?? null,
      pickup:   pickupLocation   ?? null,
      merchant: merchantLocation ?? null,
    });
    webRef.current.injectJavaScript(`
      window.dispatchEvent(new MessageEvent('message', { data: ${JSON.stringify(msg)} }));
      true;
    `);
  };

  useEffect(() => {
    const t = setTimeout(sendLocations, 300);
    return () => clearTimeout(t);
  }, [riderLocation?.lat, riderLocation?.lng, pickupLocation?.lat, pickupLocation?.lng, merchantLocation?.lat, merchantLocation?.lng]);

  if (Platform.OS === 'web') {
    return <View style={[styles.container, style]} />;
  }

  return (
    <WebView
      ref={webRef}
      style={[styles.container, style]}
      source={{ html: buildHtml(TOKEN) }}
      onMessage={(e) => { if (e.nativeEvent.data === 'ready') sendLocations(); }}
      javaScriptEnabled
      domStorageEnabled
      originWhitelist={['*']}
      scrollEnabled={false}
    />
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#EDF3FF' },
});
