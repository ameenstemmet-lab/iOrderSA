import { NextRequest, NextResponse } from 'next/server'
import { mkdirSync, writeFileSync } from 'fs'
import path from 'path'
import { MOCK_MODE } from '@/lib/mock/enabled'
import { mockUpdateMenuItem } from '@/lib/mock/repo'

// MOCK_MODE only: writes the uploaded file to public/mock-uploads/ so the
// resulting URL is a normal static path any device on the network can load —
// a blob: URL created in the browser is scoped to that one tab and wouldn't
// be visible from another page or device. The real-Supabase path uploads
// directly to Storage from the browser instead (see ItemEditor.tsx).
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!MOCK_MODE) {
    return NextResponse.json({ error: 'Not available outside preview mode' }, { status: 404 })
  }
  const { id } = await params
  const formData = await req.formData()
  const file = formData.get('file')
  if (!(file instanceof File)) {
    return NextResponse.json({ error: 'No file provided' }, { status: 400 })
  }

  const uploadsDir = path.join(process.cwd(), 'public', 'mock-uploads')
  mkdirSync(uploadsDir, { recursive: true })

  const ext = path.extname(file.name) || '.jpg'
  const filename = `${id}-${Date.now()}${ext}`
  const bytes = Buffer.from(await file.arrayBuffer())
  writeFileSync(path.join(uploadsDir, filename), bytes)

  const imageUrl = `/mock-uploads/${filename}`
  mockUpdateMenuItem(id, { image_url: imageUrl })

  return NextResponse.json({ imageUrl })
}
