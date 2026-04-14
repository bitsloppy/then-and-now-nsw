'use client'

import { useEffect, useState, useCallback, useRef } from 'react'
import Map, { Source, Layer, Marker, Popup } from 'react-map-gl'
import 'mapbox-gl/dist/mapbox-gl.css'
import type { FlickrPhoto, FlickrAlbum } from '@/types/flickr'

const MAPBOX_TOKEN = process.env.NEXT_PUBLIC_MAPBOX_TOKEN!

// Cluster layer styles
const clusterLayer: any = {
  id: 'clusters',
  type: 'circle',
  source: 'photos',
  filter: ['has', 'point_count'],
  paint: {
    'circle-color': ['step', ['get', 'point_count'], '#1a1a1a', 10, '#333', 50, '#555'],
    'circle-radius': ['step', ['get', 'point_count'], 18, 10, 26, 50, 34],
    'circle-opacity': 0.85,
  },
}

const clusterCountLayer: any = {
  id: 'cluster-count',
  type: 'symbol',
  source: 'photos',
  filter: ['has', 'point_count'],
  layout: {
    'text-field': '{point_count_abbreviated}',
    'text-size': 12,
    'text-font': ['DIN Offc Pro Medium', 'Arial Unicode MS Bold'],
  },
  paint: { 'text-color': '#fff' },
}

const unclusteredLayer: any = {
  id: 'unclustered-point',
  type: 'circle',
  source: 'photos',
  filter: ['!', ['has', 'point_count']],
  paint: {
    'circle-color': '#1a1a1a',
    'circle-radius': 7,
    'circle-stroke-width': 2,
    'circle-stroke-color': '#fff',
    'circle-opacity': 0.9,
  },
}

export default function MapPage() {
  const mapRef = useRef<any>(null)
  const [photos, setPhotos] = useState<FlickrPhoto[]>([])
  const [albums, setAlbums] = useState<FlickrAlbum[]>([])
  const [tags, setTags] = useState<{ raw: string; clean: string }[]>([])
  const [loading, setLoading] = useState(true)
  const [popup, setPopup] = useState<FlickrPhoto | null>(null)

  // Filter state
  const [selectedDecade, setSelectedDecade] = useState<string | null>(null)
  const [selectedAlbum, setSelectedAlbum] = useState<string | null>(null)
  const [selectedTag, setSelectedTag] = useState<string | null>(null)
  const [filterPanel, setFilterPanel] = useState<'decades' | 'albums' | 'tags' | null>(null)

  useEffect(() => {
    Promise.all([
      fetch('/api/photos').then(r => r.json()),
      fetch('/api/albums').then(r => r.json()),
      fetch('/api/tags').then(r => r.json()),
    ]).then(([p, a, t]) => {
      setPhotos(p.photos ?? [])
      setAlbums(a.albums ?? [])
      setTags(t.tags ?? [])
      setLoading(false)
    })
  }, [])

  // Compute derived data
  const decades = [...new Set(photos.map(p => p.decade))].filter(d => d !== 'Unknown').sort()

  const filtered = photos.filter(p => {
    if (selectedDecade && p.decade !== selectedDecade) return false
    if (selectedTag && !p.tags.includes(selectedTag)) return false
    // Album filtering would require fetching album membership — handled server-side in v2
    return true
  })

  const geojson = {
    type: 'FeatureCollection' as const,
    features: filtered.map(p => ({
      type: 'Feature' as const,
      properties: { id: p.id, title: p.title, decade: p.decade },
      geometry: { type: 'Point' as const, coordinates: [p.lng, p.lat] },
    })),
  }

  const handleMapClick = useCallback((e: any) => {
    const features = e.features
    if (!features?.length) return
    const f = features[0]
    if (f.layer.id === 'clusters') {
      const clusterId = f.properties.cluster_id
      mapRef.current?.getMap().getSource('photos').getClusterExpansionZoom(clusterId, (err: any, zoom: number) => {
        if (err) return
        mapRef.current?.flyTo({ center: f.geometry.coordinates, zoom })
      })
    } else if (f.layer.id === 'unclustered-point') {
      const photo = filtered.find(p => p.id === f.properties.id)
      if (photo) setPopup(photo)
    }
  }, [filtered])

  const activeFilters = [selectedDecade, selectedTag].filter(Boolean)

  return (
    <div style={{ height: '100vh', width: '100vw', position: 'relative', fontFamily: 'system-ui, sans-serif' }}>
      {/* Top bar */}
      <div style={{
        position: 'absolute', top: 0, left: 0, right: 0, zIndex: 10,
        background: 'rgba(255,255,255,0.97)', borderBottom: '1px solid #e5e5e5',
        display: 'flex', alignItems: 'center', padding: '0 16px', height: 52,
        gap: 16,
      }}>
        <div style={{ fontFamily: 'Georgia, serif', fontSize: 18, letterSpacing: '-0.3px', whiteSpace: 'nowrap' }}>
          Then<span style={{ fontStyle: 'italic', color: '#888' }}>&</span>Now NSW
        </div>
        <div style={{ height: 20, width: 1, background: '#e5e5e5' }} />
        {/* Filter buttons */}
        {(['decades', 'albums', 'tags'] as const).map(panel => (
          <button key={panel} onClick={() => setFilterPanel(filterPanel === panel ? null : panel)}
            style={{
              padding: '4px 12px', borderRadius: 20, border: '1px solid',
              borderColor: filterPanel === panel ? '#1a1a1a' : '#ddd',
              background: filterPanel === panel ? '#1a1a1a' : 'white',
              color: filterPanel === panel ? 'white' : '#333',
              fontSize: 13, cursor: 'pointer', fontFamily: 'inherit',
            }}>
            {panel.charAt(0).toUpperCase() + panel.slice(1)}
            {panel === 'decades' && selectedDecade ? ` · ${selectedDecade}` : ''}
            {panel === 'tags' && selectedTag ? ` · ${selectedTag}` : ''}
          </button>
        ))}
        {activeFilters.length > 0 && (
          <button onClick={() => { setSelectedDecade(null); setSelectedTag(null); setSelectedAlbum(null) }}
            style={{ fontSize: 12, color: '#888', background: 'none', border: 'none', cursor: 'pointer' }}>
            Clear filters
          </button>
        )}
        <div style={{ marginLeft: 'auto', fontSize: 13, color: '#888' }}>
          {loading ? 'Loading…' : `${filtered.length} photos`}
        </div>
      </div>

      {/* Filter dropdown panel */}
      {filterPanel && (
        <div style={{
          position: 'absolute', top: 60, left: 120, zIndex: 20,
          background: 'white', border: '1px solid #e5e5e5', borderRadius: 10,
          boxShadow: '0 4px 20px rgba(0,0,0,0.1)', padding: 12,
          maxHeight: 340, overflowY: 'auto', minWidth: 220,
        }}>
          {filterPanel === 'decades' && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {decades.map(d => (
                <button key={d} onClick={() => { setSelectedDecade(selectedDecade === d ? null : d); setFilterPanel(null) }}
                  style={{
                    padding: '5px 12px', borderRadius: 16, border: '1px solid',
                    borderColor: selectedDecade === d ? '#1a1a1a' : '#ddd',
                    background: selectedDecade === d ? '#1a1a1a' : 'white',
                    color: selectedDecade === d ? 'white' : '#333',
                    fontSize: 13, cursor: 'pointer',
                  }}>{d}</button>
              ))}
            </div>
          )}
          {filterPanel === 'albums' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {albums.slice(0, 40).map(a => (
                <button key={a.id} onClick={() => { setSelectedAlbum(a.id); setFilterPanel(null) }}
                  style={{
                    display: 'flex', alignItems: 'center', gap: 8, padding: '6px 8px',
                    borderRadius: 6, border: 'none', background: selectedAlbum === a.id ? '#f5f5f5' : 'white',
                    cursor: 'pointer', textAlign: 'left', fontSize: 13,
                  }}>
                  {a.thumbUrl && <img src={a.thumbUrl} style={{ width: 32, height: 32, borderRadius: 4, objectFit: 'cover' }} alt="" />}
                  <div>
                    <div style={{ fontWeight: 500, fontSize: 13 }}>{a.title}</div>
                    <div style={{ fontSize: 11, color: '#888' }}>{a.photoCount} photos</div>
                  </div>
                </button>
              ))}
            </div>
          )}
          {filterPanel === 'tags' && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
              {tags.slice(0, 100).map(t => (
                <button key={t.raw} onClick={() => { setSelectedTag(selectedTag === t.raw ? null : t.raw); setFilterPanel(null) }}
                  style={{
                    padding: '3px 10px', borderRadius: 14, border: '1px solid',
                    borderColor: selectedTag === t.raw ? '#1a1a1a' : '#ddd',
                    background: selectedTag === t.raw ? '#1a1a1a' : 'white',
                    color: selectedTag === t.raw ? 'white' : '#333',
                    fontSize: 12, cursor: 'pointer',
                  }}>{t.clean}</button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Map */}
      <Map
        ref={mapRef}
        mapboxApiAccessToken={MAPBOX_TOKEN}
        initialViewState={{ longitude: 151.05, latitude: -33.87, zoom: 10 }}
        style={{ width: '100%', height: '100%' }}
        mapStyle="mapbox://styles/mapbox/light-v11"
        interactiveLayerIds={['clusters', 'unclustered-point']}
        onClick={handleMapClick}
      >
        <Source id="photos" type="geojson" data={geojson} cluster clusterMaxZoom={14} clusterRadius={50}>
          <Layer {...clusterLayer} />
          <Layer {...clusterCountLayer} />
          <Layer {...unclusteredLayer} />
        </Source>

        {popup && (
          <Popup longitude={popup.lng} latitude={popup.lat} onClose={() => setPopup(null)}
            closeButton anchor="bottom" maxWidth="300px">
            <div style={{ fontFamily: 'system-ui, sans-serif', padding: 4 }}>
              {popup.largeUrl && (
                <img src={popup.mediumUrl || popup.thumbUrl} alt={popup.title}
                  style={{ width: '100%', borderRadius: 6, marginBottom: 8, display: 'block' }} />
              )}
              <div style={{ fontWeight: 600, fontSize: 14, marginBottom: 2 }}>{popup.title}</div>
              <div style={{ fontSize: 12, color: '#888', marginBottom: 4 }}>
                {popup.dateTaken?.substring(0, 4)} · {popup.photographer}
              </div>
              {popup.description && (
                <div style={{ fontSize: 12, color: '#555', marginBottom: 8, lineHeight: 1.4 }}>
                  {popup.description.substring(0, 180)}{popup.description.length > 180 ? '…' : ''}
                </div>
              )}
              <a href={popup.flickrUrl} target="_blank" rel="noopener noreferrer"
                style={{ fontSize: 12, color: '#0063DC', textDecoration: 'none' }}>
                View on Flickr →
              </a>
            </div>
          </Popup>
        )}
      </Map>
    </div>
  )
}