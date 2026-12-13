# Kumasi place seed data

`kumasi-places.geojson` is a committed snapshot of named places around Kumasi,
Ghana, extracted from OpenStreetMap through the Overpass API on 2026-10-30.

- Source: https://www.openstreetmap.org
- License: Open Database License (ODbL) 1.0
- Attribution: © OpenStreetMap contributors
- Query: `seeds/kumasi-places.overpassql`
- Bounding box: `6.55,-1.80,6.83,-1.50` (south, west, north, east)

The API and seed scripts never call Overpass at runtime. The snapshot is read
only by the importer (uses `DATABASE_URL` from the environment).

### Local

```sh
bun run --cwd apps/api db:seed:places
```

Pass `--file path/to/snapshot.geojson` to import a different snapshot. Imports
upsert by `osm_ref` and never overwrite places marked `locked = true`.

### Hosted (Coolify)

Postgres is not public. Run the importer **inside** the API container (the image
already includes `seeds/kumasi-places.geojson`):

```sh
API=$(docker ps -q --filter name=api-haooqlmeguled0jlg9bbvjfn | head -1)
docker exec -it "$API" bun run --cwd apps/api db:seed:places
```

Replace the name filter with your Coolify API container prefix if it differs
(`docker ps --format '{{.Names}}' | grep api`).

To refresh the snapshot, run the query in `kumasi-places.overpassql` against
Overpass, regenerate the GeoJSON, and review the diff before committing. Any
public display of this data must keep the OpenStreetMap attribution.
