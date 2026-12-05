export const stages = [
  'Recibido',
  'Aceptado',
  'En preparación',
  'Listo',
  'Entregado',
];
export const money = (c) =>
  new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR' }).format(
    c / 100,
  );
const option = (id, label, cents = 0) => ({ id, label, cents });
export const group = (id, name, required, options) => ({
  id,
  name,
  required,
  options,
});
const format = group('format', 'Formato', true, [
  option('doner', 'Doner'),
  option('rollo', 'Rollo'),
]);
const size = group('size', 'Tamaño', true, [
  option('normal', 'Normal'),
  option('xxl', 'XXL', 100),
]);
const meat = group('meat', 'Extra', false, [option('solo', 'Solo carne', 100)]);
const pollo = group('chicken', 'Principal', true, [
  option('wings', 'Alitas'),
  option('nuggets', 'Nuggets'),
]);
export function emptyItem() {
  return {
    id: crypto.randomUUID(),
    type: 'Individual',
    name: '',
    desc: '',
    photo: '',
    price: null,
    category: '',
    groups: [],
    available: true,
    hold: '',
    allergens: '',
  };
}
function deal(
  number,
  name,
  price,
  category,
  desc,
  photo,
  groups = [],
  hold = '',
) {
  return {
    id: 'of' + number,
    type: 'Oferta',
    number,
    name,
    price,
    category,
    desc,
    photo,
    groups,
    available: true,
    hold,
    revision: 1,
  };
}
export function initial(demo) {
  const products = [
    deal(
      1,
      'Doner o Rollo',
      700,
      'Kebab',
      'Con patatas y refresco. Normal o XXL.',
      'kebab',
      [format, size, meat],
    ),
    deal(
      2,
      'Box con refresco',
      600,
      'Box',
      'Box individual acompañado de un refresco.',
      'box',
    ),
    deal(
      8,
      'Alitas o Nuggets',
      650,
      'Pollo',
      'Con patatas y refresco.',
      'nuggets',
      [pollo],
    ),
    deal(
      12,
      'Hamburguesa normal',
      700,
      'Hamburguesas',
      'Con patatas y refresco.',
      'burger',
    ),
    deal(
      3,
      'Tres Doner o Rollo',
      1750,
      'Kebab',
      '3 unidades de 25 cm, patatas y refresco de 2 L.',
      'trio',
      [],
      'Selección de los tres principales pendiente de confirmar.',
    ),
    deal(
      7,
      'Pizza mediana',
      1000,
      'Pizzas',
      'Pizza mediana, patatas y refresco.',
      'pizza',
      [],
      'Sabores pendientes de confirmar.',
    ),
  ];
  const drafts = ['Cuatro Carnes', 'Pepperoni Pizza'].map((name, i) => ({
    ...emptyItem(),
    id: 'pizza' + i,
    name,
    category: 'Pizzas',
    photo: 'pizza',
  }));
  if (demo)
    products.push({
      ...emptyItem(),
      id: 'sample',
      name: 'Pizza de ejemplo',
      desc: 'Artículo de prueba con precio ficticio.',
      category: 'Pizzas',
      price: 600,
      photo: 'pizza',
      revision: 1,
      sample: true,
    });
  return {
    products,
    drafts,
    open: !!demo,
    tables: demo ? ['01', '02', '03', '04', '05', '06'] : [],
    version: 1,
  };
}
function check(ok, msg) {
  if (!ok) throw Error(msg);
}
function validPrice(v) {
  return Number.isSafeInteger(v) && v >= 0 && v <= 100000;
}
export function validate(p) {
  check(
    p.name?.trim() &&
      p.category?.trim() &&
      ['Individual', 'Oferta'].includes(p.type),
    'Completa nombre, categoría y tipo.',
  );
  check(
    validPrice(p.price) && p.price > 0,
    'Introduce un precio de venta válido.',
  );
  check(
    Array.isArray(p.groups) &&
      p.groups.length <= 30 &&
      new Set(p.groups.map((g) => g.id)).size === p.groups.length,
    'Revisa los grupos.',
  );
  for (const g of p.groups) {
    check(
      g.id &&
        g.name?.trim() &&
        g.options?.length &&
        new Set(g.options.map((o) => o.id)).size === g.options.length,
      'Cada grupo necesita nombre y opciones distintas.',
    );
    for (const o of g.options)
      check(
        o.id && o.label?.trim() && validPrice(o.cents),
        'Revisa el nombre y el suplemento de cada opción.',
      );
  }
}
export function enabled(c, o) {
  if (o.soldOut) return false;
  if (!o.link) return true;
  const item = c.products.find(
    (p) => p.id === o.link && p.type === 'Individual',
  );
  return !!item?.available && !item.hold;
}
export function sellable(c, p) {
  return (
    p.available &&
    !p.hold &&
    p.groups.every((g) => !g.required || g.options.some((o) => enabled(c, o)))
  );
}
export function quote(c, row) {
  const p = c.products.find((x) => x.id === row.id);
  check(
    p && sellable(c, p),
    (p?.name || row.name || 'Producto') + ' no disponible.',
  );
  const { qty, picks } = row;
  check(
    Number.isInteger(qty) && qty >= 1 && qty <= 50,
    'Cantidad permitida de 1 a 50.',
  );
  check(
    picks &&
      typeof picks === 'object' &&
      !Array.isArray(picks) &&
      Object.keys(picks).every((k) => p.groups.some((g) => k === g.id)),
    'Revisa las opciones.',
  );
  let unit = p.price;
  const choices = [];
  for (const g of p.groups) {
    const selected = picks[g.id];
    if (!selected) {
      check(!g.required, 'Selecciona ' + g.name + '.');
      continue;
    }
    const o = g.options.find((o) => o.id === selected);
    check(o && enabled(c, o), 'Revisa ' + g.name + '.');
    unit += o.cents;
    choices.push({ group: g.name, label: o.label, cents: o.cents });
  }
  return {
    id: p.id,
    name: p.name,
    desc: p.desc,
    number: p.number || null,
    qty,
    picks,
    choices,
    unit,
    revision: p.revision,
    total: unit * qty,
  };
}
export function place(c, input) {
  check(c.open, 'Los pedidos están en pausa.');
  check(
    Array.isArray(input.lines) &&
      input.lines.length > 0 &&
      input.lines.length <= 60,
    'Revisa los artículos.',
  );
  check(['mesa', 'recogida'].includes(input.mode), 'Elige un modo de entrega.');
  const mesa = input.mode === 'mesa';
  const alias = String(input.alias || '')
    .trim()
    .slice(0, 50);
  check(
    mesa ? c.tables.includes(input.table) : alias,
    mesa ? 'Elige una mesa activa.' : 'Escribe un nombre para recoger.',
  );
  const lines = input.lines.map((row) => {
    const q = quote(c, row);
    check(
      q.unit === row.unit && q.revision === row.revision,
      q.name + ' ha cambiado. Edítalo en la cesta.',
    );
    return q;
  });
  const at = new Date().toISOString();
  return {
    key: input.key,
    token: crypto.randomUUID(),
    ref: 'D-' + crypto.randomUUID().slice(0, 8).toUpperCase(),
    lines,
    total: lines.reduce((s, l) => s + l.total, 0),
    at,
    mode: input.mode,
    table: mesa ? input.table : '',
    alias: mesa ? '' : alias,
    note: String(input.note || '').slice(0, 200),
    paid: false,
    status: stages[0],
    events: [{ at, status: stages[0] }],
  };
}
export function editCatalog(current, cmd) {
  check(
    current.version === cmd.version,
    'La carta ha cambiado. Reabre el editor para revisar los cambios.',
  );
  const c = structuredClone(current);
  const next = ++c.version;
  const index = c.products.findIndex((x) => x.id === cmd.id);
  const currentItem = c.products[index];
  switch (cmd.action) {
    case 'publish':
    case 'draft': {
      const p = structuredClone(cmd.product);
      check(p.id && p.name?.trim(), 'Escribe un nombre.');
      c.drafts = c.drafts.filter((d) => d.id !== p.id);
      if (cmd.action === 'draft') {
        c.drafts.push(p);
        break;
      }
      validate(p);
      p.revision = next;
      const prev = c.products.findIndex((d) => d.id === p.id);
      if (prev < 0) c.products.push(p);
      else c.products[prev] = p;
      break;
    }
    case 'archive':
      check(currentItem, 'No se encuentra el producto.');
      check(
        !c.products.some((p) =>
          p.groups.some((g) => g.options.some((o) => o.link === cmd.id)),
        ),
        'Retira primero el producto de las ofertas vinculadas.',
      );
      c.products.splice(index, 1);
      if (!c.drafts.some((d) => d.id === cmd.id)) c.drafts.push(currentItem);
      break;
    case 'availability':
      currentItem.available = !currentItem.available;
      currentItem.revision = next;
      break;
    case 'top':
      c.products.splice(index, 1);
      c.products.unshift(currentItem);
      break;
    case 'open':
      c.open = !c.open;
      break;
    case 'table': {
      const t = cmd.code.trim();
      check(/^[A-Za-z0-9-]{1,16}$/.test(t), 'Usa letras, números o guiones.');
      if (cmd.retire) c.tables = c.tables.filter((i) => i !== t);
      else {
        check(!c.tables.includes(t), 'Esta mesa ya existe.');
        c.tables.push(t);
      }
      break;
    }
    default:
      throw Error('Acción desconocida.');
  }
  return c;
}
export function transition(o, cmd, role, actor) {
  check(
    o && o.status === cmd.expected,
    'El pedido ha cambiado. Actualiza la cola.',
  );
  check(!['Entregado', 'Cancelado'].includes(o.status), 'Pedido cerrado.');
  const cancel = cmd.action === 'cancel';
  check(cancel || cmd.action === 'advance', 'Acción desconocida.');
  const kitchen = !cancel && ['Aceptado', 'En preparación'].includes(o.status);
  check(
    role === 'owner' || role === (kitchen ? 'kitchen' : 'counter'),
    'Sin permiso.',
  );
  const reason = cancel
    ? String(cmd.reason || '')
        .trim()
        .slice(0, 200)
    : '';
  check(!cancel || reason, 'Indica un motivo.');
  const status = cancel ? 'Cancelado' : stages[stages.indexOf(o.status) + 1];
  return {
    ...o,
    status,
    paid: status === 'Entregado',
    events: o.events.concat({
      at: new Date().toISOString(),
      actor,
      status,
      reason,
    }),
  };
}
