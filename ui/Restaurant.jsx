'use client';
import { useState, useEffect, useRef } from 'react';
import {
  ShoppingBag,
  Store,
  ChefHat,
  Utensils,
  ChevronDown,
  Plus,
  ArrowRight,
  TicketPercent,
  Search,
  Trash2,
  CheckCircle,
  ClipboardList,
} from 'lucide-react';
import {
  money,
  sellable,
  quote,
  stages,
} from '../supabase/functions/_shared/menu.mjs';
import { call, live, image, read, save } from '../lib/service.mjs';
import { Modal, Qty, Ticket, destination } from './parts';
import Builder from './Builder';
import Staff from './Staff';

const defaultCart = {
  lines: [],
  mode: 'recogida',
  table: '',
  alias: '',
  note: '',
};
const keyFor = (l) => JSON.stringify([l.id, l.revision, l.choices]);
export default function Restaurant() {
  const [menu, setMenu] = useState(null),
    [cart, setCart] = useState(defaultCart);
  const [staff, setStaff] = useState(false),
    [modal, dialog] = useState(null),
    [message, msg] = useState(''),
    [err, error] = useState('');
  const [section, tab] = useState('Oferta'),
    [search, find] = useState(''),
    [category, filter] = useState('');
  const [token, setToken] = useState(''),
    [order, setOrder] = useState(null);
  const [busy, setBusy] = useState(false);
  const submitting = useRef(false);
  function change(patch) {
    const updated = { ...cart, ...patch, key: crypto.randomUUID() };
    save('cart', updated);
    setCart(updated);
  }
  function open(kind, data = {}) {
    error('');
    dialog({ kind, ...data });
  }
  function close() {
    if (!submitting.current) {
      error('');
      dialog(null);
    }
  }
  useEffect(() => {
    let alive = true;
    async function start() {
      try {
        const c = await call('menu');
        if (!alive) return;
        let saved = read('cart', defaultCart);
        const url = new URL(location.href),
          code = url.searchParams.get('mesa');
        if (code !== null) {
          if (!c.tables.includes(code)) {
            saved = { ...saved, table: '', mode: 'recogida' };
            msg(
              'El código de mesa ya no está activo. Elige cómo recibir tu pedido.',
            );
          } else if (saved.mode === 'mesa' && code !== saved.table)
            open('switch', { code });
          else saved = { ...saved, table: code, mode: 'mesa' };
          url.searchParams.delete('mesa');
          history.replaceState(null, '', url);
        }
        save('cart', saved);
        setCart(saved);
        setMenu(c);
        const link = url.hash.startsWith('#pedido=') ? url.hash.slice(8) : '';
        setToken(link || read('tracking', ''));
        if (link) open('track');
      } catch (e) {
        msg(e.message);
      }
    }
    start();
    return () => {
      alive = false;
    };
  }, []);
  useEffect(() => {
    if (!menu) return;
    let alive = true;
    async function refresh() {
      try {
        const next = await call('menu');
        if (alive)
          setMenu((old) => (old.version === next.version ? old : next));
        if (token) {
          const receipt = await call('track', { token });
          if (alive) setOrder(receipt || false);
        }
      } catch (e) {
        if (alive) msg(e.message);
      }
    }
    refresh();
    const id = setInterval(refresh, 5000);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, [token, staff, !!menu]);
  const total = cart.lines.reduce((n, l) => n + l.total, 0),
    count = cart.lines.reduce((n, l) => n + l.qty, 0);
  function add(line, index) {
    const lines = cart.lines.filter((_, i) => i !== index);
    const match = lines.findIndex(
      (l) => keyFor(l) === keyFor(line) && l.qty + line.qty <= 50,
    );
    if (match >= 0) {
      const qty = lines[match].qty + line.qty;
      lines[match] = { ...line, qty, total: qty * line.unit };
    } else lines.splice(index ?? lines.length, 0, line);
    change({ lines });
    if (index !== undefined) open('basket');
    else close();
  }
  async function submit(e) {
    e.preventDefault();
    if (submitting.current) return;
    submitting.current = true;
    setBusy(true);
    try {
      const o = await call('place', cart);
      save('tracking', o.token);
      setToken(o.token);
      setOrder(o);
      change({ lines: [], alias: '', note: '' });
      open('track');
    } catch (ex) {
      error(ex.message);
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }
  function modePicker() {
    return (
      <label>
        ¿Cómo quieres tu pedido?
        <select
          value={cart.mode === 'mesa' ? cart.table : ''}
          onChange={(e) =>
            change({
              mode: e.target.value ? 'mesa' : 'recogida',
              table: e.target.value,
            })
          }
        >
          <option value="">Para recoger</option>
          {menu.tables.map((t) => (
            <option key={t} value={t}>
              Mesa {t}
            </option>
          ))}
        </select>
      </label>
    );
  }
  function basket() {
    if (!count)
      return (
        <div className="empty">
          <ShoppingBag size={36} strokeWidth={1.4} />
          <b>Tu cesta está vacía</b>
          <p>Añade un plato o una oferta para empezar.</p>
        </div>
      );
    return (
      <>
        <div className="cartlist">
          {cart.lines.map((l, i) => {
            const p = menu.products.find((p) => p.id === l.id);
            let stale = false;
            try {
              const q = quote(menu, l);
              stale = q.revision !== l.revision || q.unit !== l.unit;
            } catch {
              stale = true;
            }
            return (
              <div className="cartline" key={i}>
                <div className="pair">
                  <b>{l.name}</b>
                  <b>{money(l.total)}</b>
                </div>
                <small>{l.choices.map((o) => o.label).join(' · ')}</small>
                {stale && (
                  <small className="danger">
                    Ha cambiado. Edita o elimina este artículo.
                  </small>
                )}
                <div className="pair">
                  <Qty
                    n={l.qty}
                    set={(qty) =>
                      change({
                        lines: cart.lines.map((r, j) =>
                          i === j ? { ...l, qty, total: qty * l.unit } : r,
                        ),
                      })
                    }
                  />
                  {p && sellable(menu, p) && (
                    <button
                      className="textbtn"
                      onClick={() => open('build', { p, index: i })}
                    >
                      Editar
                    </button>
                  )}
                  <button
                    className="icon"
                    aria-label={'Eliminar ' + l.name}
                    onClick={() =>
                      change({ lines: cart.lines.filter((_, j) => j !== i) })
                    }
                  >
                    <Trash2 size={17} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
        <div className="sum pair">
          <b>Total</b>
          <strong>{money(total)}</strong>
        </div>
        <button
          className="primary full"
          disabled={!menu.open}
          onClick={() => open('checkout')}
        >
          Revisar pedido <ArrowRight size={17} />
        </button>
      </>
    );
  }
  if (!menu)
    return (
      <main className="wrap">
        <p role="status">{message || 'Cargando carta…'}</p>
        {message && (
          <button onClick={() => location.reload()}>Reintentar</button>
        )}
      </main>
    );
  const sectionItems = menu.products.filter((p) => p.type === section),
    categories = [...new Set(sectionItems.map((p) => p.category))];
  const visible = sectionItems.filter(
    (p) =>
      (!category || p.category === category) &&
      [p.name, p.desc, p.category, 'Oferta ' + (p.number || '')]
        .join(' ')
        .toLowerCase()
        .includes(search.toLowerCase()),
  );
  const serviceName =
    cart.mode === 'mesa' ? 'Mesa ' + cart.table : 'Para recoger';
  return (
    <>
      <header className="mast">
        <div className="wrap mastinner">
          <button
            aria-label="Carta Delizio"
            className="brand"
            onClick={() => setStaff(false)}
          >
            <img width="144" height="82" src={image('logo')} alt="Delizio" />
          </button>
          <nav>
            <button
              aria-current={!staff ? 'page' : undefined}
              onClick={() => setStaff(false)}
            >
              <Utensils size={17} />
              Carta
            </button>
            {token && (
              <button onClick={() => open('track')}>
                <ClipboardList size={17} />
                <span>Mi pedido</span>
              </button>
            )}
            <button
              aria-current={staff ? 'page' : undefined}
              onClick={() => setStaff(true)}
            >
              <ChefHat size={18} />
              Equipo
            </button>
          </nav>
        </div>
      </header>
      <main className="wrap">
        {!live && (
          <div className="demo">
            <span>Demo</span>Pedidos de prueba guardados solo en este navegador.
          </div>
        )}
        {message && (
          <div role="alert">
            {message} <button onClick={() => msg('')}>Cerrar</button>
          </div>
        )}
        {staff ? (
          <Staff />
        ) : (
          <>
            <section className="hero">
              <img alt="" src={image('hero')} />
              <div>
                <h1>Nuestra carta</h1>
                <button className="mode" onClick={() => open('mode')}>
                  <Store size={18} />
                  {serviceName}
                  <ChevronDown size={17} />
                </button>
              </div>
            </section>
            {!menu.open && (
              <p role="alert">Pedidos en pausa. Puedes consultar la carta.</p>
            )}
            <div className="layout">
              <section>
                <div className="toolbar">
                  <div className="tabs">
                    {['Oferta', 'Individual'].map((name, i) => (
                      <button
                        key={name}
                        aria-pressed={section === name}
                        onClick={() => {
                          tab(name);
                          filter('');
                          find('');
                        }}
                      >
                        {i ? (
                          <Utensils size={16} />
                        ) : (
                          <TicketPercent size={18} />
                        )}
                        {i ? 'Individuales' : 'Ofertas'}
                      </button>
                    ))}
                  </div>
                  <label className="search">
                    <Search size={17} />
                    <input
                      aria-label="Buscar platos"
                      type="search"
                      placeholder="Buscar en la carta"
                      value={search}
                      onChange={(e) => find(e.target.value)}
                    />
                  </label>
                </div>
                <div className="section-title">
                  <h2>
                    {section === 'Oferta' ? 'Ofertas' : 'Platos individuales'}
                  </h2>
                  {categories.length > 1 && (
                    <select
                      aria-label="Categoría"
                      value={category}
                      onChange={(e) => filter(e.target.value)}
                    >
                      <option value="">Todas las categorías</option>
                      {categories.map((v) => (
                        <option key={v}>{v}</option>
                      ))}
                    </select>
                  )}
                </div>
                <div className="cards">
                  {visible.map((p) => {
                    const ok = sellable(menu, p);
                    return (
                      <article className="card" key={p.id}>
                        {p.photo && (
                          <img alt="" src={image(p.photo)} loading="lazy" />
                        )}
                        <div className="cardtext">
                          <small className="tag">
                            {p.number ? 'Oferta ' + p.number : p.category}
                          </small>
                          <h3>{p.name}</h3>
                          <p>{p.desc}</p>
                          {p.hold && <small>{p.hold}</small>}
                          <div className="pair">
                            <b className="amount">
                              {p.groups.some(
                                (g) =>
                                  g.required && g.options.some((o) => o.cents),
                              ) && <small>Desde </small>}
                              {money(p.price)}
                            </b>
                            <button
                              aria-label={
                                (ok ? 'Elegir ' : 'No disponible ') + p.name
                              }
                              disabled={!ok || !menu.open}
                              className={ok ? 'primary' : 'muted'}
                              onClick={() =>
                                p.groups.length || p.allergens
                                  ? open('build', { p })
                                  : add(
                                      quote(menu, {
                                        id: p.id,
                                        qty: 1,
                                        picks: {},
                                      }),
                                    )
                              }
                            >
                              {ok ? (
                                <>
                                  <Plus size={17} />
                                  {p.groups.length ? 'Elegir' : 'Añadir'}
                                </>
                              ) : p.hold ? (
                                'Pendiente'
                              ) : (
                                'Agotado'
                              )}
                            </button>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
                {!visible.length && (
                  <div className="panel">
                    <p>
                      {sectionItems.length
                        ? 'Sin resultados.'
                        : 'No hay platos publicados.'}
                    </p>
                    {sectionItems.length > 0 && (
                      <button
                        onClick={() => {
                          find('');
                          filter('');
                        }}
                      >
                        Restablecer filtros
                      </button>
                    )}
                  </div>
                )}
              </section>
              <aside className="panel rail">
                <div className="pair">
                  <h2>Tu pedido</h2>
                  <ShoppingBag size={23} />
                </div>
                <button className="railmode" onClick={() => open('mode')}>
                  <Store size={16} />
                  {serviceName}
                  <ChevronDown size={15} />
                </button>
                {basket()}
              </aside>
            </div>
            <p className="footnote">
              Imágenes orientativas. Consulta al restaurante si tienes alergias.
            </p>
            {count > 0 && (
              <button
                className="primary cartbar"
                onClick={() => open('basket')}
              >
                <ShoppingBag size={19} /> Ver pedido ({count}){' '}
                <b>{money(total)}</b>
              </button>
            )}
            <span className="sr" aria-live="polite">
              Artículos en la cesta: {count}. Total: {money(total)}.
            </span>
          </>
        )}
      </main>
      {modal?.kind === 'build' && (
        <Builder
          c={menu}
          p={modal.p}
          line={cart.lines[modal.index]}
          close={close}
          commit={(l) => add(l, modal.index)}
        />
      )}
      {modal?.kind === 'basket' && (
        <Modal title="Tu pedido" close={close}>
          {basket()}
        </Modal>
      )}
      {modal?.kind === 'mode' && (
        <Modal title="Tipo de pedido" close={close}>
          {modePicker()}
          <button className="primary full" onClick={close}>
            Continuar
          </button>
        </Modal>
      )}
      {modal?.kind === 'switch' && (
        <Modal title="¿Cambiar de mesa?" close={close}>
          <p>Ahora tienes la mesa {cart.table}.</p>
          <button
            className="primary"
            onClick={() => {
              change({ mode: 'mesa', table: modal.code });
              close();
            }}
          >
            Cambiar a mesa {modal.code}
          </button>
        </Modal>
      )}
      {modal?.kind === 'checkout' && (
        <Modal title="Revisar pedido" close={close}>
          <form onSubmit={submit}>
            <fieldset disabled={busy}>
              {modePicker()}
              {cart.mode === 'recogida' ? (
                <label>
                  Nombre para recoger
                  <input
                    required
                    maxLength={50}
                    value={cart.alias}
                    onChange={(e) => change({ alias: e.target.value })}
                  />
                </label>
              ) : (
                <label className="radio">
                  <input key={cart.table} type="checkbox" required />
                  Confirmo la mesa {cart.table}
                </label>
              )}
              <label>
                Nota para cocina (opcional)
                <input
                  maxLength={200}
                  value={cart.note}
                  onChange={(e) => change({ note: e.target.value })}
                />
              </label>
              <Ticket order={{ ...cart, note: '', total }} />
              <p>
                {live
                  ? 'Pago en el local.'
                  : 'Prueba sin cobro ni envío al restaurante.'}
              </p>
              {err && <p role="alert">{err}</p>}
              <div className="actions">
                <button type="button" onClick={() => open('basket')}>
                  Editar
                </button>
                <button className="primary grow">
                  {busy ? 'Guardando…' : 'Confirmar pedido'}
                </button>
              </div>
            </fieldset>
          </form>
        </Modal>
      )}
      {modal?.kind === 'track' && (
        <Modal title="Mi pedido" close={close}>
          {order ? (
            <>
              <div className="receipt">
                <CheckCircle />
                <h3>{order.status}</h3>
                <b>{order.ref}</b> · {destination(order)}
              </div>
              {order.status !== 'Cancelado' && (
                <progress
                  max={5}
                  value={stages.indexOf(order.status) + 1}
                  aria-label="Estado del pedido"
                />
              )}
              <Ticket order={order} />
              <p>
                {live
                  ? order.paid
                    ? 'Pagado'
                    : 'Pago en el local'
                  : 'Pedido de prueba'}
              </p>
              {live ? (
                <a href={'#pedido=' + token}>Enlace privado de seguimiento</a>
              ) : (
                <button
                  className="primary full"
                  onClick={() => {
                    close();
                    setStaff(true);
                  }}
                >
                  Ver en la cocina de prueba
                </button>
              )}
            </>
          ) : (
            <p>
              {order === false ? 'No se encuentra el pedido.' : 'Consultando…'}
            </p>
          )}
        </Modal>
      )}
    </>
  );
}
