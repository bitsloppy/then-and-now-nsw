import { NextResponse } from 'next/server'
import { fetchAlbums } from '@/lib/flickr'

export async function GET() {
  try {
    const albums = await fetchAlbums()
    const mapped = albums.map((a: any) => ({
      id: a.id,
      title: a.title?._content || 'Untitled',
      description: a.description?._content || '',
      photoCount: a.photos,
      thumbUrl: a.primary_photo_extras?.url_q || '',
    }))
    return NextResponse.json({ albums: mapped })
  } catch (e) {
    return NextResponse.json({ error: 'Failed to fetch albums' }, { status: 500 })
  }
}
