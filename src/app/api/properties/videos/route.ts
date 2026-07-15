import { createClient } from '@/lib/supabase/server';
import { NextRequest, NextResponse } from 'next/server';

const BUCKET = 'property-videos';
const ALLOWED_EXTS = ['mp4', 'webm', 'mov', 'avi', 'wmv'];

export async function POST(req: NextRequest) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { data: profile } = await supabase.from('users').select('role, company_id').eq('id', user.id).single();
  if (!['administrator', 'sales_manager'].includes(profile?.role ?? '')) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const formData = await req.formData();
  const file = formData.get('file') as File | null;
  const propertyId = formData.get('propertyId') as string | null;

  if (!file || !propertyId) {
    return NextResponse.json({ error: 'file and propertyId required' }, { status: 400 });
  }

  const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
  if (!ALLOWED_EXTS.includes(ext)) {
    return NextResponse.json({ error: 'Only MP4, WebM, MOV, AVI, WMV allowed' }, { status: 400 });
  }

  const fileName = `${profile!.company_id}/${propertyId}/${Date.now()}.${ext}`;
  const arrayBuffer = await file.arrayBuffer();

  const { error: uploadError } = await supabase.storage
    .from(BUCKET)
    .upload(fileName, arrayBuffer, { contentType: file.type, upsert: false });

  if (uploadError) return NextResponse.json({ error: uploadError.message }, { status: 500 });

  const { data: { publicUrl } } = supabase.storage.from(BUCKET).getPublicUrl(fileName);

  const { data: property } = await supabase.from('properties').select('videos').eq('id', propertyId).single();
  const current: string[] = property?.videos ?? [];

  const { error: updateError } = await supabase
    .from('properties')
    .update({ videos: [...current, publicUrl] })
    .eq('id', propertyId);

  if (updateError) return NextResponse.json({ error: updateError.message }, { status: 500 });

  return NextResponse.json({ url: publicUrl });
}

export async function DELETE(req: NextRequest) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { data: profile } = await supabase.from('users').select('role').eq('id', user.id).single();
  if (!['administrator', 'sales_manager'].includes(profile?.role ?? '')) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const { propertyId, url } = await req.json();
  if (!propertyId || !url) return NextResponse.json({ error: 'propertyId and url required' }, { status: 400 });

  const { data: property } = await supabase.from('properties').select('videos').eq('id', propertyId).single();
  const filtered = (property?.videos ?? []).filter((u: string) => u !== url);

  const { error } = await supabase.from('properties').update({ videos: filtered }).eq('id', propertyId);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const path = url.split(`/${BUCKET}/`)[1];
  if (path) await supabase.storage.from(BUCKET).remove([path]);

  return NextResponse.json({ success: true });
}
