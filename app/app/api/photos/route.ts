import { NextRequest, NextResponse } from 'next/server'
import { fetchGeotaggedPhotos, toDecade } from '@/lib/flickr'
import { FlickrPhoto } from '@/types/flickr'

export async function GET(req: NextRequest) {
  try {
    // Fetch up to 3 pages to get a solid initial dataset
    const [p1, p2, p3] = await Promise.all([
      fetchGeotaggedPhotos(1),
      fetchGeotaggedPhotos(2),
      fetchGeotaggedPhotos(3),
    ])

    const raw = [...(p1.photo ?? []), ...(p2.photo ?? []), ...(p3.photo ?? [])]

    const photos: FlickrPhoto[] = raw
      .filter((p: any) => p.latitude && parseFloat(p.latitude) !== 0)
      .map((p: any) => ({
        id: p.id,
        title: p.title || 'Untitled',
        description: p.description?._content || '',
        lat: parseFloat(p.latitude),
        lng: parseFloat(p.longitude),
        dateTaken: p.datetaken || '',
        decade: toDecade(p.datetaken),
        thumbUrl: p.url_q || '',
        mediumUrl: p.url_c || '',
        largeUrl: p.url_l || '',
        photographer: p.ownername || 'State Library of NSW',
        tags: p.tags ? p.tags.split(' ').filter(Boolean) : [],
        albumIds: [],
        flickrUrl: `https://www.flickr.com/photos/statelibraryofnsw/${p.id}`,
      }))

    return NextResponse.json({ photos, total: photos.length })
  } catch (e) {
    return NextResponse.json({ error: 'Failed to fetch photos' }, { status: 500 })
  }
}
