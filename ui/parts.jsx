import { useEffect, useRef } from 'react';
import { Minus, Plus, X } from 'lucide-react';
import { money } from '../supabase/functions/_shared/menu.mjs';
export function Modal({ title, children, close }) {
  const node = useRef(null);
  useEffect(() => {
    const d = node.current,
      prev = document.activeElement;
    d.showModal();
    document.body.style.overflow = 'hidden';
    return () => {
      d.close();
      document.body.style.overflow = '';
      prev?.focus();
    };
  }, []);
  return (
    <dialog
      ref={node}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target === node.current) close();
      }}
    >
      <section className="sheet">
        <header>
          <h2>{title}</h2>
          <button
            type="button"
            className="icon"
            aria-label="Cerrar"
            onClick={close}
          >
            <X />
          </button>
        </header>
        {children}
      </section>
    </dialog>
  );
}
export function Qty({ n, set }) {
  return (
    <div className="qty">
      <button
        type="button"
        disabled={n <= 1}
        onClick={() => set(n - 1)}
        aria-label="Quitar una unidad"
      >
        <Minus size={16} />
      </button>
      <b>{n}</b>
      <button
        type="button"
        disabled={n >= 50}
        onClick={() => set(n + 1)}
        aria-label="Añadir una unidad"
      >
        <Plus size={16} />
      </button>
    </div>
  );
}
export const destination = (o) =>
  o.mode === 'mesa' ? 'Mesa ' + o.table : 'Recogida · ' + o.alias;
export function Ticket({ order }) {
  return (
    <div className="ticket">
      {order.lines.map((l, i) => (
        <div key={i}>
          <div className="pair">
            <b>
              {l.qty} × {l.name}
            </b>
            <b>{money(l.total)}</b>
          </div>
          <small>
            {l.number ? 'Oferta ' + l.number + ' · ' : ''}
            {l.desc}
          </small>
          <small>
            {l.choices
              .map(
                (o) => o.label + (o.cents ? ' (+' + money(o.cents) + ')' : ''),
              )
              .join(' · ')}
          </small>
        </div>
      ))}
      {order.note && <p>{order.note}</p>}
      <div className="pair sum">
        <b>Total</b>
        <strong>{money(order.total)}</strong>
      </div>
    </div>
  );
}
