const API_KEY = process.env.FLICKR_API_KEY!
const USER_ID = '29454428@N08'
const BASE = 'https://api.flickr.com/services/rest'

function flickrUrl(method: string, params: Record<string, string>) {
  const p = new URLSearchParams({
    method,
    api_key: API_KEY,
    user_id: USER_ID,
    format: 'json',
    nojsoncallback: '1',
    ...params,
  })
  return `${BASE}?${p}`
}

export async function fetchGeotaggedPhotos(page = 1, perPage = 250) {
  const url = flickrUrl('flickr.photos.search', {
    user_id: USER_ID,
    has_geo: '1',
    extras: 'geo,date_taken,description,tags,url_q,url_c,url_l,owner_name',
    per_page: String(perPage),
    page: String(page),
  })
  const res = await fetch(url, { next: { revalidate: 3600 } })
  const data = await res.json()
  return data.photos
}

export async function fetchAlbums() {
  const url = flickrUrl('flickr.photosets.getList', {
    per_page: '500',
    primary_photo_extras: 'url_q',
  })
  const res = await fetch(url, { next: { revalidate: 3600 } })
  const data = await res.json()
  return data.photosets?.photoset ?? []
}

export async function fetchAlbumPhotos(albumId: string) {
  const url = flickrUrl('flickr.photosets.getPhotos', {
    photoset_id: albumId,
    extras: 'geo,date_taken,description,tags,url_q,url_c,url_l,owner_name',
    per_page: '500',
  })
  const res = await fetch(url, { next: { revalidate: 3600 } })
  const data = await res.json()
  return data.photoset?.photo ?? []
}

export function toDecade(dateTaken: string): string {
  if (!dateTaken) return 'Unknown'
  const year = parseInt(dateTaken.substring(0, 4))
  if (isNaN(year) || year < 1850) return 'Unknown'
  return `${Math.floor(year / 10) * 10}s`
}

export function buildPhotoUrl(
  farm: string, server: string, id: string, secret: string, size: string
) {
  return `https://farm${farm}.staticflickr.com/${server}/${id}_${secret}_${size}.jpg`
}
