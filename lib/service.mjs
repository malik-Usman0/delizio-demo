import {
  initial,
  editCatalog,
  place,
  transition,
} from '../supabase/functions/_shared/menu.mjs';
export const live = !!process.env.NEXT_PUBLIC_SUPABASE_URL;
export const base = process.env.NEXT_PUBLIC_BASE_PATH || '';
export const image = (p) =>
  p?.startsWith('data:image/webp;base64,')
    ? p
    : base + '/' + (p || 'logo') + '.webp';
export function read(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem('delizio:' + key)) ?? fallback;
  } catch {
    return fallback;
  }
}
export function save(key, value) {
  localStorage.setItem('delizio:' + key, JSON.stringify(value));
}
let client, db;
async function supabase() {
  if (!client) {
    const { createClient } = await import('@supabase/supabase-js');
    client = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL,
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    );
  }
  return client;
}
export async function login(email, password) {
  const { error } = await (
    await supabase()
  ).auth.signInWithPassword({ email, password });
  if (error) throw Error('Comprueba el correo y la contraseña.');
}
export async function logout() {
  await (await supabase()).auth.signOut();
}
function localAction(s, action, input) {
  const { catalog, orders } = s;
  switch (action) {
    case 'menu':
      return { ...catalog, drafts: [] };
    case 'staff':
      return { catalog, orders, role: 'owner' };
    case 'edit':
      s.catalog = editCatalog(catalog, input);
      return s.catalog;
    case 'place': {
      const prev = orders.find((o) => o.key === input.key);
      if (prev) return prev;
      const o = place(catalog, input);
      orders.unshift(o);
      return o;
    }
    case 'transition': {
      const i = orders.findIndex((o) => o.ref === input.ref);
      orders[i] = transition(orders[i], input, 'owner', 'Demo');
      return orders[i];
    }
    case 'track':
      return orders.find((o) => o.token === input.token) || null;
    default:
      throw Error('Acción desconocida.');
  }
}
async function local(action, input) {
  if (!db)
    db = new Promise((resolve, reject) => {
      const r = indexedDB.open('delizio-demo', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('data');
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => {
        db = undefined;
        reject(Error('No se pudo abrir la demo.'));
      };
    });
  const connection = await db;
  return new Promise((resolve, reject) => {
    const write = ['place', 'transition', 'edit'].includes(action);
    const tx = connection.transaction('data', write ? 'readwrite' : 'readonly');
    const store = tx.objectStore('data');
    const req = store.get('state');
    let result, failure;
    req.onsuccess = () => {
      try {
        const s = req.result || { catalog: initial(true), orders: [] };
        result = localAction(s, action, input);
        if (write) store.put(s, 'state');
      } catch (e) {
        failure = e;
        tx.abort();
      }
    };
    tx.oncomplete = () => resolve(result);
    tx.onerror = tx.onabort = () =>
      reject(failure || Error('No se pudo guardar el cambio.'));
  });
}
export async function call(action, input = {}) {
  if (!live) return local(action, input);
  const { data, error } = await (
    await supabase()
  ).functions.invoke('restaurant', { body: { action, input } });
  if (error) {
    const body = await error.context?.json?.().catch(() => null);
    throw Error(body?.error || 'Sin conexión. Vuelve a intentarlo.');
  }
  return data;
}
