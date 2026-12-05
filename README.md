# Delizio

Spanish-first Next.js restaurant ordering demo for one restaurant. The public demo uses fictitious transactions and stores each visitor’s menu and orders in that browser. It makes no payment or restaurant request. Open Equipo in the same browser to act as the demo owner.

## Try it

1. Select Mesa 04. Choose Rollo, XXL and Solo carne in Oferta 1 (9,00 €). Add Oferta 2 (6,00 €) and the sample pizza (6,00 €). Confirm the 21,00 € test basket.
2. In Equipo, accept the ticket, start it, mark ready, and simulate payment and handoff. Check Historial and Mi pedido.
3. Open Equipo → Carta. Add your own category and product, set a price, add optional or required groups, preview and publish. Unpriced dishes can be saved as drafts.
4. Open Códigos QR to export SVG or print a table card to PDF. The code opens the same website. Visitors on different devices have independent demo workspaces.

## Development

Use Node.js 24. Run `npm ci`, `npm test`, `npm run dev`. For a static export use `npm run build`. The Pages workflow builds for the GitHub repository path. Select GitHub Actions as the Pages source.

Six advertised offers appear. Ordering for 3 and 7 awaits confirmed component rules. Cuatro Carnes and Pepperoni are unpriced drafts. The individual sample pizza, six default tables and food illustrations are demonstration data. Use fictitious names in the demo.

## Connected staging

The optional Supabase integration uses PostgreSQL and an Edge Function with the same pricing and workflow rules as the demo. Use a separate staging project. Run the migration, create a staff Auth user and insert its user ID with role owner in delizio_staff. Deploy the restaurant function with `supabase functions deploy restaurant --no-verify-jwt`. Its public menu and checkout methods support guests. The function verifies staff sessions and roles itself for every privileged operation.

For the staging web build set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY. Service-role credentials belong only to the server. The Pages workflow sets neither variable. A fresh connected catalogue starts paused with no tables and no sample pizza.

This build is for demonstration and staging. Restaurant approvals, access and recovery tests on the real Supabase project, printer and phone tests, abuse controls and service rehearsal are outstanding. Custom images are stored inline for this small catalogue. Option groups can be copied and linked to product availability. Online payments, delivery and stock quantities are outside this demo.
