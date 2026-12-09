# AlDía

SaaS (web + PWA) para que proveedores de mesa de ayuda gobiernen cada servicio que prestan, del pliego a la evidencia ISO.

- Alcance y etapas: [docs/PLAN.md](docs/PLAN.md)
- Convenciones técnicas: [docs/kit/](docs/kit/README.md)
- Decisiones: [docs/decisiones.md](docs/decisiones.md)

## Arranque local

Requisitos: Node.js 26 LTS, Git y Docker Desktop corriendo.

```powershell
npm install
copy .env.example .env.local   # completar con lo que muestra `npm run db:start`
npm run db:start               # Supabase local (Docker)
npm run dev                    # http://localhost:5173
```

## Scripts

| Script | Qué hace |
|---|---|
| `npm run dev` | Vite en modo desarrollo |
| `npm run build` | Chequeo de tipos y build de producción |
| `npm run lint` | oxlint |
| `npm test` | Vitest |
| `npm run db:start` / `db:stop` | Levanta o baja Supabase local |
| `npm run db:reset` | Reaplica migraciones y semillas en local |
| `npm run db:test` | Pruebas pgTAP |
| `npm run db:types` | Genera `src/types/database.ts` |
