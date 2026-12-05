import { useState } from 'react';
import { enabled, quote, money } from '../supabase/functions/_shared/menu.mjs';
import { image } from '../lib/service.mjs';
import { Modal, Qty } from './parts';
export default function Builder({ c, p, line, commit, close }) {
  const [n, setN] = useState(line?.qty || 1);
  const [picks, set] = useState(
    Object.fromEntries(
      p.groups
        .filter((g) =>
          g.options.some((o) => enabled(c, o) && o.id === line?.picks[g.id]),
        )
        .map((g) => [g.id, line.picks[g.id]]),
    ),
  );
  const [error, err] = useState('');
  const price =
    p.price +
    p.groups.reduce(
      (v, g) => v + (g.options.find((o) => o.id === picks[g.id])?.cents || 0),
      0,
    );
  function submit(e) {
    e.preventDefault();
    try {
      commit(quote(c, { id: p.id, picks, qty: n }));
    } catch (ex) {
      err(ex.message);
    }
  }
  return (
    <Modal title={p.name} close={close}>
      <form onSubmit={submit}>
        {p.photo && <img className="detailphoto" src={image(p.photo)} alt="" />}
        <p>{p.desc}</p>
        {p.allergens && <p>Alérgenos: {p.allergens}</p>}
        {p.groups.map((g) => (
          <fieldset key={g.id}>
            <legend>
              {g.name} <small>{g.required ? 'Elige uno' : 'Opcional'}</small>
            </legend>
            {g.options.map((o) => (
              <label className="radio" key={o.id}>
                <input
                  type={g.required ? 'radio' : 'checkbox'}
                  name={g.id}
                  disabled={!enabled(c, o)}
                  checked={picks[g.id] === o.id}
                  onChange={(e) => {
                    set({ ...picks, [g.id]: e.target.checked ? o.id : '' });
                    err('');
                  }}
                />
                {o.label}
                <span>
                  {!enabled(c, o)
                    ? 'Agotado'
                    : o.cents
                      ? '+' + money(o.cents)
                      : 'Incluido'}
                </span>
              </label>
            ))}
          </fieldset>
        ))}
        {error && <p role="alert">{error}</p>}
        <div className="actions">
          <Qty n={n} set={setN} />
          <button className="primary grow">
            {line ? 'Guardar' : 'Añadir'} · {money(price * n)}
          </button>
        </div>
      </form>
    </Modal>
  );
}
