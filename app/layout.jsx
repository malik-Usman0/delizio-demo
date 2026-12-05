import '@fontsource-variable/inter/wght.css';
import '@fontsource/barlow-condensed/latin-700.css';
import '../ui/styles.css';
export const metadata = {
  title: 'Delizio · Carta y pedidos',
  description: 'Kebab, pizza y tacos. Consulta las ofertas de Delizio.',
  robots: { index: false, follow: false },
};
export default function Layout({ children }) {
  return (
    <html lang="es">
      <body>{children}</body>
    </html>
  );
}
