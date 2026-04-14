import { NextResponse } from 'next/server'

const API_KEY = process.env.FLICKR_API_KEY!
const USER_ID = '29454428@N08'

export async function GET() {
  try {
    const url = `https://api.flickr.com/services/rest?method=flickr.tags.getListUser&api_key=${API_KEY}&user_id=${USER_ID}&format=json&nojsoncallback=1`
    const res = await fetch(url, { next: { revalidate: 3600 } })
    const data = await res.json()
    const tags = (data.who?.tags?.tag ?? [])
      .map((t: any) => ({ raw: t.raw || t._content, clean: t._content }))
      .slice(0, 200) // top 200 tags
    return NextResponse.json({ tags })
  } catch (e) {
    return NextResponse.json({ error: 'Failed to fetch tags' }, { status: 500 })
  }
}

