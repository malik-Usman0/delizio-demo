import { useState, useEffect } from 'react';
import { Printer, Plus, ArrowUp, Copy, Power } from 'lucide-react';
import {
  stages,
  money,
  emptyItem,
} from '../supabase/functions/_shared/menu.mjs';
import { call, login, logout, live } from '../lib/service.mjs';
import { Modal, Ticket, destination } from './parts';
import QR from './QR';
import Editor from './Editor';
const date = (at) =>
  new Date(at).toLocaleString('es-ES', {
    dateStyle: 'short',
    timeStyle: 'short',
  });
export default function Staff() {
  const [state, set] = useState(null),
    [err, error] = useState(''),
    [tab, select] = useState('Pedidos');
  const [editor, showEditor] = useState(null),
    [detail, show] = useState(null),
    [term, search] = useState('');
  const [reason, setReason] = useState(''),
    [filter, choose] = useState('');
  async function refresh() {
    set(await call('staff'));
  }
  useEffect(() => {
    let alive = true;
    const poll = () =>
      call('staff')
        .then((x) => {
          if (alive) set(x);
        })
        .catch((e) => {
          if (alive) error(e.message);
        });
    poll();
    const int = setInterval(poll, 5000);
    return () => {
      alive = false;
      clearInterval(int);
    };
  }, []);
  async function perform(task) {
    try {
      error('');
      await task();
    } catch (e) {
      error(e.message);
    }
  }
  if (!state)
    return (
      <section className="panel">
        <h2>Equipo</h2>
        {live ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.target);
              perform(async () => {
                await login(f.get('email'), f.get('password'));
                await refresh();
              });
            }}
          >
            <label>
              Correo
              <input type="email" name="email" required />
            </label>
            <label>
              Contraseña
              <input name="password" type="password" required />
            </label>
            <button className="primary">Entrar</button>
          </form>
        ) : (
          <p>Cargando…</p>
        )}
        {err && <p role="alert">{err}</p>}
      </section>
    );
  const { role, catalog, orders } = state,
    owner = role === 'owner';
  const tabs = [
    'Pedidos',
    'Historial',
    ...(owner ? ['Carta', 'Códigos QR'] : []),
  ];
  const completed = (o) => ['Entregado', 'Cancelado'].includes(o.status);
  const selected = orders.find((o) => o.ref === detail);
  async function edit(cmd) {
    await call('edit', { version: catalog.version, ...cmd });
    await refresh();
  }
  const start = (product) => showEditor({ product, version: catalog.version });
  const filtered = orders.filter(
    (o) =>
      completed(o) === (tab === 'Historial') &&
      (!filter || filter === o.mode) &&
      (o.ref + ' ' + destination(o)).toLowerCase().includes(term.toLowerCase()),
  );
  const amount = orders
    .filter(
      (o) =>
        o.paid &&
        new Date(o.events.at(-1).at).toDateString() ===
          new Date().toDateString(),
    )
    .reduce((s, o) => s + o.total, 0);
  function action(o, act) {
    perform(async () => {
      await call('transition', {
        ref: o.ref,
        action: act,
        expected: o.status,
        reason,
      });
      await refresh();
      show(null);
      setReason('');
    });
  }
  function ticket(o) {
    const i = stages.indexOf(o.status),
      allowed = owner || role === ([1, 2].includes(i) ? 'kitchen' : 'counter');
    return (
      <article className="panel order" key={o.ref}>
        <small>{date(o.at)}</small>
        <h3>{destination(o)}</h3>
        <b>{o.ref}</b> · {o.status}
        <Ticket order={o} />
        <button
          onClick={() => {
            error('');
            show(o.ref);
            setReason('');
          }}
        >
          Detalles / imprimir
        </button>
        {allowed && !completed(o) && (
          <button className="primary" onClick={() => action(o, 'advance')}>
            {['Aceptar', 'Empezar', 'Marcar listo', 'Cobrar y entregar'][i]}
          </button>
        )}
      </article>
    );
  }
  return (
    <section className="staff">
      <div className="pair">
        <h1>Equipo</h1>
        {live && (
          <button
            onClick={() =>
              perform(async () => {
                await logout();
                set(null);
              })
            }
          >
            Salir
          </button>
        )}
      </div>
      <nav className="tabs">
        {tabs.map((t) => (
          <button
            key={t}
            onClick={() => {
              select(t);
              error('');
            }}
            aria-pressed={tab === t}
          >
            {t}
          </button>
        ))}
      </nav>
      {err && !selected && <p role="alert">{err}</p>}
      {tab === 'Códigos QR' && <QR catalog={catalog} edit={edit} />}
      {tab === 'Carta' && (
        <>
          <div className="actions">
            <button className="primary" onClick={() => start(emptyItem())}>
              <Plus size={16} />
              Nuevo producto
            </button>
            <button onClick={() => perform(() => edit({ action: 'open' }))}>
              <Power size={16} />
              {catalog.open ? 'Pausar pedidos' : 'Abrir pedidos'}
            </button>
          </div>
          {['Publicados', 'Borradores'].map((title, j) => (
            <section key={title}>
              <h2>{title}</h2>
              {(j ? catalog.drafts : catalog.products).map((p) => (
                <article className="panel adminrow" key={p.id}>
                  <div>
                    <small>
                      {p.number ? 'Oferta ' + p.number : p.category}
                    </small>
                    <b>{p.name}</b> · {p.price ? money(p.price) : 'Sin precio'}
                  </div>
                  <div className="actions">
                    <button
                      onClick={() =>
                        start(catalog.drafts.find((d) => d.id === p.id) || p)
                      }
                    >
                      Editar
                    </button>
                    <button
                      aria-label={'Duplicar ' + p.name}
                      onClick={() =>
                        start({
                          ...p,
                          id: crypto.randomUUID(),
                          number: null,
                          name: p.name + ' (copia)',
                        })
                      }
                    >
                      <Copy size={17} />
                    </button>
                    {!j && (
                      <>
                        <button
                          onClick={() =>
                            perform(() =>
                              edit({ action: 'availability', id: p.id }),
                            )
                          }
                        >
                          {p.available ? 'Pausar' : 'Activar'}
                        </button>
                        <button
                          aria-label={'Subir ' + p.name}
                          onClick={() =>
                            perform(() => edit({ action: 'top', id: p.id }))
                          }
                        >
                          <ArrowUp size={16} />
                        </button>
                        <button
                          onClick={() =>
                            perform(() => edit({ action: 'archive', id: p.id }))
                          }
                        >
                          Retirar
                        </button>
                      </>
                    )}
                  </div>
                </article>
              ))}
            </section>
          ))}
        </>
      )}
      {['Pedidos', 'Historial'].includes(tab) && (
        <>
          <div className="toolbar">
            <input
              aria-label="Buscar pedido"
              type="search"
              placeholder="Referencia, mesa o nombre"
              value={term}
              onChange={(e) => search(e.target.value)}
            />
            <select
              aria-label="Tipo de pedido"
              value={filter}
              onChange={(e) => choose(e.target.value)}
            >
              <option value="">Todos</option>
              <option value="mesa">Mesa</option>
              <option value="recogida">Recogida</option>
            </select>
            <button onClick={() => perform(refresh)}>Actualizar</button>
          </div>
          {tab === 'Historial' ? (
            <>
              <h2>Cobrado hoy · {money(amount)}</h2>
              <div className="history">{filtered.map(ticket)}</div>
            </>
          ) : (
            <div className="board">
              {stages.slice(0, 4).map((stage, i) => {
                const group = filtered
                  .filter((o) => o.status === stage)
                  .reverse();
                return (
                  <section key={stage}>
                    <h3 className={'lane s' + i}>
                      {stage} · {group.length}
                    </h3>
                    {group.map(ticket)}
                  </section>
                );
              })}
            </div>
          )}
          {!filtered.length && <p>No hay pedidos en esta vista.</p>}
        </>
      )}
      {editor && (
        <Editor
          catalog={catalog}
          entry={editor}
          submit={edit}
          close={() => showEditor(null)}
        />
      )}
      {selected && (
        <Modal title={selected.ref} close={() => show(null)}>
          <section className="printable">
            <h3>{destination(selected)}</h3>
            <b>
              {selected.ref} · {date(selected.at)}
            </b>
            <Ticket order={selected} />
            <p>{selected.paid ? 'Pagado' : 'Sin cobrar'}</p>
            {selected.events.map((e, i) => (
              <small key={i}>
                {date(e.at)} · {e.status} {e.reason}
              </small>
            ))}
          </section>
          <button onClick={() => window.print()}>
            <Printer size={17} />
            Imprimir ticket
          </button>
          {!completed(selected) && role !== 'kitchen' && (
            <>
              <label>
                Motivo de cancelación
                <input
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                />
              </label>
              <button
                disabled={!reason.trim()}
                onClick={() => action(selected, 'cancel')}
              >
                Cancelar pedido
              </button>
            </>
          )}
          {err && <p role="alert">{err}</p>}
        </Modal>
      )}
    </section>
  );
}
