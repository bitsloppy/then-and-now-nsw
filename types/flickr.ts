export interface FlickrPhoto {
  id: string
  title: string
  description: string
  lat: number
  lng: number
  dateTaken: string
  decade: string
  thumbUrl: string
  mediumUrl: string
  largeUrl: string
  photographer: string
  tags: string[]
  albumIds: string[]
  flickrUrl: string
}

export interface FlickrAlbum {
  id: string
  title: string
  description: string
  photoCount: number
  thumbUrl: string
}
