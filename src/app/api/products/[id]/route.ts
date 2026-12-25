import { NextResponse } from 'next/server';
import { updateProduct, updateProductLifecycle, getProductById } from '@/lib/product-store';
import { restAccess } from '@/lib/api-auth';
import { hiddenProductId } from '@/lib/personal';

// A product the caller may not see answers exactly like one that doesn't exist (FLX-152).
const notFound = () => NextResponse.json({ error: 'Product not found' }, { status: 404 });

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const access = restAccess(req);
    if (access instanceof Response) return access;
    const { id } = await params;
    const item = await getProductById(id);
    if (!item || item.id === (await hiddenProductId(access))) return notFound();
    return NextResponse.json(item, { status: 200 });
  } catch (error: unknown) {
    const errMsg = error instanceof Error ? error.message : String(error);
    return NextResponse.json({ error: errMsg }, { status: 500 });
  }
}

export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const body = await req.json();
    const access = restAccess(req, body?.apiKey);
    if (access instanceof Response) return access;
    if (id === (await hiddenProductId(access))) return notFound();
    const { name, description } = body;

    if (name === undefined && description === undefined) {
      return NextResponse.json({ error: 'Provide name and/or description' }, { status: 400 });
    }

    const updated = await updateProduct(id, { name, description });
    return NextResponse.json(updated, { status: 200 });
  } catch (error: unknown) {
    const errMsg = error instanceof Error ? error.message : String(error);
    return NextResponse.json({ error: errMsg }, { status: 400 });
  }
}

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const access = restAccess(req);
    if (access instanceof Response) return access;
    const { id } = await params;
    if (id === (await hiddenProductId(access))) return notFound();
    const archived = await updateProductLifecycle(id, 'Archived');
    return NextResponse.json({ success: true, message: 'Product archived successfully', product: archived }, { status: 200 });
  } catch (error: unknown) {
    const errMsg = error instanceof Error ? error.message : String(error);
    return NextResponse.json({ error: errMsg }, { status: 400 });
  }
}
