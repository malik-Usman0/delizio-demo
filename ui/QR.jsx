import { useState } from 'react';
import QRCode from 'qrcode';
import { Download, Printer } from 'lucide-react';
import { image, base } from '../lib/service.mjs';
function graphic(url) {
  const matrix = QRCode.create(url, { errorCorrectionLevel: 'M' }).modules;
  const n = matrix.size;
  let d = '';
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++)
      if (matrix.get(y, x)) d += 'M' + (x + 4) + ' ' + (y + 4) + 'h1v1h-1z';
  const mm = (40 * (n + 8)) / n;
  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' +
    (n + 8) +
    ' ' +
    (n + 8) +
    '" width="' +
    mm +
    'mm" height="' +
    mm +
    'mm" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="white"/><path fill="black" d="' +
    d +
    '"/></svg>';
  return {
    src: 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg),
    mm,
  };
}
export default function QR({ catalog, edit }) {
  const [code, set] = useState(''),
    [next, add] = useState(''),
    [err, error] = useState('');
  const table = catalog.tables.includes(code) ? code : '';
  const url =
    location.origin +
    base +
    '/' +
    (table ? '?mesa=' + encodeURIComponent(table) : '');
  const qr = graphic(url);
  async function update(retire) {
    error('');
    try {
      await edit({ action: 'table', code: retire ? table : next, retire });
      set(retire ? '' : next.trim());
      add('');
    } catch (e) {
      error(e.message);
    }
  }
  return (
    <div className="qr-layout">
      <section className="panel">
        <h2>Tarjeta de mesa</h2>
        <label>
          Destino
          <select value={table} onChange={(e) => set(e.target.value)}>
            <option value="">Carta general</option>
            {catalog.tables.map((t) => (
              <option key={t} value={t}>
                Mesa {t}
              </option>
            ))}
          </select>
        </label>
        <div className="actions">
          <button className="primary" onClick={() => window.print()}>
            <Printer size={17} />
            Imprimir / PDF
          </button>
          <a
            className="button"
            download={'delizio-' + (table || 'carta') + '.svg'}
            href={qr.src}
          >
            <Download size={17} />
            SVG
          </a>
        </div>
        <label>
          Nueva mesa
          <input
            value={next}
            onChange={(e) => add(e.target.value)}
            placeholder="Ej. 07"
          />
        </label>
        <div className="actions">
          <button disabled={!next.trim()} onClick={() => update(false)}>
            Crear mesa
          </button>
          {table && (
            <button onClick={() => update(true)}>Retirar {table}</button>
          )}
        </div>
        {err && <p role="alert">{err}</p>}
      </section>
      <section className="qrcard printable">
        <header>
          <img width="125" src={image('logo')} alt="Delizio" />
        </header>
        <h2>{table ? 'Mesa ' + table : 'Nuestra carta'}</h2>
        <p>Escanea para pedir</p>
        <img
          alt="Código QR del menú"
          style={{ width: qr.mm + 'mm' }}
          src={qr.src}
        />
        <small>{url}</small>
      </section>
    </div>
  );
}
