import { createClient } from 'npm:@supabase/supabase-js@2.120.0';
import { corsHeaders } from 'npm:@supabase/supabase-js@2.120.0/cors';
import { initial, place, transition, editCatalog } from '../_shared/menu.mjs';

const db = createClient(
  Deno.env.get('SUPABASE_URL')!,
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
  { auth: { persistSession: false } },
);
const headers = { ...corsHeaders, 'Cache-Control': 'no-store' };
const uuid =
  /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
function checked(result) {
  if (result.error)
    throw Error(
      'No se pudo guardar o consultar el cambio. Vuelve a cargar la carta.',
    );
  return result.data;
}
function receipt(row, staff = false) {
  const { status, paid, events } = row;
  return {
    ...row.receipt,
    status,
    paid,
    ...(staff
      ? { events }
      : {
          token: row.tracking,
          events: events.map(({ at, status }) => ({ at, status })),
        }),
  };
}
async function catalogue() {
  const existing = checked(
    await db.from('delizio_menu').select('catalog').eq('id', 1).maybeSingle(),
  );
  if (existing) return existing.catalog;
  checked(
    await db
      .from('delizio_menu')
      .upsert(
        { id: 1, version: 1, catalog: initial(false) },
        { ignoreDuplicates: true },
      ),
  );
  return checked(
    await db.from('delizio_menu').select('catalog').eq('id', 1).single(),
  ).catalog;
}
async function run(req) {
  const { action, input } = await req.json();
  const orders = () => db.from('delizio_orders');
  if (action === 'menu') return { ...(await catalogue()), drafts: [] };
  if (action === 'track') {
    if (!uuid.test(input.token)) throw Error('Enlace inválido.');
    const row = checked(
      await orders().select().eq('tracking', input.token).maybeSingle(),
    );
    return row ? receipt(row) : null;
  }
  if (action === 'place') {
    if (!uuid.test(input.key)) throw Error('Identificador de pedido inválido.');
    const old = checked(
      await orders().select().eq('attempt', input.key).maybeSingle(),
    );
    if (old) return receipt(old);
    const c = await catalogue();
    const document = place(c, input);
    const saved = checked(
      await db.rpc('delizio_place', { expected: c.version, document }).single(),
    );
    return receipt(saved);
  }
  const bearer = req.headers.get('authorization')?.replace(/^Bearer /i, '');
  if (!bearer) throw Error('Inicia sesión en Equipo.');
  const {
    data: { user },
  } = await db.auth.getUser(bearer);
  if (!user) throw Error('Inicia sesión en Equipo.');
  const staff = checked(
    await db
      .from('delizio_staff')
      .select('role')
      .eq('id', user.id)
      .maybeSingle(),
  );
  if (!staff) throw Error('Esta cuenta no tiene acceso al equipo.');
  const { role } = staff;
  if (action === 'staff') {
    const c = await catalogue();
    const rows = checked(
      await orders()
        .select()
        .order('created_at', { ascending: false })
        .limit(1000),
    );
    return {
      catalog: role === 'owner' ? c : { ...c, drafts: [] },
      role,
      orders: rows.map((row) => receipt(row, true)),
    };
  }
  if (action === 'edit' && role === 'owner') {
    const c = await catalogue();
    const next = editCatalog(c, input);
    checked(
      await db
        .from('delizio_menu')
        .update({
          version: next.version,
          catalog: next,
          changed_by: user.id,
          updated_at: new Date().toISOString(),
        })
        .eq('id', 1)
        .eq('version', c.version)
        .select('id')
        .single(),
    );
    return next;
  }
  if (action === 'transition') {
    const row = checked(await orders().select().eq('ref', input.ref).single());
    const next = transition(receipt(row, true), input, role, user.id);
    const updated = checked(
      await orders()
        .update({ status: next.status, paid: next.paid, events: next.events })
        .eq('ref', row.ref)
        .eq('status', input.expected)
        .select()
        .single(),
    );
    return receipt(updated, true);
  }
  throw Error('Sin permiso.');
}
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers });
  if (req.method !== 'POST')
    return new Response(null, { status: 405, headers });
  try {
    return Response.json(await run(req), { headers });
  } catch (e) {
    return Response.json(
      { error: e instanceof TypeError ? 'Datos incorrectos.' : e.message },
      { status: 400, headers },
    );
  }
});
