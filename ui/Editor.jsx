import { useState } from 'react';
import { X, Plus } from 'lucide-react';
import { money, validate, group } from '../supabase/functions/_shared/menu.mjs';
import { image } from '../lib/service.mjs';
import { Modal } from './parts';
const id = () => crypto.randomUUID();
const blank = () => ({ id: id(), label: '', cents: 0 });
function Price({ value, set, label }) {
  return (
    <label>
      {label}
      <input
        inputMode="decimal"
        placeholder="0,00"
        defaultValue={
          value === null ? '' : (value / 100).toFixed(2).replace('.', ',')
        }
        onChange={(e) => {
          const t = e.target.value.trim();
          set(
            /^\d+([.,]\d{0,2})?$/.test(t)
              ? Math.round(Number(t.replace(',', '.')) * 100)
              : null,
          );
        }}
      />
    </label>
  );
}
export default function Editor({ catalog, entry, submit, close }) {
  const [p, set] = useState(entry.product),
    [err, error] = useState(''),
    [busy, wait] = useState(false);
  const patch = (data) => set((prev) => ({ ...prev, ...data }));
  function updateGroup(g, data) {
    patch({
      groups: p.groups.map((x) => (x.id === g.id ? { ...g, ...data } : x)),
    });
  }
  function option(g, o, data) {
    updateGroup(g, {
      options: g.options.map((x) => (x.id === o.id ? { ...x, ...data } : x)),
    });
  }
  async function store(action) {
    wait(true);
    try {
      await submit({ action, product: p, version: entry.version });
      close();
    } catch (e) {
      error(e.message);
    } finally {
      wait(false);
    }
  }
  async function upload(file) {
    if (!file) return;
    wait(true);
    try {
      if (file.size > 5000000) throw Error();
      const bitmap = await createImageBitmap(file),
        canvas = document.createElement('canvas');
      const scale = Math.min(1, 600 / Math.max(bitmap.width, bitmap.height));
      canvas.width = bitmap.width * scale;
      canvas.height = bitmap.height * scale;
      canvas
        .getContext('2d')
        .drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      bitmap.close();
      patch({ photo: canvas.toDataURL('image/webp', 0.8) });
    } catch {
      error('Selecciona una imagen JPEG, PNG o WebP de hasta 5 MB.');
    } finally {
      wait(false);
    }
  }
  const reusable = catalog.products.flatMap((x) =>
    x.groups.map((g) => ({ g, label: x.name + ' · ' + g.name })),
  );
  let missing = '';
  try {
    validate(p);
  } catch (e) {
    missing = e.message;
  }
  return (
    <Modal
      title={entry.product.name ? 'Editar producto' : 'Nuevo producto'}
      close={close}
    >
      <div className="formgrid">
        <label>
          Tipo
          <select
            disabled={!!p.number}
            value={p.type}
            onChange={(e) => patch({ type: e.target.value })}
          >
            <option>Individual</option>
            <option>Oferta</option>
          </select>
        </label>
        <label>
          Categoría
          <input
            value={p.category}
            list="catlist"
            onChange={(e) => patch({ category: e.target.value })}
          />
        </label>
        <datalist id="catlist">
          {[...new Set(catalog.products.map((x) => x.category))].map((name) => (
            <option key={name}>{name}</option>
          ))}
        </datalist>
      </div>
      <label>
        Nombre
        <input
          maxLength={80}
          value={p.name}
          onChange={(e) => patch({ name: e.target.value })}
        />
      </label>
      <label>
        Descripción e incluidos
        <textarea
          rows={2}
          maxLength={350}
          value={p.desc}
          onChange={(e) => patch({ desc: e.target.value })}
        />
      </label>
      <Price
        label="Precio base (€)"
        value={p.price}
        set={(price) => patch({ price })}
      />
      <label>
        Alérgenos
        <input
          value={p.allergens || ''}
          onChange={(e) => patch({ allergens: e.target.value })}
        />
      </label>
      <label>
        Foto
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={(e) => upload(e.target.files[0])}
        />
      </label>
      <h3>Tamaños, opciones y extras</h3>
      {p.groups.map((g) => (
        <section className="panel inset" key={g.id}>
          <div className="pair">
            <label className="grow">
              Grupo
              <input
                value={g.name}
                onChange={(e) => updateGroup(g, { name: e.target.value })}
              />
            </label>
            <button
              aria-label="Quitar grupo"
              onClick={() =>
                patch({ groups: p.groups.filter((x) => x.id !== g.id) })
              }
            >
              <X size={16} />
            </button>
          </div>
          <label className="radio">
            <input
              type="checkbox"
              checked={g.required}
              onChange={(e) => updateGroup(g, { required: e.target.checked })}
            />
            Obligatorio · una opción
          </label>
          {g.options.map((o) => (
            <div className="opt" key={o.id}>
              <div className="fields">
                <label>
                  Opción
                  <input
                    value={o.label}
                    onChange={(e) => option(g, o, { label: e.target.value })}
                  />
                </label>
                <Price
                  label="Extra (€)"
                  value={o.cents}
                  set={(cents) => option(g, o, { cents })}
                />
                <button
                  aria-label="Quitar opción"
                  onClick={() =>
                    updateGroup(g, {
                      options: g.options.filter((x) => x.id !== o.id),
                    })
                  }
                >
                  <X size={16} />
                </button>
              </div>
              {p.type === 'Oferta' && (
                <select
                  aria-label="Vincular disponibilidad"
                  value={o.link || ''}
                  onChange={(e) => option(g, o, { link: e.target.value })}
                >
                  <option value="">Sin producto vinculado</option>
                  {catalog.products
                    .filter((x) => x.type === 'Individual' && x.id !== p.id)
                    .map((x) => (
                      <option key={x.id} value={x.id}>
                        {x.name}
                      </option>
                    ))}
                </select>
              )}
              <label className="radio">
                <input
                  type="checkbox"
                  checked={!!o.soldOut}
                  onChange={(e) => option(g, o, { soldOut: e.target.checked })}
                />
                Agotado
              </label>
            </div>
          ))}
          <button
            onClick={() => updateGroup(g, { options: [...g.options, blank()] })}
          >
            <Plus size={15} />
            Opción
          </button>
        </section>
      ))}
      <div className="actions">
        <button
          onClick={() =>
            patch({
              groups: p.groups.concat(group(id(), '', false, [blank()])),
            })
          }
        >
          <Plus size={15} />
          Grupo
        </button>
        <select
          className="grow"
          aria-label="Copiar grupo"
          value=""
          onChange={(e) => {
            if (e.target.value !== '')
              patch({
                groups: p.groups.concat({
                  ...structuredClone(reusable[Number(e.target.value)].g),
                  id: id(),
                }),
              });
          }}
        >
          <option value="">Copiar grupo existente</option>
          {reusable.map((r, i) => (
            <option key={i} value={i}>
              {r.label}
            </option>
          ))}
        </select>
      </div>
      {entry.product.hold && (
        <label className="radio">
          <input
            type="checkbox"
            checked={!p.hold}
            onChange={(e) =>
              patch({ hold: e.target.checked ? '' : entry.product.hold })
            }
          />
          He confirmado las opciones de esta oferta.
        </label>
      )}
      <div className="preview">
        <small>Vista previa</small>
        <div className="pair">
          {p.photo && <img src={image(p.photo)} alt="" />}
          <b>{p.name || 'Nuevo plato'}</b>
          <strong>{p.price ? money(p.price) : 'Pendiente'}</strong>
        </div>
        <p>{p.desc}</p>
      </div>
      {missing && <p>{missing}</p>}
      {err && <p role="alert">{err}</p>}
      <div className="actions">
        <button
          disabled={busy || !p.name.trim()}
          onClick={() => store('draft')}
        >
          Guardar borrador
        </button>
        <button
          className="primary grow"
          disabled={busy || !!missing}
          onClick={() => store('publish')}
        >
          Publicar
        </button>
      </div>
    </Modal>
  );
}
